import React from "react";
import { View, StyleSheet, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { Feather } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useQuery } from "@tanstack/react-query";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { Spacing, BorderRadius, Colors } from "@/constants/theme";
import type { Exercise } from "@shared/schema";

const DEFAULT_EXERCISE: Exercise = {
  id: "1",
  name: "Bench Press",
  muscleTarget: "Chest",
  movementPattern: "Horizontal Push",
  equipment: "Barbell",
  videoUrl: null,
  isUnilateral: false,
  createdAt: new Date(),
};

export default function ExerciseDetailScreen() {
  const insets = useSafeAreaInsets();
  const route = useRoute();
  const { exerciseId } = route.params as { exerciseId: string };

  const { data: exercise } = useQuery<Exercise>({
    queryKey: ["/api/exercises", exerciseId],
  });

  const displayExercise = exercise ?? DEFAULT_EXERCISE;

  const getMuscleIcon = (muscle: string) => {
    switch (muscle) {
      case "Chest":
        return "target";
      case "Back":
        return "layers";
      case "Shoulders":
        return "arrow-up-circle";
      case "Arms":
        return "zap";
      case "Legs":
        return "trending-up";
      case "Core":
        return "disc";
      default:
        return "circle";
    }
  };

  const mockPRHistory = [
    { date: "Nov 28", weight: "100kg", reps: 5 },
    { date: "Nov 21", weight: "97.5kg", reps: 5 },
    { date: "Nov 14", weight: "95kg", reps: 6 },
  ];

  const coachingTips = [
    "Keep your shoulder blades retracted and depressed",
    "Maintain a slight arch in your lower back",
    "Control the descent - 2-3 seconds",
    "Drive through your feet to maintain tension",
    "Breathe in on the descent, exhale on the push",
  ];

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + Spacing.xl },
        ]}
      >
        <Animated.View entering={FadeInDown.delay(100)}>
          <View style={styles.heroSection}>
            <View style={styles.heroIcon}>
              <Feather
                name={getMuscleIcon(displayExercise.muscleTarget) as any}
                size={48}
                color={Colors.dark.primary}
              />
            </View>
            <ThemedText type="h1" style={styles.exerciseName}>
              {displayExercise.name}
            </ThemedText>
            <View style={styles.tagsRow}>
              <View style={styles.tag}>
                <Feather
                  name="target"
                  size={14}
                  color={Colors.dark.textSecondary}
                />
                <ThemedText type="small" style={styles.tagText}>
                  {displayExercise.muscleTarget}
                </ThemedText>
              </View>
              <View style={styles.tag}>
                <Feather
                  name="tool"
                  size={14}
                  color={Colors.dark.textSecondary}
                />
                <ThemedText type="small" style={styles.tagText}>
                  {displayExercise.equipment}
                </ThemedText>
              </View>
              <View style={styles.tag}>
                <Feather
                  name="repeat"
                  size={14}
                  color={Colors.dark.textSecondary}
                />
                <ThemedText type="small" style={styles.tagText}>
                  {displayExercise.movementPattern}
                </ThemedText>
              </View>
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200)}>
          <Card style={styles.card} elevation={1}>
            <View style={styles.cardHeader}>
              <Feather name="award" size={20} color={Colors.dark.warning} />
              <ThemedText type="h4">Personal Records</ThemedText>
            </View>
            <View style={styles.prList}>
              {mockPRHistory.map((pr, index) => (
                <View
                  key={index}
                  style={[
                    styles.prRow,
                    index === 0 && styles.prRowFirst,
                  ]}
                >
                  <ThemedText type="small" style={styles.prDate}>
                    {pr.date}
                  </ThemedText>
                  <View style={styles.prStats}>
                    <ThemedText type="h4">{pr.weight}</ThemedText>
                    <ThemedText type="small" style={styles.prReps}>
                      x {pr.reps}
                    </ThemedText>
                  </View>
                </View>
              ))}
            </View>
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(300)}>
          <Card style={styles.card} elevation={1}>
            <View style={styles.cardHeader}>
              <Feather name="cpu" size={20} color={Colors.dark.patAccent} />
              <ThemedText type="h4">Pat's Coaching Tips</ThemedText>
            </View>
            <View style={styles.tipsList}>
              {coachingTips.map((tip, index) => (
                <View key={index} style={styles.tipRow}>
                  <View style={styles.tipBullet}>
                    <Feather
                      name="check"
                      size={12}
                      color={Colors.dark.success}
                    />
                  </View>
                  <ThemedText type="body" style={styles.tipText}>
                    {tip}
                  </ThemedText>
                </View>
              ))}
            </View>
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(400)}>
          <Card style={styles.card} elevation={1}>
            <View style={styles.cardHeader}>
              <Feather name="info" size={20} color={Colors.dark.info} />
              <ThemedText type="h4">Exercise Details</ThemedText>
            </View>
            <View style={styles.detailsGrid}>
              <View style={styles.detailItem}>
                <ThemedText type="small" style={styles.detailLabel}>
                  Primary Muscle
                </ThemedText>
                <ThemedText type="body">{displayExercise.muscleTarget}</ThemedText>
              </View>
              <View style={styles.detailItem}>
                <ThemedText type="small" style={styles.detailLabel}>
                  Movement Type
                </ThemedText>
                <ThemedText type="body">{displayExercise.movementPattern}</ThemedText>
              </View>
              <View style={styles.detailItem}>
                <ThemedText type="small" style={styles.detailLabel}>
                  Equipment
                </ThemedText>
                <ThemedText type="body">{displayExercise.equipment}</ThemedText>
              </View>
              <View style={styles.detailItem}>
                <ThemedText type="small" style={styles.detailLabel}>
                  Bilateral/Unilateral
                </ThemedText>
                <ThemedText type="body">
                  {displayExercise.isUnilateral ? "Unilateral" : "Bilateral"}
                </ThemedText>
              </View>
            </View>
          </Card>
        </Animated.View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.backgroundRoot,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  heroSection: {
    alignItems: "center",
    marginBottom: Spacing.xl,
  },
  heroIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Colors.dark.backgroundDefault,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.lg,
  },
  exerciseName: {
    textAlign: "center",
    marginBottom: Spacing.md,
  },
  tagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: Spacing.sm,
  },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: Colors.dark.backgroundDefault,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  tagText: {
    color: Colors.dark.textSecondary,
  },
  card: {
    marginBottom: Spacing.lg,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  prList: {
    gap: Spacing.sm,
  },
  prRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.divider,
  },
  prRowFirst: {
    borderTopWidth: 0,
    paddingTop: 0,
  },
  prDate: {
    color: Colors.dark.textSecondary,
  },
  prStats: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: Spacing.xs,
  },
  prReps: {
    color: Colors.dark.textSecondary,
  },
  tipsList: {
    gap: Spacing.md,
  },
  tipRow: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  tipBullet: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  tipText: {
    flex: 1,
    color: Colors.dark.text,
  },
  detailsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  detailItem: {
    width: "50%",
    marginBottom: Spacing.lg,
  },
  detailLabel: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.xs,
  },
});
