import { Platform } from "react-native";
import { apiRequest, getApiUrl } from "./query-client";

export interface HealthKitWorkout {
  sourceWorkoutId: string;
  workoutType: string;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  distanceMeters?: number;
  caloriesBurned?: number;
  avgHeartRate?: number;
  maxHeartRate?: number;
}

export interface HealthKitImportResult {
  success: boolean;
  imported: number;
  skipped: number;
  sessions: any[];
}

const WORKOUT_TYPE_TO_EXERCISE_MAP: Record<string, string | null> = {
  running: null,
  walking: null,
  cycling: null,
  swimming: null,
  elliptical: null,
  rowing: null,
  stairStepper: null,
  hiking: null,
  yoga: null,
  functionalStrengthTraining: null,
  traditionalStrengthTraining: null,
  crossTraining: null,
  mixedCardio: null,
  highIntensityIntervalTraining: null,
};

export function isHealthKitAvailable(): boolean {
  return Platform.OS === "ios";
}

export function getHealthKitUnavailableMessage(): string {
  if (Platform.OS === "android") {
    return "Apple Health is only available on iOS devices. Android users can use Google Fit integration (coming soon).";
  }
  if (Platform.OS === "web") {
    return "Apple Health integration requires running in Expo Go on an iOS device.";
  }
  return "Apple Health integration is not available on this platform.";
}

export async function importHealthKitWorkouts(
  userId: string,
  workouts: HealthKitWorkout[]
): Promise<HealthKitImportResult> {
  const response = await apiRequest("POST", "/api/healthkit/import", {
    userId,
    workouts: workouts.map((workout) => ({
      ...workout,
      exerciseId: WORKOUT_TYPE_TO_EXERCISE_MAP[workout.workoutType] || null,
    })),
  });
  
  return response.json();
}

export function formatWorkoutType(type: string): string {
  const typeMap: Record<string, string> = {
    running: "Running",
    walking: "Walking",
    cycling: "Cycling",
    swimming: "Swimming",
    elliptical: "Elliptical",
    rowing: "Rowing",
    stairStepper: "Stair Stepper",
    hiking: "Hiking",
    yoga: "Yoga",
    functionalStrengthTraining: "Strength Training",
    traditionalStrengthTraining: "Strength Training",
    crossTraining: "Cross Training",
    mixedCardio: "Mixed Cardio",
    highIntensityIntervalTraining: "HIIT",
  };
  return typeMap[type] || type;
}
