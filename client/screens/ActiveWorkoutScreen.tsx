import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  Alert,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { Feather } from "@expo/vector-icons";
import Animated, {
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  withSpring,
} from "react-native-reanimated";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest, getApiUrl } from "@/lib/query-client";
import { Spacing, BorderRadius, Colors, Typography } from "@/constants/theme";
import type { Routine, RoutineDay, RoutineExercise, Exercise } from "@shared/schema";

interface RoutineExerciseWithDetails extends RoutineExercise {
  exercise: Exercise;
}

interface RoutineDayWithExercises extends RoutineDay {
  exercises: RoutineExerciseWithDetails[];
}

interface RoutineDetails {
  routine: Routine;
  days: RoutineDayWithExercises[];
}

interface SetData {
  id?: string;
  weight: number;
  reps: number;
  rpe?: number;
  setIndex: number;
  isComplete?: boolean;
}

interface PreviousSetData {
  weight: number;
  reps: number;
  rpe?: number;
}

interface WorkoutExercise {
  id: string;
  sessionExerciseId?: string;
  exerciseId: string;
  name: string;
  muscleTarget: string;
  plannedSets: number;
  plannedReps?: number;
  plannedIntensity?: string;
  completedSets: number;
  sets: SetData[];
  previousSets?: PreviousSetData[];
}

interface GeneratedWorkout {
  exercises: {
    exerciseId: string;
    sets: number;
    reps: number;
    intensity: string;
  }[];
  notes: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const getRpeBadgeStyle = (rpe?: number) => {
  if (!rpe) return {};
  if (rpe <= 6) return { backgroundColor: Colors.dark.success };
  if (rpe <= 7) return { backgroundColor: Colors.dark.info };
  if (rpe <= 8) return { backgroundColor: Colors.dark.warning };
  return { backgroundColor: Colors.dark.danger };
};

export default function ActiveWorkoutScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [exercises, setExercises] = useState<WorkoutExercise[]>([]);
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");
  const [rpe, setRpe] = useState(7);
  const [isResting, setIsResting] = useState(false);
  const [restSeconds, setRestSeconds] = useState(90);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [patMessage, setPatMessage] = useState("");
  const [isPatSpeaking, setIsPatSpeaking] = useState(false);
  const [isGenerating, setIsGenerating] = useState(true);
  const [workoutNotes, setWorkoutNotes] = useState("");
  const [showPainModal, setShowPainModal] = useState(false);
  const [selectedPainArea, setSelectedPainArea] = useState<string | null>(null);
  const [painLevel, setPainLevel] = useState(3);
  const [isSubstituting, setIsSubstituting] = useState(false);
  const [hasInitialized, setHasInitialized] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const restTimerRef = useRef<NodeJS.Timeout | null>(null);

  const patPulse = useSharedValue(1);
  const patAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: patPulse.value }],
  }));

  const { data: exerciseLibrary } = useQuery<any[]>({
    queryKey: ["/api/exercises"],
  });

  // Query for active routine
  const { data: activeRoutine, isFetched: isActiveRoutineFetched } = useQuery<Routine | null>({
    queryKey: ['/api/user-routines/active', user?.id],
    enabled: !!user?.id,
  });

  // Query for active routine details - only enabled if there IS an active routine
  const { data: activeRoutineDetails, isFetched: isDetailsFetched } = useQuery<RoutineDetails>({
    queryKey: ['/api/user-routines/detail', activeRoutine?.id],
    enabled: !!activeRoutine?.id,
  });
  
  // Determine if routine queries have settled
  // If no active routine exists, we don't need to wait for details
  const isRoutineResolved = isActiveRoutineFetched && (!activeRoutine || isDetailsFetched);

  // Get today's workout from active routine
  const todaysWorkout = useMemo(() => {
    if (!activeRoutineDetails?.days?.length) return null;
    
    const dayOfWeek = new Date().getDay();
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const todayName = dayNames[dayOfWeek];
    
    // First, try to match by scheduledDay (e.g., "Monday", "Tuesday")
    const scheduledDay = activeRoutineDetails.days.find(day => 
      day.scheduledDay?.toLowerCase() === todayName.toLowerCase()
    );
    
    if (scheduledDay && scheduledDay.exercises.length > 0) {
      return {
        dayName: scheduledDay.dayName,
        exercises: scheduledDay.exercises,
      };
    }
    
    // Fallback: Use the first day with exercises
    const firstDayWithExercises = activeRoutineDetails.days.find(day => 
      day.exercises && day.exercises.length > 0
    );
    
    if (firstDayWithExercises) {
      return {
        dayName: firstDayWithExercises.dayName,
        exercises: firstDayWithExercises.exercises,
      };
    }
    
    return null;
  }, [activeRoutineDetails]);

  const createSessionMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/sessions", {
        userId: user?.id,
        status: "active",
      });
      return response.json();
    },
  });

  const createSessionExerciseMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/session-exercises", data);
      return response.json();
    },
  });

  const logSetMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/exercise-sets", data);
      return response.json();
    },
  });

  const updateSessionMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const response = await apiRequest("PATCH", `/api/sessions/${id}`, data);
      return response.json();
    },
  });

  const substituteExerciseMutation = useMutation({
    mutationFn: async (data: { exerciseId: string; painArea: string; painLevel: number }) => {
      const response = await apiRequest("POST", "/api/pat/substitute-exercise", data);
      return response.json();
    },
  });

  const generateWorkoutMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/pat/generate-workout", {
        userProfile: {
          trainingAge: user?.onboardingData?.trainingAge,
          primaryGoal: user?.onboardingData?.primaryGoal || "strength",
          availableEquipment: user?.onboardingData?.availableEquipment || ["barbell", "dumbbells"],
          trainingDaysPerWeek: user?.onboardingData?.trainingDaysPerWeek || 4,
        },
      });
      return response.json();
    },
  });

  // Start elapsed timer on mount
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (restTimerRef.current) clearInterval(restTimerRef.current);
    };
  }, []);
  
  // Initialize workout only after routine queries have settled
  useEffect(() => {
    if (!hasInitialized && isRoutineResolved && user?.id && exerciseLibrary?.length) {
      setHasInitialized(true);
      initializeWorkout(todaysWorkout);
    }
  }, [hasInitialized, isRoutineResolved, user?.id, exerciseLibrary, todaysWorkout]);

  const initializeWorkout = async (resolvedTodaysWorkout: typeof todaysWorkout) => {
    if (!user?.id || !exerciseLibrary?.length) {
      return; // Guard already checked in useEffect
    }

    setIsGenerating(true);
    try {
      const session = await createSessionMutation.mutateAsync();
      setSessionId(session.id);

      const exerciseMap = new Map(exerciseLibrary.map(e => [e.id, e]));
      const workoutExercises: WorkoutExercise[] = [];
      let workoutNotes = "";

      // Check if we have an active routine with today's workout
      if (resolvedTodaysWorkout && resolvedTodaysWorkout.exercises.length > 0) {
        // Use exercises from active routine
        workoutNotes = `Today's workout: ${resolvedTodaysWorkout.dayName}`;
        
        for (let i = 0; i < resolvedTodaysWorkout.exercises.length; i++) {
          const routineEx = resolvedTodaysWorkout.exercises[i];
          const exerciseInfo = routineEx.exercise || exerciseMap.get(routineEx.exerciseId);
          
          if (!exerciseInfo) continue;

          const plannedReps = routineEx.repsMin === routineEx.repsMax 
            ? routineEx.repsMin 
            : Math.round((routineEx.repsMin + routineEx.repsMax) / 2);
          const plannedIntensity = routineEx.targetRpe ? `RPE ${routineEx.targetRpe}` : "RPE 7-8";

          const sessionExercise = await createSessionExerciseMutation.mutateAsync({
            sessionId: session.id,
            exerciseId: routineEx.exerciseId,
            orderIndex: i,
            plannedSets: routineEx.sets,
            plannedReps,
            plannedIntensity,
          });

          workoutExercises.push({
            id: exerciseInfo.id,
            sessionExerciseId: sessionExercise.id,
            exerciseId: routineEx.exerciseId,
            name: exerciseInfo.name,
            muscleTarget: exerciseInfo.muscleTarget,
            plannedSets: routineEx.sets,
            plannedReps,
            plannedIntensity,
            completedSets: 0,
            sets: [],
          });
        }
      }

      // Fallback: Generate workout using Pat AI if no active routine
      if (workoutExercises.length === 0) {
        const workout: GeneratedWorkout = await generateWorkoutMutation.mutateAsync();
        workoutNotes = workout.notes;

        for (let i = 0; i < workout.exercises.length; i++) {
          const planItem = workout.exercises[i];
          const exerciseInfo = exerciseMap.get(planItem.exerciseId);
          
          if (!exerciseInfo) continue;

          const sessionExercise = await createSessionExerciseMutation.mutateAsync({
            sessionId: session.id,
            exerciseId: planItem.exerciseId,
            orderIndex: i,
            plannedSets: planItem.sets,
            plannedReps: planItem.reps,
            plannedIntensity: planItem.intensity,
          });

          workoutExercises.push({
            id: exerciseInfo.id,
            sessionExerciseId: sessionExercise.id,
            exerciseId: planItem.exerciseId,
            name: exerciseInfo.name,
            muscleTarget: exerciseInfo.muscleTarget,
            plannedSets: planItem.sets,
            plannedReps: planItem.reps,
            plannedIntensity: planItem.intensity,
            completedSets: 0,
            sets: [],
          });
        }
      }

      // Final fallback: use first 5 exercises from library
      if (workoutExercises.length === 0) {
        const fallbackExercises = exerciseLibrary.slice(0, 5);
        for (let i = 0; i < fallbackExercises.length; i++) {
          const ex = fallbackExercises[i];
          const sessionExercise = await createSessionExerciseMutation.mutateAsync({
            sessionId: session.id,
            exerciseId: ex.id,
            orderIndex: i,
            plannedSets: 3,
            plannedReps: 10,
            plannedIntensity: "RPE 7-8",
          });

          workoutExercises.push({
            id: ex.id,
            sessionExerciseId: sessionExercise.id,
            exerciseId: ex.id,
            name: ex.name,
            muscleTarget: ex.muscleTarget,
            plannedSets: 3,
            plannedReps: 10,
            plannedIntensity: "RPE 7-8",
            completedSets: 0,
            sets: [],
          });
        }
      }

      setExercises(workoutExercises);
      setWorkoutNotes(workoutNotes);
      setPatMessage(workoutNotes || "Let's get started! Focus on form and controlled tempo.");
      setIsPatSpeaking(true);
      setTimeout(() => setIsPatSpeaking(false), 5000);
    } catch (error) {
      console.error("Failed to generate workout:", error);
      setPatMessage("Ready to train! Log your sets as you complete them.");
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (isPatSpeaking) {
      patPulse.value = withRepeat(
        withSequence(
          withTiming(1.1, { duration: 500 }),
          withTiming(1, { duration: 500 })
        ),
        -1,
        true
      );
    } else {
      patPulse.value = withSpring(1);
    }
  }, [isPatSpeaking]);

  const patChatMutation = useMutation({
    mutationFn: async (message: string) => {
      const response = await apiRequest("POST", "/api/pat/chat", {
        message,
        context: {
          currentExercise: currentExercise?.name,
          setData: currentExercise?.sets,
        },
      });
      return response.json();
    },
    onSuccess: (data) => {
      setPatMessage(data.message);
      setIsPatSpeaking(true);
      setTimeout(() => setIsPatSpeaking(false), 5000);
    },
  });

  const currentExercise = exercises[currentExerciseIndex];
  const nextExercise = exercises[currentExerciseIndex + 1];

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const handleRepeatLastEntry = () => {
    // First check current exercise's last completed set
    if (currentExercise.sets.length > 0) {
      const lastSet = currentExercise.sets[currentExercise.sets.length - 1];
      setWeight(String(lastSet.weight));
      setReps(String(lastSet.reps));
      if (lastSet.rpe) setRpe(lastSet.rpe);
      return;
    }
    // Then check previous sets from history
    if (currentExercise.previousSets && currentExercise.previousSets.length > 0) {
      const prevSet = currentExercise.previousSets[0];
      setWeight(String(prevSet.weight));
      setReps(String(prevSet.reps));
      if (prevSet.rpe) setRpe(prevSet.rpe);
      return;
    }
    // No previous data available
    if (Platform.OS === "web") {
      window.alert("No previous entry to repeat");
    } else {
      Alert.alert("No Data", "No previous entry to repeat");
    }
  };

  const handleLogSet = async () => {
    if (!weight || !reps) {
      Alert.alert("Missing Data", "Please enter weight and reps");
      return;
    }

    if (!currentExercise?.sessionExerciseId) {
      Alert.alert("Error", "Session not initialized properly");
      return;
    }

    const newSetIndex = currentExercise.sets.length;
    const weightKg = parseFloat(weight);
    const repCount = parseInt(reps, 10);

    try {
      const savedSet = await logSetMutation.mutateAsync({
        sessionExerciseId: currentExercise.sessionExerciseId,
        setIndex: newSetIndex,
        weightKg: weightKg.toString(),
        reps: repCount,
        rpe: rpe.toString(),
        restSeconds: 90,
      });

      const newSet = {
        id: savedSet.id,
        weight: weightKg,
        reps: repCount,
        rpe,
        setIndex: newSetIndex,
      };

      setExercises((prev) =>
        prev.map((ex, idx) =>
          idx === currentExerciseIndex
            ? {
                ...ex,
                sets: [...ex.sets, newSet],
                completedSets: ex.completedSets + 1,
              }
            : ex
        )
      );

      setWeight("");
      setReps("");
      startRestTimer();

      if (currentExercise.completedSets + 1 < currentExercise.plannedSets) {
        patChatMutation.mutate(
          `I just completed set ${currentExercise.completedSets + 1} of ${currentExercise.name} with ${weight}kg for ${reps} reps at RPE ${rpe}. Any feedback?`
        );
      }
    } catch (error) {
      console.error("Failed to log set:", error);
      Alert.alert("Error", "Failed to save set. Please try again.");
    }
  };

  const startRestTimer = () => {
    setIsResting(true);
    setRestSeconds(90);

    restTimerRef.current = setInterval(() => {
      setRestSeconds((prev) => {
        if (prev <= 1) {
          if (restTimerRef.current) clearInterval(restTimerRef.current);
          setIsResting(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const skipRest = () => {
    if (restTimerRef.current) clearInterval(restTimerRef.current);
    setIsResting(false);
    setRestSeconds(0);
  };

  const handleNextExercise = () => {
    if (currentExerciseIndex < exercises.length - 1) {
      setCurrentExerciseIndex((prev) => prev + 1);
      setWeight("");
      setReps("");
      setIsResting(false);
      if (restTimerRef.current) clearInterval(restTimerRef.current);
    }
  };

  const handleEndWorkout = async () => {
    const totalVolume = exercises.reduce(
      (acc, ex) =>
        acc + ex.sets.reduce((setAcc, set) => setAcc + set.weight * set.reps, 0),
      0
    );

    Alert.alert(
      "End Workout?",
      `Total volume: ${Math.round(totalVolume).toLocaleString()}kg\nAre you sure you want to finish?`,
      [
        { text: "Continue", style: "cancel" },
        {
          text: "End Workout",
          style: "destructive",
          onPress: async () => {
            if (sessionId) {
              try {
                await updateSessionMutation.mutateAsync({
                  id: sessionId,
                  data: {
                    status: "completed",
                    endTime: new Date().toISOString(),
                    totalVolumeKg: totalVolume.toString(),
                  },
                });
                queryClient.invalidateQueries({ queryKey: ["/api/sessions"] });
                queryClient.invalidateQueries({ queryKey: ["/api/gamification"] });
              } catch (error) {
                console.error("Failed to update session:", error);
              }
            }
            navigation.goBack();
          },
        },
      ]
    );
  };

  const handlePatPress = () => {
    if (Platform.OS === "web") {
      Alert.alert(
        "Voice Commands",
        "Voice interaction with Pat is available in Expo Go on your phone. Scan the QR code to try it!\n\nFor now, Pat will give you a text-based coaching tip.",
        [
          { text: "Got it", onPress: () => patChatMutation.mutate("Hey Pat, give me a quick tip for my current exercise") }
        ]
      );
    } else {
      patChatMutation.mutate(
        "Hey Pat, give me a quick tip for my current exercise"
      );
    }
  };

  const PAIN_AREAS = [
    { id: "shoulder", label: "Shoulder", icon: "target" },
    { id: "elbow", label: "Elbow", icon: "activity" },
    { id: "wrist", label: "Wrist", icon: "circle" },
    { id: "lower_back", label: "Lower Back", icon: "anchor" },
    { id: "knee", label: "Knee", icon: "life-buoy" },
    { id: "hip", label: "Hip", icon: "maximize" },
    { id: "neck", label: "Neck", icon: "chevrons-up" },
    { id: "other", label: "Other", icon: "plus-circle" },
  ];

  const handlePainReport = async () => {
    if (!selectedPainArea || !currentExercise) return;
    
    setIsSubstituting(true);
    setShowPainModal(false);
    
    try {
      const result = await substituteExerciseMutation.mutateAsync({
        exerciseId: currentExercise.exerciseId,
        painArea: selectedPainArea,
        painLevel: painLevel,
      });
      
      if (result.substitute) {
        const substituteExercise = exerciseLibrary?.find(
          (ex: any) => ex.id === result.substitute.exerciseId || ex.name.toLowerCase() === result.substitute.name?.toLowerCase()
        );
        
        if (substituteExercise) {
          setExercises(prev => prev.map((ex, idx) => 
            idx === currentExerciseIndex ? {
              ...ex,
              exerciseId: substituteExercise.id,
              name: substituteExercise.name,
              muscleTarget: substituteExercise.muscleTarget,
            } : ex
          ));
          setPatMessage(`Switched to ${substituteExercise.name}. ${result.reason}`);
        } else {
          setPatMessage(result.reason || "Consider skipping this exercise to avoid aggravating the pain.");
        }
      } else {
        setPatMessage(result.reason || "Consider reducing weight or range of motion.");
      }
    } catch (error) {
      setPatMessage("I recommend reducing the weight or skipping this exercise if pain persists.");
    } finally {
      setIsSubstituting(false);
      setSelectedPainArea(null);
      setPainLevel(3);
    }
  };

  const totalVolume = exercises.reduce(
    (acc, ex) =>
      acc + ex.sets.reduce((setAcc, set) => setAcc + set.weight * set.reps, 0),
    0
  );

  if (isGenerating) {
    return (
      <ThemedView style={styles.container}>
        <View style={[styles.loadingContainer, { paddingTop: insets.top + Spacing.xl }]}>
          <View style={styles.patLoadingIcon}>
            <Feather name="cpu" size={48} color={Colors.dark.patAccent} />
          </View>
          <ActivityIndicator size="large" color={Colors.dark.primary} style={{ marginTop: Spacing.xl }} />
          <ThemedText type="h3" style={styles.loadingTitle}>
            Pat is designing your workout
          </ThemedText>
          <ThemedText type="body" style={styles.loadingSubtitle}>
            Analyzing your goals and recovery status...
          </ThemedText>
        </View>
      </ThemedView>
    );
  }

  if (exercises.length === 0) {
    return (
      <ThemedView style={styles.container}>
        <View style={[styles.loadingContainer, { paddingTop: insets.top + Spacing.xl }]}>
          <Feather name="alert-circle" size={48} color={Colors.dark.warning} />
          <ThemedText type="h3" style={styles.loadingTitle}>
            No exercises available
          </ThemedText>
          <ThemedText type="body" style={styles.loadingSubtitle}>
            Please check exercise library setup
          </ThemedText>
          <Button onPress={() => navigation.goBack()} style={{ marginTop: Spacing.xl }}>
            Go Back
          </Button>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + Spacing.md }]}>
        <Pressable onPress={handleEndWorkout} style={styles.closeButton}>
          <Feather name="x" size={24} color={Colors.dark.text} />
        </Pressable>
        <View style={styles.timerContainer}>
          <Feather name="clock" size={16} color={Colors.dark.textSecondary} />
          <ThemedText type="h4" style={styles.timerText}>
            {formatTime(elapsedSeconds)}
          </ThemedText>
        </View>
        <View style={styles.headerButtons}>
          <Pressable
            onPress={() => setShowPainModal(true)}
            style={styles.painButton}
          >
            <Feather name="alert-triangle" size={18} color={Colors.dark.warning} />
          </Pressable>
          <AnimatedPressable
            onPress={handlePatPress}
            style={[styles.patButton, patAnimatedStyle]}
          >
            <Feather
              name="mic"
              size={20}
              color={isPatSpeaking ? Colors.dark.patAccent : Colors.dark.text}
            />
          </AnimatedPressable>
        </View>
      </View>

      {patMessage ? (
        <Animated.View
          entering={FadeInUp.duration(300)}
          style={styles.patBanner}
        >
          <View style={styles.patBannerIcon}>
            <Feather name="cpu" size={16} color={Colors.dark.patAccent} />
          </View>
          <ThemedText type="small" style={styles.patBannerText}>
            {patMessage}
          </ThemedText>
          <Pressable onPress={() => setPatMessage("")}>
            <Feather name="x" size={16} color={Colors.dark.textSecondary} />
          </Pressable>
        </Animated.View>
      ) : null}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + Spacing.xl },
        ]}
      >
        <Animated.View entering={FadeInDown.delay(100)}>
          <Card style={styles.currentExerciseCard} elevation={2}>
            <View style={styles.exerciseHeader}>
              <View style={{ flex: 1 }}>
                <ThemedText type="small" style={styles.exerciseLabel}>
                  Current Exercise
                </ThemedText>
                <ThemedText type="h2">{currentExercise.name}</ThemedText>
                <ThemedText type="small" style={styles.muscleTarget}>
                  {currentExercise.muscleTarget}
                </ThemedText>
                {currentExercise.plannedIntensity ? (
                  <ThemedText type="small" style={styles.intensityTarget}>
                    Target: {currentExercise.plannedReps} reps @ {currentExercise.plannedIntensity}
                  </ThemedText>
                ) : null}
              </View>
              <View style={styles.setProgress}>
                <ThemedText type="h1" style={styles.setCount}>
                  {currentExercise.completedSets}
                </ThemedText>
                <ThemedText type="body" style={styles.setTotal}>
                  /{currentExercise.plannedSets}
                </ThemedText>
              </View>
            </View>

            <View style={styles.setTableContainer}>
              <View style={styles.setTableHeader}>
                <ThemedText type="small" style={[styles.setTableHeaderText, styles.setTableCol1]}>SET</ThemedText>
                <ThemedText type="small" style={[styles.setTableHeaderText, styles.setTableCol2]}>PREV</ThemedText>
                <ThemedText type="small" style={[styles.setTableHeaderText, styles.setTableCol3]}>WEIGHT</ThemedText>
                <ThemedText type="small" style={[styles.setTableHeaderText, styles.setTableCol4]}>REPS</ThemedText>
                <ThemedText type="small" style={[styles.setTableHeaderText, styles.setTableCol5]}>RPE</ThemedText>
                <View style={styles.setTableCol6} />
              </View>
              {Array.from({ length: currentExercise.plannedSets }).map((_, idx) => {
                const completedSet = currentExercise.sets[idx];
                const prevSet = currentExercise.previousSets?.[idx];
                const isComplete = !!completedSet;
                const isCurrent = idx === currentExercise.sets.length && !isResting;
                
                return (
                  <View 
                    key={idx} 
                    style={[
                      styles.setTableRow,
                      isComplete && styles.setTableRowComplete,
                      isCurrent && styles.setTableRowCurrent,
                    ]}
                  >
                    <ThemedText type="body" style={[styles.setTableCell, styles.setTableCol1, styles.setNumber]}>
                      {idx + 1}
                    </ThemedText>
                    <ThemedText type="small" style={[styles.setTableCell, styles.setTableCol2, styles.prevData]}>
                      {prevSet ? `${prevSet.weight}x${prevSet.reps}` : "-"}
                    </ThemedText>
                    <ThemedText type="body" style={[styles.setTableCell, styles.setTableCol3]}>
                      {isComplete ? `${completedSet.weight}` : isCurrent ? weight || "-" : "-"}
                    </ThemedText>
                    <ThemedText type="body" style={[styles.setTableCell, styles.setTableCol4]}>
                      {isComplete ? completedSet.reps : isCurrent ? reps || "-" : "-"}
                    </ThemedText>
                    <View style={[styles.setTableCol5, styles.rpeCell]}>
                      {isComplete ? (
                        <View style={[styles.rpeBadge, getRpeBadgeStyle(completedSet.rpe)]}>
                          <ThemedText type="small" style={styles.rpeBadgeText}>
                            {completedSet.rpe}
                          </ThemedText>
                        </View>
                      ) : (
                        <ThemedText type="body" style={styles.setTableCell}>-</ThemedText>
                      )}
                    </View>
                    <View style={[styles.setTableCol6, styles.checkCell]}>
                      {isComplete ? (
                        <View style={styles.checkCircle}>
                          <Feather name="check" size={14} color={Colors.dark.text} />
                        </View>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
          </Card>
        </Animated.View>

        {isResting ? (
          <Animated.View entering={FadeInDown.delay(200)}>
            <Card style={styles.restCard} elevation={1}>
              <View style={styles.restContent}>
                <View style={styles.restTimer}>
                  <ThemedText type="h1" style={styles.restTime}>
                    {formatTime(restSeconds)}
                  </ThemedText>
                  <ThemedText type="small" style={styles.restLabel}>
                    Rest Time
                  </ThemedText>
                </View>
                <Pressable onPress={skipRest} style={styles.skipButton}>
                  <Feather
                    name="skip-forward"
                    size={20}
                    color={Colors.dark.primary}
                  />
                  <ThemedText type="small" style={styles.skipText}>
                    Skip
                  </ThemedText>
                </Pressable>
              </View>
            </Card>
          </Animated.View>
        ) : (
          <Animated.View entering={FadeInDown.delay(200)}>
            <Card style={styles.inputCard} elevation={1}>
              <View style={styles.inputRow}>
                <View style={styles.inputGroup}>
                  <ThemedText type="small" style={styles.inputLabel}>
                    Weight (kg)
                  </ThemedText>
                  <TextInput
                    style={styles.input}
                    value={weight}
                    onChangeText={setWeight}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={Colors.dark.textSecondary}
                  />
                </View>
                <View style={styles.inputGroup}>
                  <ThemedText type="small" style={styles.inputLabel}>
                    Reps
                  </ThemedText>
                  <TextInput
                    style={styles.input}
                    value={reps}
                    onChangeText={setReps}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={Colors.dark.textSecondary}
                  />
                </View>
              </View>

              <View style={styles.rpeSection}>
                <ThemedText type="small" style={styles.inputLabel}>
                  RPE: {rpe}
                </ThemedText>
                <View style={styles.rpeButtons}>
                  {[6, 7, 8, 9, 10].map((value) => (
                    <Pressable
                      key={value}
                      onPress={() => setRpe(value)}
                      style={[
                        styles.rpeButton,
                        rpe === value && styles.rpeButtonActive,
                      ]}
                    >
                      <ThemedText
                        type="small"
                        style={[
                          styles.rpeText,
                          rpe === value && styles.rpeTextActive,
                        ]}
                      >
                        {value}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.logButtonRow}>
                <Pressable 
                  onPress={handleRepeatLastEntry}
                  style={styles.repeatButton}
                >
                  <Feather name="repeat" size={18} color={Colors.dark.primary} />
                </Pressable>
                <Button 
                  onPress={handleLogSet} 
                  style={styles.logButton}
                  disabled={logSetMutation.isPending}
                >
                  {logSetMutation.isPending ? "Saving..." : "Log Set"}
                </Button>
              </View>
            </Card>
          </Animated.View>
        )}

        {nextExercise && (
          <Animated.View entering={FadeInDown.delay(300)}>
            <Pressable onPress={handleNextExercise}>
              <Card style={styles.nextExerciseCard} elevation={1}>
                <View style={styles.nextContent}>
                  <View>
                    <ThemedText type="small" style={styles.nextLabel}>
                      Up Next
                    </ThemedText>
                    <ThemedText type="h4">{nextExercise.name}</ThemedText>
                    <ThemedText type="small" style={styles.nextSets}>
                      {nextExercise.plannedSets} sets x {nextExercise.plannedReps || "?"} reps
                    </ThemedText>
                  </View>
                  <Feather
                    name="chevron-right"
                    size={24}
                    color={Colors.dark.textSecondary}
                  />
                </View>
              </Card>
            </Pressable>
          </Animated.View>
        )}

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <ThemedText type="h3" style={styles.statValue}>
              {Math.round(totalVolume).toLocaleString()}kg
            </ThemedText>
            <ThemedText type="small" style={styles.statLabel}>
              Total Volume
            </ThemedText>
          </View>
          <View style={styles.statItem}>
            <ThemedText type="h3" style={styles.statValue}>
              {exercises.reduce((acc, ex) => acc + ex.completedSets, 0)}
            </ThemedText>
            <ThemedText type="small" style={styles.statLabel}>
              Sets Complete
            </ThemedText>
          </View>
        </View>

        {currentExercise.completedSets >= currentExercise.plannedSets &&
          currentExerciseIndex === exercises.length - 1 && (
            <Button
              onPress={handleEndWorkout}
              style={styles.finishButton}
            >
              Finish Workout
            </Button>
          )}
      </ScrollView>

      {showPainModal && (
        <View style={[styles.modalOverlay, { paddingTop: insets.top }]}>
          <Animated.View 
            entering={FadeInDown.duration(300)}
            style={styles.painModal}
          >
            <View style={styles.painModalHeader}>
              <ThemedText type="h3">Report Pain</ThemedText>
              <Pressable onPress={() => setShowPainModal(false)}>
                <Feather name="x" size={24} color={Colors.dark.text} />
              </Pressable>
            </View>
            
            <ThemedText type="body" style={styles.painDescription}>
              Pat will suggest an alternative exercise that avoids the affected area.
            </ThemedText>

            <ThemedText type="small" style={styles.painSectionLabel}>
              Pain Location
            </ThemedText>
            <View style={styles.painAreasGrid}>
              {PAIN_AREAS.map((area) => (
                <Pressable
                  key={area.id}
                  onPress={() => setSelectedPainArea(area.id)}
                  style={[
                    styles.painAreaButton,
                    selectedPainArea === area.id && styles.painAreaButtonActive,
                  ]}
                >
                  <Feather
                    name={area.icon as any}
                    size={20}
                    color={selectedPainArea === area.id ? Colors.dark.text : Colors.dark.textSecondary}
                  />
                  <ThemedText
                    type="small"
                    style={[
                      styles.painAreaLabel,
                      selectedPainArea === area.id && styles.painAreaLabelActive,
                    ]}
                  >
                    {area.label}
                  </ThemedText>
                </Pressable>
              ))}
            </View>

            <ThemedText type="small" style={styles.painSectionLabel}>
              Pain Level: {painLevel}/5
            </ThemedText>
            <View style={styles.painLevelRow}>
              {[1, 2, 3, 4, 5].map((level) => (
                <Pressable
                  key={level}
                  onPress={() => setPainLevel(level)}
                  style={[
                    styles.painLevelButton,
                    painLevel >= level && styles.painLevelButtonActive,
                    level <= 2 && painLevel >= level && { backgroundColor: Colors.dark.success },
                    level === 3 && painLevel >= level && { backgroundColor: Colors.dark.warning },
                    level >= 4 && painLevel >= level && { backgroundColor: Colors.dark.danger },
                  ]}
                >
                  <ThemedText type="small" style={styles.painLevelText}>
                    {level}
                  </ThemedText>
                </Pressable>
              ))}
            </View>

            <Button
              onPress={handlePainReport}
              style={styles.painSubmitButton}
              disabled={!selectedPainArea || isSubstituting}
            >
              {isSubstituting ? "Finding Alternative..." : "Get Exercise Alternative"}
            </Button>
          </Animated.View>
        </View>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.backgroundRoot,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.xl,
  },
  patLoadingIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: Colors.dark.patAccent,
  },
  loadingTitle: {
    marginTop: Spacing.lg,
    textAlign: "center",
  },
  loadingSubtitle: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.sm,
    textAlign: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.dark.backgroundDefault,
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  timerContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  timerText: {
    fontFamily: "ui-monospace",
  },
  patButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.dark.patAccent,
  },
  patBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.dark.backgroundSecondary,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderLeftWidth: 3,
    borderLeftColor: Colors.dark.patAccent,
    gap: Spacing.sm,
  },
  patBannerIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.dark.backgroundTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  patBannerText: {
    flex: 1,
    color: Colors.dark.text,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  currentExerciseCard: {
    marginBottom: Spacing.lg,
    backgroundColor: Colors.dark.backgroundSecondary,
  },
  exerciseHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  exerciseLabel: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.xs,
  },
  muscleTarget: {
    color: Colors.dark.primary,
    marginTop: Spacing.xs,
  },
  intensityTarget: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.xs,
  },
  setProgress: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  setCount: {
    color: Colors.dark.primary,
    fontFamily: "ui-monospace",
  },
  setTotal: {
    color: Colors.dark.textSecondary,
  },
  setTableContainer: {
    marginTop: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.divider,
  },
  setTableHeader: {
    flexDirection: "row",
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.divider,
  },
  setTableHeaderText: {
    color: Colors.dark.textSecondary,
    fontWeight: "600",
    fontSize: 11,
    textAlign: "center",
  },
  setTableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.divider,
  },
  setTableRowComplete: {
    backgroundColor: "rgba(74, 222, 128, 0.08)",
  },
  setTableRowCurrent: {
    backgroundColor: "rgba(255, 107, 53, 0.1)",
    borderLeftWidth: 3,
    borderLeftColor: Colors.dark.primary,
  },
  setTableCell: {
    textAlign: "center",
    color: Colors.dark.text,
  },
  setTableCol1: {
    width: 36,
  },
  setTableCol2: {
    width: 60,
    flex: 0,
  },
  setTableCol3: {
    flex: 1,
  },
  setTableCol4: {
    flex: 1,
  },
  setTableCol5: {
    width: 44,
    alignItems: "center",
  },
  setTableCol6: {
    width: 32,
    alignItems: "center",
  },
  setNumber: {
    fontWeight: "700",
    color: Colors.dark.textSecondary,
  },
  prevData: {
    color: Colors.dark.textSecondary,
    fontSize: 11,
  },
  rpeCell: {
    justifyContent: "center",
  },
  rpeBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.dark.warning,
  },
  rpeBadgeText: {
    color: Colors.dark.text,
    fontWeight: "700",
    fontSize: 12,
  },
  checkCell: {
    justifyContent: "center",
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.dark.success,
    alignItems: "center",
    justifyContent: "center",
  },
  restCard: {
    marginBottom: Spacing.lg,
    backgroundColor: Colors.dark.backgroundDefault,
    borderWidth: 1,
    borderColor: Colors.dark.warning,
  },
  restContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  restTimer: {
    alignItems: "center",
  },
  restTime: {
    color: Colors.dark.warning,
    fontFamily: "ui-monospace",
  },
  restLabel: {
    color: Colors.dark.textSecondary,
  },
  skipButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  skipText: {
    color: Colors.dark.primary,
  },
  inputCard: {
    marginBottom: Spacing.lg,
  },
  inputRow: {
    flexDirection: "row",
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  inputGroup: {
    flex: 1,
  },
  inputLabel: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.sm,
  },
  input: {
    height: Spacing.inputHeight,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg,
    color: Colors.dark.text,
    fontSize: Typography.h3.fontSize,
    fontWeight: "600",
    textAlign: "center",
  },
  rpeSection: {
    marginBottom: Spacing.lg,
  },
  rpeButtons: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  rpeButton: {
    flex: 1,
    height: 40,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "transparent",
  },
  rpeButtonActive: {
    backgroundColor: Colors.dark.primary,
    borderColor: Colors.dark.primary,
  },
  rpeText: {
    color: Colors.dark.textSecondary,
  },
  rpeTextActive: {
    color: Colors.dark.text,
    fontWeight: "600",
  },
  logButtonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  repeatButton: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.dark.primary + "40",
  },
  logButton: {
    flex: 1,
  },
  nextExerciseCard: {
    marginBottom: Spacing.lg,
    opacity: 0.8,
  },
  nextContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  nextLabel: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.xs,
  },
  nextSets: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.xs,
  },
  statsRow: {
    flexDirection: "row",
    gap: Spacing.md,
    marginTop: Spacing.lg,
  },
  statItem: {
    flex: 1,
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    alignItems: "center",
  },
  statValue: {
    color: Colors.dark.text,
    marginBottom: Spacing.xs,
  },
  statLabel: {
    color: Colors.dark.textSecondary,
  },
  finishButton: {
    marginTop: Spacing.xl,
    backgroundColor: Colors.dark.success,
  },
  headerButtons: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  painButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.dark.warning,
  },
  modalOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    paddingHorizontal: Spacing.lg,
  },
  painModal: {
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
  },
  painModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.lg,
  },
  painDescription: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.xl,
  },
  painSectionLabel: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.md,
    fontWeight: "600",
  },
  painAreasGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  painAreaButton: {
    width: "22%",
    aspectRatio: 1,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "transparent",
  },
  painAreaButtonActive: {
    borderColor: Colors.dark.warning,
    backgroundColor: Colors.dark.elevated,
  },
  painAreaLabel: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.xs,
    fontSize: 10,
    textAlign: "center",
  },
  painAreaLabelActive: {
    color: Colors.dark.text,
  },
  painLevelRow: {
    flexDirection: "row",
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  painLevelButton: {
    flex: 1,
    height: 44,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  painLevelButtonActive: {
    backgroundColor: Colors.dark.warning,
  },
  painLevelText: {
    color: Colors.dark.text,
    fontWeight: "600",
  },
  painSubmitButton: {
    backgroundColor: Colors.dark.warning,
  },
});
