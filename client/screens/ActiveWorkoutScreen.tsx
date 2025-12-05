import React, { useState, useEffect, useRef } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  Alert,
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
import { useMutation } from "@tanstack/react-query";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/query-client";
import { Spacing, BorderRadius, Colors, Typography } from "@/constants/theme";

interface WorkoutExercise {
  id: string;
  name: string;
  muscleTarget: string;
  plannedSets: number;
  completedSets: number;
  sets: { weight: number; reps: number; rpe?: number }[];
}

const MOCK_EXERCISES: WorkoutExercise[] = [
  {
    id: "1",
    name: "Bench Press",
    muscleTarget: "Chest",
    plannedSets: 4,
    completedSets: 0,
    sets: [],
  },
  {
    id: "2",
    name: "Incline Dumbbell Press",
    muscleTarget: "Chest",
    plannedSets: 3,
    completedSets: 0,
    sets: [],
  },
  {
    id: "3",
    name: "Cable Fly",
    muscleTarget: "Chest",
    plannedSets: 3,
    completedSets: 0,
    sets: [],
  },
  {
    id: "4",
    name: "Overhead Press",
    muscleTarget: "Shoulders",
    plannedSets: 3,
    completedSets: 0,
    sets: [],
  },
  {
    id: "5",
    name: "Tricep Pushdown",
    muscleTarget: "Arms",
    plannedSets: 3,
    completedSets: 0,
    sets: [],
  },
];

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function ActiveWorkoutScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { user } = useAuth();
  const [exercises, setExercises] = useState<WorkoutExercise[]>(MOCK_EXERCISES);
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");
  const [rpe, setRpe] = useState(7);
  const [isResting, setIsResting] = useState(false);
  const [restSeconds, setRestSeconds] = useState(90);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [patMessage, setPatMessage] = useState("");
  const [isPatSpeaking, setIsPatSpeaking] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const restTimerRef = useRef<NodeJS.Timeout | null>(null);

  const patPulse = useSharedValue(1);
  const patAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: patPulse.value }],
  }));

  useEffect(() => {
    timerRef.current = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (restTimerRef.current) clearInterval(restTimerRef.current);
    };
  }, []);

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

  const handleLogSet = () => {
    if (!weight || !reps) {
      Alert.alert("Missing Data", "Please enter weight and reps");
      return;
    }

    const newSet = {
      weight: parseFloat(weight),
      reps: parseInt(reps, 10),
      rpe,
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

  const handleEndWorkout = () => {
    Alert.alert(
      "End Workout?",
      "Are you sure you want to finish this session?",
      [
        { text: "Continue", style: "cancel" },
        {
          text: "End Workout",
          style: "destructive",
          onPress: () => navigation.goBack(),
        },
      ]
    );
  };

  const handlePatPress = () => {
    patChatMutation.mutate(
      "Hey Pat, give me a quick tip for my current exercise"
    );
  };

  const totalVolume = exercises.reduce(
    (acc, ex) =>
      acc + ex.sets.reduce((setAcc, set) => setAcc + set.weight * set.reps, 0),
    0
  );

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
              <View>
                <ThemedText type="small" style={styles.exerciseLabel}>
                  Current Exercise
                </ThemedText>
                <ThemedText type="h2">{currentExercise.name}</ThemedText>
                <ThemedText type="small" style={styles.muscleTarget}>
                  {currentExercise.muscleTarget}
                </ThemedText>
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

            {currentExercise.sets.length > 0 && (
              <View style={styles.previousSets}>
                <ThemedText type="small" style={styles.previousLabel}>
                  Previous sets:
                </ThemedText>
                <View style={styles.setsRow}>
                  {currentExercise.sets.map((set, idx) => (
                    <View key={idx} style={styles.setPill}>
                      <ThemedText type="small" style={styles.setPillText}>
                        {set.weight}kg x {set.reps}
                      </ThemedText>
                    </View>
                  ))}
                </View>
              </View>
            )}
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

              <Button onPress={handleLogSet} style={styles.logButton}>
                Log Set
              </Button>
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
                      {nextExercise.plannedSets} sets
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
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.backgroundRoot,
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
  previousSets: {
    marginTop: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.divider,
  },
  previousLabel: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.sm,
  },
  setsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  setPill: {
    backgroundColor: Colors.dark.backgroundTertiary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  setPillText: {
    color: Colors.dark.text,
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
  logButton: {
    marginTop: Spacing.sm,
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
});
