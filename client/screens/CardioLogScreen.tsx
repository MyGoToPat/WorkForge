import React, { useState, useMemo, useCallback } from "react";
import {
  View,
  StyleSheet,
  Pressable,
  FlatList,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { Spacing, BorderRadius, Colors, Typography } from "@/constants/theme";
import { getApiUrl, apiRequest } from "@/lib/query-client";
import { useAuth } from "@/hooks/useAuth";
import type { RootStackParamList } from "@/navigation/RootStackNavigator";
import type { Exercise } from "@shared/schema";

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface CardioLogData {
  exerciseId: string;
  durationSeconds: number;
  distanceMeters?: number;
  caloriesBurned?: number;
  avgHeartRate?: number;
  notes?: string;
}

export default function CardioLogScreen() {
  const navigation = useNavigation<NavigationProp>();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [distanceValue, setDistanceValue] = useState("");
  const [caloriesValue, setCaloriesValue] = useState("");
  const [heartRateValue, setHeartRateValue] = useState("");
  const [notes, setNotes] = useState("");
  const [step, setStep] = useState<"select" | "log">("select");

  const { data: exercisesData = [] } = useQuery<Exercise[]>({
    queryKey: ["/api/exercises"],
  });

  const cardioExercises = useMemo(() => {
    return exercisesData.filter(e => e.exerciseType === "cardio");
  }, [exercisesData]);

  const saveCardioMutation = useMutation({
    mutationFn: async (data: CardioLogData) => {
      if (!user?.id) throw new Error("Not logged in");
      return apiRequest("POST", `/api/cardio-sessions`, {
        ...data,
        userId: user.id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cardio-sessions"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        "Cardio Logged",
        "Your cardio session has been recorded successfully.",
        [{ text: "Done", onPress: () => navigation.goBack() }]
      );
    },
    onError: (error) => {
      Alert.alert("Error", "Failed to save cardio session. Please try again.");
      console.error("Failed to save cardio:", error);
    },
  });

  const handleSelectExercise = useCallback((exercise: Exercise) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedExercise(exercise);
    if (exercise.defaultDurationSeconds) {
      setDurationMinutes(Math.round(exercise.defaultDurationSeconds / 60));
    }
    setStep("log");
  }, []);

  const handleSave = useCallback(() => {
    if (!selectedExercise) return;

    const data: CardioLogData = {
      exerciseId: selectedExercise.id,
      durationSeconds: durationMinutes * 60,
    };

    if (distanceValue && selectedExercise.tracksDistance) {
      data.distanceMeters = parseFloat(distanceValue) * 1609.34;
    }
    if (caloriesValue) {
      data.caloriesBurned = parseInt(caloriesValue, 10);
    }
    if (heartRateValue) {
      data.avgHeartRate = parseInt(heartRateValue, 10);
    }
    if (notes.trim()) {
      data.notes = notes.trim();
    }

    saveCardioMutation.mutate(data);
  }, [selectedExercise, durationMinutes, distanceValue, caloriesValue, heartRateValue, notes, saveCardioMutation]);

  const handleBack = useCallback(() => {
    if (step === "log") {
      setStep("select");
      setSelectedExercise(null);
    } else {
      navigation.goBack();
    }
  }, [step, navigation]);

  const adjustDuration = useCallback((delta: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setDurationMinutes(prev => Math.max(1, Math.min(180, prev + delta)));
  }, []);

  const renderExerciseItem = useCallback(({ item, index }: { item: Exercise; index: number }) => (
    <Animated.View entering={FadeInDown.delay(index * 30)}>
      <Card
        style={styles.exerciseCard}
        elevation={1}
        onPress={() => handleSelectExercise(item)}
      >
        <View style={styles.exerciseContent}>
          <View style={styles.exerciseIcon}>
            <Feather name="heart" size={24} color={Colors.dark.primary} />
          </View>
          <View style={styles.exerciseInfo}>
            <ThemedText type="h4" style={styles.exerciseName}>
              {item.name}
            </ThemedText>
            <ThemedText type="small" style={styles.exerciseDetail}>
              {item.movementPattern} {item.tracksDistance ? "• Tracks distance" : ""}
            </ThemedText>
          </View>
          <Feather name="chevron-right" size={20} color={Colors.dark.textSecondary} />
        </View>
      </Card>
    </Animated.View>
  ), [handleSelectExercise]);

  const renderSelectStep = () => (
    <FlatList
      data={cardioExercises}
      renderItem={renderExerciseItem}
      keyExtractor={(item) => item.id}
      contentContainerStyle={[
        styles.listContent,
        { paddingBottom: insets.bottom + Spacing.xl },
      ]}
      showsVerticalScrollIndicator={false}
      ListEmptyComponent={
        <View style={styles.emptyState}>
          <Feather name="activity" size={48} color={Colors.dark.textSecondary} />
          <ThemedText type="body" style={styles.emptyText}>
            No cardio exercises available
          </ThemedText>
        </View>
      }
    />
  );

  const renderLogStep = () => (
    <KeyboardAwareScrollViewCompat
      contentContainerStyle={[
        styles.logContent,
        { paddingBottom: insets.bottom + Spacing.xl },
      ]}
    >
      <Card style={styles.selectedExerciseCard} elevation={2}>
        <View style={styles.selectedHeader}>
          <View style={styles.exerciseIcon}>
            <Feather name="heart" size={24} color={Colors.dark.primary} />
          </View>
          <View style={styles.exerciseInfo}>
            <ThemedText type="h3" style={styles.selectedName}>
              {selectedExercise?.name}
            </ThemedText>
            <ThemedText type="small" style={styles.exerciseDetail}>
              {selectedExercise?.movementPattern}
            </ThemedText>
          </View>
        </View>
      </Card>

      <View style={styles.section}>
        <ThemedText type="h4" style={styles.sectionTitle}>Duration</ThemedText>
        <View style={styles.durationControl}>
          <Pressable
            style={styles.durationButton}
            onPress={() => adjustDuration(-5)}
          >
            <Feather name="minus" size={24} color={Colors.dark.text} />
          </Pressable>
          <View style={styles.durationDisplay}>
            <ThemedText type="h1" style={styles.durationValue}>
              {durationMinutes}
            </ThemedText>
            <ThemedText type="body" style={styles.durationUnit}>minutes</ThemedText>
          </View>
          <Pressable
            style={styles.durationButton}
            onPress={() => adjustDuration(5)}
          >
            <Feather name="plus" size={24} color={Colors.dark.text} />
          </Pressable>
        </View>
      </View>

      {selectedExercise?.tracksDistance ? (
        <View style={styles.section}>
          <ThemedText type="h4" style={styles.sectionTitle}>Distance (miles)</ThemedText>
          <View style={styles.inputContainer}>
            <Feather name="map-pin" size={20} color={Colors.dark.textSecondary} />
            <input
              style={styles.textInputWeb}
              placeholder="0.0"
              value={distanceValue}
              onChange={(e) => setDistanceValue(e.target.value)}
              type="number"
              step="0.1"
            />
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <ThemedText type="h4" style={styles.sectionTitle}>Calories Burned (optional)</ThemedText>
        <View style={styles.inputContainer}>
          <Feather name="zap" size={20} color={Colors.dark.textSecondary} />
          <input
            style={styles.textInputWeb}
            placeholder="0"
            value={caloriesValue}
            onChange={(e) => setCaloriesValue(e.target.value)}
            type="number"
          />
        </View>
      </View>

      <View style={styles.section}>
        <ThemedText type="h4" style={styles.sectionTitle}>Avg Heart Rate (optional)</ThemedText>
        <View style={styles.inputContainer}>
          <Feather name="heart" size={20} color={Colors.dark.textSecondary} />
          <input
            style={styles.textInputWeb}
            placeholder="0"
            value={heartRateValue}
            onChange={(e) => setHeartRateValue(e.target.value)}
            type="number"
          />
        </View>
      </View>

      <View style={styles.buttonContainer}>
        <Button
          onPress={handleSave}
          disabled={saveCardioMutation.isPending}
        >
          {saveCardioMutation.isPending ? "Saving..." : "Save Cardio Session"}
        </Button>
      </View>
    </KeyboardAwareScrollViewCompat>
  );

  return (
    <ThemedView style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + Spacing.md }]}>
        <Pressable style={styles.backButton} onPress={handleBack}>
          <Feather name="arrow-left" size={24} color={Colors.dark.text} />
        </Pressable>
        <View style={styles.headerTitle}>
          <ThemedText type="h2">
            {step === "select" ? "Log Cardio" : "Record Session"}
          </ThemedText>
          <ThemedText type="small" style={styles.headerSubtitle}>
            {step === "select" ? "Choose an activity" : "Enter your workout details"}
          </ThemedText>
        </View>
        {step === "select" ? (
          <Pressable 
            style={styles.hiitButton} 
            onPress={() => navigation.navigate("HIITTimer")}
          >
            <Feather name="clock" size={20} color={Colors.dark.primary} />
            <ThemedText type="small" style={styles.hiitButtonText}>HIIT</ThemedText>
          </Pressable>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      {step === "select" ? renderSelectStep() : renderLogStep()}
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
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.divider,
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    alignItems: "center",
  },
  headerSubtitle: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.xs,
  },
  headerSpacer: {
    width: 44,
  },
  hiitButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.dark.primary + "20",
    borderRadius: BorderRadius.md,
  },
  hiitButtonText: {
    color: Colors.dark.primary,
    fontWeight: "600",
  },
  listContent: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  exerciseCard: {
    marginBottom: Spacing.sm,
  },
  exerciseContent: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  exerciseIcon: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  exerciseInfo: {
    flex: 1,
  },
  exerciseName: {
    color: Colors.dark.text,
  },
  exerciseDetail: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.xs,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing["3xl"],
    gap: Spacing.lg,
  },
  emptyText: {
    color: Colors.dark.textSecondary,
    textAlign: "center",
  },
  logContent: {
    padding: Spacing.lg,
    gap: Spacing.xl,
  },
  selectedExerciseCard: {
    padding: Spacing.lg,
  },
  selectedHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  selectedName: {
    color: Colors.dark.text,
  },
  section: {
    gap: Spacing.md,
  },
  sectionTitle: {
    color: Colors.dark.text,
  },
  durationControl: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xl,
  },
  durationButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  durationDisplay: {
    alignItems: "center",
    minWidth: 100,
  },
  durationValue: {
    color: Colors.dark.primary,
    fontSize: 48,
  },
  durationUnit: {
    color: Colors.dark.textSecondary,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.dark.divider,
  },
  textInputWeb: {
    flex: 1,
    backgroundColor: "transparent",
    border: "none",
    outline: "none",
    color: Colors.dark.text,
    fontSize: Typography.body.fontSize,
    fontFamily: "inherit",
  } as any,
  buttonContainer: {
    marginTop: Spacing.lg,
  },
});
