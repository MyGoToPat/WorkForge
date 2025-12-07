import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiRequest } from "@/lib/query-client";
import type { User } from "@shared/schema";

interface OnboardingData {
  experienceLevel?: string;
  trainingFrequency?: number;
  sessionDuration?: number;
  age?: number;
  heightFeet?: number;
  heightInches?: number;
  weightLbs?: number;
  weightKg?: number;
  sleepHours?: string;
  medicalConditions?: string[];
  goals?: string[];
  equipmentTier?: string;
  weightUnit?: "lb" | "kg";
  distanceUnit?: "mi" | "km";
  referralCode?: string;
  notificationsEnabled?: boolean;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string, onboardingData?: OnboardingData) => Promise<void>;
  signup: (email: string, password: string, displayName?: string, onboardingData?: OnboardingData) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (data: Partial<User>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const USER_STORAGE_KEY = "@workout_forge_user";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStoredUser();
  }, []);

  const loadStoredUser = async () => {
    try {
      const stored = await AsyncStorage.getItem(USER_STORAGE_KEY);
      if (stored) {
        const parsedUser = JSON.parse(stored);
        setUser(parsedUser);
      }
    } catch (error) {
      console.error("Failed to load user:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string, onboardingData?: OnboardingData) => {
    try {
      const response = await apiRequest("POST", "/api/auth/login", { 
        email,
        password,
        onboardingData: onboardingData ? {
          trainingAge: onboardingData.experienceLevel === "beginner" ? 0 : 
                       onboardingData.experienceLevel === "intermediate" ? 2 : 4,
          trainingDaysPerWeek: onboardingData.trainingFrequency,
          sessionDuration: onboardingData.sessionDuration,
          age: onboardingData.age,
          heightFeet: onboardingData.heightFeet,
          heightInches: onboardingData.heightInches,
          weightLbs: onboardingData.weightLbs,
          sleepHours: onboardingData.sleepHours,
          injuryHistory: onboardingData.medicalConditions?.filter(c => c !== "None"),
          primaryGoal: onboardingData.goals?.[0],
          goals: onboardingData.goals,
          availableEquipment: onboardingData.equipmentTier === "home_minimal" 
            ? ["dumbbells", "bands", "bodyweight"]
            : onboardingData.equipmentTier === "home_gym"
            ? ["barbell", "rack", "bench", "dumbbells"]
            : ["barbell", "dumbbells", "cables", "machines", "bodyweight"],
          equipmentTier: onboardingData.equipmentTier,
        } : undefined,
        settings: onboardingData ? {
          units: onboardingData.weightUnit === "kg" ? "kg" : "lbs",
          notifications: onboardingData.notificationsEnabled,
          voiceEnabled: true,
        } : undefined,
      });
      const data = await response.json();
      const loggedInUser = data.user;
      setUser(loggedInUser);
      await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(loggedInUser));
    } catch (error) {
      console.error("Login failed:", error);
      throw error;
    }
  };

  const signup = async (email: string, password: string, displayName?: string, onboardingData?: OnboardingData) => {
    try {
      const response = await apiRequest("POST", "/api/auth/signup", { 
        email,
        password,
        displayName,
      });
      const data = await response.json();
      const newUser = data.user;
      
      if (onboardingData) {
        const updateResponse = await apiRequest("PATCH", `/api/users/${newUser.id}`, {
          onboardingData: {
            trainingAge: onboardingData.experienceLevel === "beginner" ? 0 : 
                         onboardingData.experienceLevel === "intermediate" ? 2 : 4,
            trainingDaysPerWeek: onboardingData.trainingFrequency,
            sessionDuration: onboardingData.sessionDuration,
            age: onboardingData.age,
            heightFeet: onboardingData.heightFeet,
            heightInches: onboardingData.heightInches,
            weightLbs: onboardingData.weightLbs,
            sleepHours: onboardingData.sleepHours,
            injuryHistory: onboardingData.medicalConditions?.filter(c => c !== "None"),
            primaryGoal: onboardingData.goals?.[0],
            goals: onboardingData.goals,
            availableEquipment: onboardingData.equipmentTier === "home_minimal" 
              ? ["dumbbells", "bands", "bodyweight"]
              : onboardingData.equipmentTier === "home_gym"
              ? ["barbell", "rack", "bench", "dumbbells"]
              : ["barbell", "dumbbells", "cables", "machines", "bodyweight"],
            equipmentTier: onboardingData.equipmentTier,
          },
          settings: {
            units: onboardingData.weightUnit === "kg" ? "kg" : "lbs",
            notifications: onboardingData.notificationsEnabled,
            voiceEnabled: true,
          },
        });
        const updatedUser = await updateResponse.json();
        setUser(updatedUser);
        await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updatedUser));
      } else {
        setUser(newUser);
        await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(newUser));
      }
    } catch (error) {
      console.error("Signup failed:", error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await AsyncStorage.removeItem(USER_STORAGE_KEY);
      setUser(null);
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const updateUser = async (data: Partial<User>) => {
    if (!user) return;
    try {
      const response = await apiRequest("PATCH", `/api/users/${user.id}`, data);
      const updatedUser = await response.json();
      setUser(updatedUser);
      await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updatedUser));
    } catch (error) {
      console.error("Update user failed:", error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, signup, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
