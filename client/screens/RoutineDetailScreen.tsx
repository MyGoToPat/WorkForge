import React from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute, useNavigation } from "@react-navigation/native";
import { Feather } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { apiRequest, getApiUrl } from "@/lib/query-client";
import { Spacing, BorderRadius, Typography } from "@/constants/theme";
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

export default function RoutineDetailScreen() {
  const insets = useSafeAreaInsets();
  const route = useRoute();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { theme } = useTheme();
  const { routineId } = route.params as { routineId: string };

  const { data, isLoading, error } = useQuery<RoutineDetails>({
    queryKey: ['/api/user-routines/detail', routineId],
    enabled: !!routineId,
  });

  const { data: activeRoutine } = useQuery<Routine | null>({
    queryKey: ['/api/user-routines/active', user?.id],
    enabled: !!user?.id,
  });

  const activateMutation = useMutation({
    mutationFn: async () => {
      const url = new URL(`/api/user-routines/activate/${user?.id}/${routineId}`, getApiUrl());
      const response = await fetch(url.toString(), { method: 'POST' });
      if (!response.ok) throw new Error('Failed to activate');
      return response.json();
    },
    onSuccess: () => {
      // Invalidate all user-routines related queries
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines/active', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines/active'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines/detail'] });
      if (Platform.OS === "web") {
        window.alert("Program Activated! Your Dashboard will now show today's workout.");
        navigation.goBack();
      } else {
        Alert.alert(
          "Program Activated",
          "This is now your active program. Your Dashboard will show today's workout.",
          [{ text: "OK", onPress: () => navigation.goBack() }]
        );
      }
    },
    onError: (error) => {
      if (Platform.OS === "web") {
        window.alert("Failed to activate program. Please try again.");
      } else {
        Alert.alert("Error", "Failed to activate program. Please try again.");
      }
      console.error("Activate error:", error);
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: async () => {
      const url = new URL(`/api/user-routines/deactivate/${user?.id}`, getApiUrl());
      const response = await fetch(url.toString(), { method: 'POST' });
      if (!response.ok) throw new Error('Failed to deactivate');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines/active', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines/active'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines/detail'] });
      if (Platform.OS === "web") {
        window.alert("Program Deactivated. No active program selected.");
      } else {
        Alert.alert("Program Deactivated", "No active program selected.");
      }
    },
    onError: (error) => {
      if (Platform.OS === "web") {
        window.alert("Failed to deactivate program. Please try again.");
      } else {
        Alert.alert("Error", "Failed to deactivate program. Please try again.");
      }
      console.error("Deactivate error:", error);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const url = new URL(`/api/user-routines/${user?.id}/${routineId}`, getApiUrl());
      const response = await fetch(url.toString(), { method: 'DELETE' });
      if (!response.ok) throw new Error('Failed to delete');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines/active', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines/active'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines/history', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines/history'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines/detail', routineId] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines'] });
      if (Platform.OS === "web") {
        window.alert("Program deleted successfully.");
        navigation.goBack();
      } else {
        Alert.alert("Deleted", "Program has been removed.", [
          { text: "OK", onPress: () => navigation.goBack() }
        ]);
      }
    },
    onError: (error) => {
      if (Platform.OS === "web") {
        window.alert("Failed to delete program. Please try again.");
      } else {
        Alert.alert("Error", "Failed to delete program. Please try again.");
      }
      console.error("Delete error:", error);
    },
  });

  const isActive = activeRoutine?.id === routineId;

  const handleDelete = () => {
    if (Platform.OS === "web") {
      const confirmed = window.confirm("Are you sure you want to delete this program? This action cannot be undone.");
      if (confirmed) {
        deleteMutation.mutate();
      }
    } else {
      Alert.alert(
        "Delete Program",
        "Are you sure you want to delete this program? This action cannot be undone.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Delete", style: "destructive", onPress: () => deleteMutation.mutate() },
        ]
      );
    }
  };

  const handleActivate = () => {
    if (isActive) {
      // Deactivate - use web-compatible confirm on web
      if (Platform.OS === "web") {
        const confirmed = window.confirm("Do you want to remove this as your active program?");
        if (confirmed) {
          deactivateMutation.mutate();
        }
      } else {
        Alert.alert(
          "Deactivate Program",
          "Do you want to remove this as your active program?",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Deactivate", style: "destructive", onPress: () => deactivateMutation.mutate() },
          ]
        );
      }
    } else {
      // Activate - use web-compatible confirm on web
      if (Platform.OS === "web") {
        const confirmed = window.confirm("This will set this routine as your active program. Today's Workout on your Dashboard will show exercises from this program. Continue?");
        if (confirmed) {
          activateMutation.mutate();
        }
      } else {
        Alert.alert(
          "Make This My Program",
          "This will set this routine as your active program. Today's Workout on your Dashboard will show exercises from this program.",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Activate", onPress: () => activateMutation.mutate() },
          ]
        );
      }
    }
  };

  const formatReps = (min: number | null, max: number | null) => {
    if (min === null && max === null) return "—";
    if (min === max || max === null) return `${min}`;
    if (min === null) return `${max}`;
    return `${min}-${max}`;
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return null;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins === 0) return `${secs}s`;
    if (secs === 0) return `${mins}m`;
    return `${mins}m ${secs}s`;
  };

  if (isLoading) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <ThemedText style={[styles.loadingText, { color: theme.textSecondary }]}>
            Loading program...
          </ThemedText>
        </View>
      </ThemedView>
    );
  }

  if (error || !data) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Feather name="alert-circle" size={48} color={theme.danger} />
          <ThemedText style={[styles.errorText, { color: theme.danger }]}>
            Failed to load program
          </ThemedText>
          <Button onPress={() => navigation.goBack()}>Go Back</Button>
        </View>
      </ThemedView>
    );
  }

  const { routine, days } = data;

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: Spacing.lg, paddingBottom: insets.bottom + Spacing.xl + 80 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.duration(300)}>
          <Card style={styles.headerCard}>
            <View style={styles.headerRow}>
              <View style={styles.headerInfo}>
                <ThemedText type="h3" style={styles.routineName}>
                  {routine.name}
                </ThemedText>
                {routine.description ? (
                  <ThemedText style={[styles.description, { color: theme.textSecondary }]}>
                    {routine.description}
                  </ThemedText>
                ) : null}
              </View>
              {isActive ? (
                <View style={[styles.activeBadge, { backgroundColor: theme.success + "20" }]}>
                  <Feather name="check-circle" size={16} color={theme.success} />
                  <ThemedText style={[styles.activeBadgeText, { color: theme.success }]}>
                    Active
                  </ThemedText>
                </View>
              ) : null}
            </View>
            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <Feather name="calendar" size={16} color={theme.textSecondary} />
                <ThemedText style={[styles.statText, { color: theme.textSecondary }]}>
                  {days.length} days
                </ThemedText>
              </View>
              <View style={styles.stat}>
                <Feather name="activity" size={16} color={theme.textSecondary} />
                <ThemedText style={[styles.statText, { color: theme.textSecondary }]}>
                  {days.reduce((sum, d) => sum + d.exercises.length, 0)} exercises
                </ThemedText>
              </View>
            </View>
          </Card>
        </Animated.View>

        {days.map((day, dayIndex) => (
          <Animated.View
            key={day.id}
            entering={FadeInDown.delay(100 * (dayIndex + 1)).duration(300)}
          >
            <Card style={styles.dayCard}>
              <View style={[styles.dayHeader, { borderBottomColor: theme.divider }]}>
                <ThemedText type="h4" style={styles.dayName}>
                  {day.dayName}
                </ThemedText>
                {day.scheduledDay ? (
                  <View style={[styles.scheduleBadge, { backgroundColor: theme.primary + "20" }]}>
                    <ThemedText style={[styles.scheduleText, { color: theme.primary }]}>
                      {day.scheduledDay.charAt(0).toUpperCase() + day.scheduledDay.slice(1)}
                    </ThemedText>
                  </View>
                ) : null}
              </View>

              {day.exercises.map((ex, exIndex) => {
                const isCardio = ex.targetDurationSeconds;
                
                return (
                  <View key={ex.id} style={styles.exerciseRow}>
                    <View style={[styles.exerciseOrderBadge, { backgroundColor: theme.backgroundSecondary }]}>
                      <ThemedText style={[styles.exerciseOrderText, { color: theme.textSecondary }]}>
                        {exIndex + 1}
                      </ThemedText>
                    </View>
                    <View style={styles.exerciseInfo}>
                      <ThemedText style={styles.exerciseName}>
                        {ex.exercise?.name || "Unknown Exercise"}
                      </ThemedText>
                      <View style={styles.exerciseDetails}>
                        {isCardio ? (
                          <>
                            {ex.targetDurationSeconds ? (
                              <ThemedText style={[styles.detailText, { color: theme.textSecondary }]}>
                                {formatDuration(ex.targetDurationSeconds)}
                              </ThemedText>
                            ) : null}
                            {ex.intensity ? (
                              <ThemedText style={[styles.detailText, { color: theme.textSecondary }]}>
                                {ex.intensity}
                              </ThemedText>
                            ) : null}
                          </>
                        ) : (
                          <>
                            <ThemedText style={[styles.detailText, { color: theme.textSecondary }]}>
                              {ex.sets} sets
                            </ThemedText>
                            <ThemedText style={[styles.detailDivider, { color: theme.textSecondary }]}>
                              ·
                            </ThemedText>
                            <ThemedText style={[styles.detailText, { color: theme.textSecondary }]}>
                              {formatReps(ex.repsMin, ex.repsMax)} reps
                            </ThemedText>
                            {ex.rpeTarget ? (
                              <>
                                <ThemedText style={[styles.detailDivider, { color: theme.textSecondary }]}>
                                  ·
                                </ThemedText>
                                <ThemedText style={[styles.detailText, { color: theme.textSecondary }]}>
                                  RPE {ex.rpeTarget}
                                </ThemedText>
                              </>
                            ) : null}
                          </>
                        )}
                      </View>
                      {ex.supersetGroupId ? (
                        <View style={styles.supersetBadge}>
                          <Feather name="link" size={10} color={theme.patAccent} />
                          <ThemedText style={[styles.supersetText, { color: theme.patAccent }]}>
                            Superset
                          </ThemedText>
                        </View>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </Card>
          </Animated.View>
        ))}
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.md, backgroundColor: theme.backgroundRoot, borderTopColor: theme.divider }]}>
        <View style={styles.bottomBarButtons}>
          <Button
            onPress={handleDelete}
            disabled={deleteMutation.isPending}
            variant="ghost"
            style={styles.deleteButton}
          >
            <Feather name="trash-2" size={20} color={theme.error} />
          </Button>
          <Button
            onPress={handleActivate}
            disabled={activateMutation.isPending || deactivateMutation.isPending || deleteMutation.isPending}
            style={[
              styles.activateButton,
              isActive ? { backgroundColor: theme.backgroundSecondary } : null,
            ]}
          >
            {isActive ? "Deactivate Program" : "Make This My Program"}
          </Button>
        </View>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: Spacing.md,
  },
  loadingText: {
    marginTop: Spacing.sm,
  },
  errorText: {
    marginTop: Spacing.sm,
  },
  headerCard: {
    padding: Spacing.lg,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: Spacing.md,
  },
  headerInfo: {
    flex: 1,
  },
  routineName: {
    marginBottom: Spacing.xs,
  },
  description: {
    ...Typography.small,
  },
  activeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  activeBadgeText: {
    ...Typography.small,
    fontWeight: "600",
  },
  statsRow: {
    flexDirection: "row",
    gap: Spacing.lg,
    marginTop: Spacing.md,
  },
  stat: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  statText: {
    ...Typography.small,
  },
  dayCard: {
    padding: Spacing.md,
  },
  dayHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
  },
  dayName: {},
  scheduleBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  scheduleText: {
    ...Typography.small,
    fontWeight: "500",
  },
  exerciseRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  exerciseOrderBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  exerciseOrderText: {
    ...Typography.small,
    fontWeight: "600",
  },
  exerciseInfo: {
    flex: 1,
  },
  exerciseName: {
    ...Typography.body,
    fontWeight: "500",
    marginBottom: 2,
  },
  exerciseDetails: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
  },
  detailText: {
    ...Typography.small,
  },
  detailDivider: {
    ...Typography.small,
    marginHorizontal: Spacing.xs,
  },
  supersetBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: Spacing.xs,
  },
  supersetText: {
    ...Typography.small,
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
  },
  bottomBarButtons: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  deleteButton: {
    width: 48,
    height: 48,
    paddingHorizontal: 0,
  },
  activateButton: {
    flex: 1,
  },
});
