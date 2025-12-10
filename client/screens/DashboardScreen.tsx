import React, { useCallback, useMemo } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Pressable,
  Image,
} from "react-native";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useQuery } from "@tanstack/react-query";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { HeaderTitle } from "@/components/HeaderTitle";
import { useAuth } from "@/hooks/useAuth";
import { useScreenOptions } from "@/hooks/useScreenOptions";
import { Spacing, BorderRadius, Colors, Typography, Shadows } from "@/constants/theme";
import type { RootStackParamList } from "@/navigation/RootStackNavigator";
import { getApiUrl } from "@/lib/query-client";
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

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const { user } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [refreshing, setRefreshing] = React.useState(false);
  const { data: readinessData, refetch: refetchReadiness } = useQuery({
    queryKey: ["/api/readiness", user?.id],
    enabled: !!user?.id,
  });

  const { data: gamificationData, refetch: refetchGamification } = useQuery({
    queryKey: ["/api/gamification", user?.id],
    enabled: !!user?.id,
  });

  const { data: periodizationData } = useQuery({
    queryKey: ["/api/periodization/current"],
    enabled: !!user?.id,
  });

  const { data: sessionsData, refetch: refetchSessions } = useQuery({
    queryKey: ["/api/sessions", user?.id],
    enabled: !!user?.id,
  });

  const { data: muscleVolumeData, refetch: refetchMuscleVolume } = useQuery({
    queryKey: [`/api/muscle-volume/${user?.id}`],
    enabled: !!user?.id,
  });

  const { data: cardioStatsData, refetch: refetchCardioStats } = useQuery({
    queryKey: [`/api/cardio-stats/${user?.id}`],
    enabled: !!user?.id,
  });

  const { data: activeRoutine, refetch: refetchActiveRoutine } = useQuery<Routine | null>({
    queryKey: ['/api/user-routines/active', user?.id],
    enabled: !!user?.id,
  });

  const { data: activeRoutineDetails, refetch: refetchActiveRoutineDetails } = useQuery<RoutineDetails>({
    queryKey: ['/api/user-routines/detail', activeRoutine?.id],
    enabled: !!activeRoutine?.id,
  });

  const todaysWorkout = useMemo(() => {
    if (!activeRoutineDetails?.days?.length) return null;
    
    const today = new Date();
    const dayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const todayName = dayNames[today.getDay()];
    
    const scheduledDay = activeRoutineDetails.days.find(d => d.scheduledDay === todayName);
    if (scheduledDay) return scheduledDay;
    
    return activeRoutineDetails.days[0];
  }, [activeRoutineDetails]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refetchReadiness(), refetchGamification(), refetchSessions(), refetchMuscleVolume(), refetchCardioStats(), refetchActiveRoutine(), refetchActiveRoutineDetails()]);
    setRefreshing(false);
  }, [refetchReadiness, refetchGamification, refetchSessions, refetchMuscleVolume, refetchCardioStats, refetchActiveRoutine, refetchActiveRoutineDetails]);

  const todayReadiness = readinessData as any;
  const hasReadinessToday = !!todayReadiness?.createdAt && 
    new Date(todayReadiness.createdAt).toDateString() === new Date().toDateString();
  
  const readinessScore = todayReadiness?.score ?? 75;
  const colorState = todayReadiness?.colorState ?? "yellow";
  const hrvValue = todayReadiness?.hrvMs ?? 52;
  const rhrValue = todayReadiness?.rhrBpm ?? 58;
  const sleepValue = todayReadiness?.sleepHours ?? 7;

  const stats = gamificationData as any ?? {
    totalVolumeKg: 0,
    sessionsCompleted: 0,
    streakDays: 0,
    xpPoints: 0,
  };

  const recentSessions = (sessionsData as any[])?.slice(0, 5) ?? [];
  const currentBlock = periodizationData as any;
  const muscleVolume = muscleVolumeData as any ?? {};
  const cardioStats = cardioStatsData as any ?? {
    totalSessions: 0,
    totalDurationMinutes: 0,
    totalCalories: 0,
    weekSessions: 0,
    weekDurationMinutes: 0,
    weekCalories: 0,
  };

  const handleLogCardio = () => {
    navigation.navigate("CardioLog");
  };

  const getReadinessColor = () => {
    switch (colorState) {
      case "green":
        return Colors.dark.success;
      case "yellow":
        return Colors.dark.warning;
      case "red":
        return Colors.dark.danger;
      default:
        return Colors.dark.success;
    }
  };

  const getReadinessText = () => {
    if (readinessScore >= 70) return "Ready to Train";
    if (readinessScore >= 40) return "Light Session Recommended";
    return "Recovery Day";
  };

  const handleStartWorkout = () => {
    navigation.navigate("ActiveWorkout");
  };

  const handleReadinessPress = () => {
    navigation.navigate("ReadinessInput");
  };

  const getBlockIcon = (phase: string): keyof typeof Feather.glyphMap => {
    switch (phase) {
      case "hypertrophy":
        return "maximize";
      case "strength":
        return "shield";
      case "power":
        return "zap";
      case "deload":
        return "feather";
      default:
        return "activity";
    }
  };

  const getBlockColor = (phase: string): string => {
    switch (phase) {
      case "hypertrophy":
        return Colors.dark.primary;
      case "strength":
        return "#8B5CF6";
      case "power":
        return Colors.dark.patAccent;
      case "deload":
        return Colors.dark.success;
      default:
        return Colors.dark.primary;
    }
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + Spacing.xl,
            paddingBottom: tabBarHeight + Spacing.fabSize + Spacing["2xl"],
          },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.dark.primary}
          />
        }
        scrollIndicatorInsets={{ bottom: insets.bottom }}
      >
        <View style={styles.header}>
          <HeaderTitle />
          <Pressable style={styles.notificationButton}>
            <Feather name="bell" size={24} color={Colors.dark.text} />
          </Pressable>
        </View>

        <Animated.View entering={FadeInDown.delay(100)}>
          <Pressable onPress={handleReadinessPress}>
            <View
              style={[
                styles.readinessCard,
                { borderColor: getReadinessColor() },
              ]}
            >
              <View style={styles.readinessHeader}>
                <View style={{ flex: 1 }}>
                  <View style={styles.readinessTitleRow}>
                    <ThemedText type="small" style={styles.readinessLabel}>
                      Today's Readiness
                    </ThemedText>
                    {!hasReadinessToday && (
                      <View style={styles.tapToLogBadge}>
                        <Feather name="edit-2" size={10} color={Colors.dark.primary} />
                        <ThemedText type="small" style={styles.tapToLogText}>
                          Tap to log
                        </ThemedText>
                      </View>
                    )}
                  </View>
                  <ThemedText type="h4" style={{ color: getReadinessColor() }}>
                    {getReadinessText()}
                  </ThemedText>
                </View>
                <View style={styles.scoreContainer}>
                  <ThemedText
                    type="h1"
                    style={[styles.scoreText, { color: getReadinessColor() }]}
                  >
                    {readinessScore}
                  </ThemedText>
                  <ThemedText type="small" style={styles.scoreUnit}>
                    /100
                  </ThemedText>
                </View>
              </View>
              <View style={styles.metricsRow}>
                <MetricBadge icon="heart" label="HRV" value={`${hrvValue}ms`} />
                <MetricBadge icon="activity" label="RHR" value={`${rhrValue}bpm`} />
                <MetricBadge icon="moon" label="Sleep" value={`${sleepValue}h`} />
              </View>
            </View>
          </Pressable>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200)}>
          <Pressable 
            onPress={todaysWorkout ? handleStartWorkout : undefined}
            style={({ pressed }) => [
              { opacity: pressed && todaysWorkout ? 0.8 : 1 }
            ]}
          >
            <Card style={todaysWorkout ? [styles.todayCard, styles.todayCardClickable] : styles.todayCard} elevation={1}>
              <View style={styles.todayHeader}>
                <View style={styles.patBadge}>
                  <Feather name={todaysWorkout ? "play-circle" : "cpu"} size={16} color={Colors.dark.patAccent} />
                </View>
                <ThemedText type="h4">Today's Workout</ThemedText>
              </View>
              {todaysWorkout ? (
                <>
                  <View style={styles.blockBadge}>
                    <Feather name="calendar" size={12} color={Colors.dark.primary} />
                    <ThemedText type="small" style={[styles.blockBadgeText, { color: Colors.dark.primary }]}>
                      {activeRoutineDetails?.routine?.name}
                    </ThemedText>
                  </View>
                  <ThemedText type="body" style={styles.todayDescription}>
                    {todaysWorkout.dayName}
                  </ThemedText>
                  <View style={styles.todayExercisesList}>
                    {todaysWorkout.exercises.slice(0, 4).map((ex, idx) => (
                      <View key={ex.id} style={styles.todayExerciseItem}>
                        <View style={styles.todayExerciseIndex}>
                          <ThemedText type="small" style={styles.todayExerciseIndexText}>{idx + 1}</ThemedText>
                        </View>
                        <ThemedText type="small" style={styles.todayExerciseName} numberOfLines={1}>
                          {ex.exercise?.name || "Exercise"}
                        </ThemedText>
                        <ThemedText type="small" style={styles.todayExerciseSets}>
                          {ex.sets}x{ex.repsMin === ex.repsMax ? ex.repsMin : `${ex.repsMin}-${ex.repsMax}`}
                        </ThemedText>
                      </View>
                    ))}
                    {todaysWorkout.exercises.length > 4 ? (
                      <ThemedText type="small" style={styles.moreExercisesText}>
                        +{todaysWorkout.exercises.length - 4} more exercises
                      </ThemedText>
                    ) : null}
                  </View>
                  <View style={styles.todayDetails}>
                    <View style={styles.todayDetail}>
                      <Feather name="layers" size={16} color={Colors.dark.textSecondary} />
                      <ThemedText type="small" style={styles.todayDetailText}>
                        {todaysWorkout.exercises.length} exercises
                      </ThemedText>
                    </View>
                    <View style={styles.tapToStartBadge}>
                      <Feather name="play" size={12} color={Colors.dark.success} />
                      <ThemedText type="small" style={styles.tapToStartText}>
                        Tap to start
                      </ThemedText>
                    </View>
                  </View>
                </>
              ) : (
                <>
                  {currentBlock && (
                    <View style={styles.blockBadge}>
                      <Feather 
                        name={getBlockIcon(currentBlock.phase)} 
                        size={12} 
                        color={getBlockColor(currentBlock.phase)} 
                      />
                      <ThemedText type="small" style={[styles.blockBadgeText, { color: getBlockColor(currentBlock.phase) }]}>
                        {currentBlock.name}
                      </ThemedText>
                      <ThemedText type="small" style={styles.blockReps}>
                        {currentBlock.repRanges} reps
                      </ThemedText>
                    </View>
                  )}
                  <ThemedText type="body" style={styles.todayDescription}>
                    {activeRoutine ? "Rest Day" : "No active program selected"}
                  </ThemedText>
                  <View style={styles.noRoutineHint}>
                    <Feather name="info" size={14} color={Colors.dark.textSecondary} />
                    <ThemedText type="small" style={styles.noRoutineHintText}>
                      {activeRoutine ? "Check your Programs tab for your schedule" : "Go to Programs to select a workout routine"}
                    </ThemedText>
                  </View>
                </>
              )}
            </Card>
          </Pressable>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(350)}>
          <ThemedText type="h4" style={styles.sectionTitle}>
            This Week
          </ThemedText>
          <View style={styles.statsRow}>
            <StatCard
              icon="trending-up"
              label="Volume"
              value={`${Math.round(stats.totalVolumeKg || 0).toLocaleString()}kg`}
            />
            <StatCard
              icon="calendar"
              label="Sessions"
              value={String(stats.sessionsCompleted || 0)}
            />
            <StatCard
              icon="zap"
              label="Streak"
              value={`${stats.streakDays || 0}d`}
            />
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(375)}>
          <View style={styles.sectionHeader}>
            <ThemedText type="h4" style={styles.sectionTitle}>
              Cardio
            </ThemedText>
            <Pressable onPress={handleLogCardio}>
              <View style={styles.logCardioButton}>
                <Feather name="plus" size={14} color={Colors.dark.primary} />
                <ThemedText type="small" style={styles.logCardioText}>
                  Log Session
                </ThemedText>
              </View>
            </Pressable>
          </View>
          <Card style={styles.cardioCard} elevation={1}>
            <View style={styles.cardioStatsRow}>
              <View style={styles.cardioStat}>
                <Feather name="activity" size={20} color={Colors.dark.primary} />
                <ThemedText type="h3" style={styles.cardioStatValue}>
                  {cardioStats.weekSessions}
                </ThemedText>
                <ThemedText type="small" style={styles.cardioStatLabel}>
                  This Week
                </ThemedText>
              </View>
              <View style={styles.cardioStatDivider} />
              <View style={styles.cardioStat}>
                <Feather name="clock" size={20} color={Colors.dark.warning} />
                <ThemedText type="h3" style={styles.cardioStatValue}>
                  {cardioStats.weekDurationMinutes}m
                </ThemedText>
                <ThemedText type="small" style={styles.cardioStatLabel}>
                  Duration
                </ThemedText>
              </View>
              <View style={styles.cardioStatDivider} />
              <View style={styles.cardioStat}>
                <Feather name="zap" size={20} color={Colors.dark.danger} />
                <ThemedText type="h3" style={styles.cardioStatValue}>
                  {cardioStats.weekCalories}
                </ThemedText>
                <ThemedText type="small" style={styles.cardioStatLabel}>
                  Calories
                </ThemedText>
              </View>
            </View>
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(450)}>
          <ThemedText type="h4" style={styles.sectionTitle}>
            Weekly Volume
          </ThemedText>
          <Card style={styles.volumeCard} elevation={1}>
            <MuscleVolumeChart data={muscleVolume} />
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(525)}>
          <View style={styles.sectionHeader}>
            <ThemedText type="h4" style={styles.sectionTitle}>
              Recent Sessions
            </ThemedText>
            <Pressable>
              <ThemedText type="small" style={styles.seeAllText}>
                See All
              </ThemedText>
            </Pressable>
          </View>
          {recentSessions.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.sessionsScroll}
            >
              {recentSessions.map((session: any, index: number) => (
                <SessionCard key={session.id || index} session={session} />
              ))}
            </ScrollView>
          ) : (
            <Card style={styles.emptyCard} elevation={1}>
              <View style={styles.emptyContent}>
                <Feather name="calendar" size={32} color={Colors.dark.textSecondary} />
                <ThemedText type="body" style={styles.emptyText}>
                  No recent workouts
                </ThemedText>
                <ThemedText type="small" style={styles.emptySubtext}>
                  Start your first session to track progress
                </ThemedText>
              </View>
            </Card>
          )}
        </Animated.View>
      </ScrollView>
    </ThemedView>
  );
}

function MetricBadge({
  icon,
  label,
  value,
}: {
  icon: string;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.metricBadge}>
      <Feather name={icon as any} size={14} color={Colors.dark.textSecondary} />
      <ThemedText type="small" style={styles.metricLabel}>
        {label}
      </ThemedText>
      <ThemedText type="small" style={styles.metricValue}>
        {value}
      </ThemedText>
    </View>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: string;
  label: string;
  value: string;
}) {
  return (
    <Card style={styles.statCard} elevation={1}>
      <View style={styles.statIcon}>
        <Feather name={icon as any} size={18} color={Colors.dark.primary} />
      </View>
      <ThemedText type="h3" style={styles.statValue}>
        {value}
      </ThemedText>
      <ThemedText type="small" style={styles.statLabel}>
        {label}
      </ThemedText>
    </Card>
  );
}

function SessionCard({ session }: { session: any }) {
  const date = new Date(session.createdAt);
  const dateStr = date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <Card style={styles.sessionCard} elevation={1}>
      <ThemedText type="small" style={styles.sessionDate}>
        {dateStr}
      </ThemedText>
      <ThemedText type="h4" numberOfLines={1}>
        {session.notes || "Workout Session"}
      </ThemedText>
      <View style={styles.sessionStats}>
        <View style={styles.sessionStat}>
          <Feather name="layers" size={12} color={Colors.dark.textSecondary} />
          <ThemedText type="small" style={styles.sessionStatText}>
            {session.totalVolumeKg ? `${session.totalVolumeKg}kg` : "—"}
          </ThemedText>
        </View>
      </View>
    </Card>
  );
}

const MUSCLE_GROUPS = [
  { key: "chest", label: "Chest", icon: "maximize", targetSets: 10 },
  { key: "back", label: "Back", icon: "grid", targetSets: 12 },
  { key: "shoulders", label: "Shoulders", icon: "circle", targetSets: 8 },
  { key: "biceps", label: "Biceps", icon: "chevrons-up", targetSets: 6 },
  { key: "triceps", label: "Triceps", icon: "chevrons-down", targetSets: 6 },
  { key: "legs", label: "Legs", icon: "trending-up", targetSets: 14 },
  { key: "core", label: "Core", icon: "target", targetSets: 6 },
];

function MuscleVolumeChart({ data }: { data: any }) {
  const getBarWidth = (sets: number, target: number) => {
    const percentage = Math.min((sets / target) * 100, 100);
    return `${percentage}%`;
  };

  const getBarColor = (sets: number, target: number) => {
    const ratio = sets / target;
    if (ratio >= 1) return Colors.dark.success;
    if (ratio >= 0.6) return Colors.dark.warning;
    return Colors.dark.textSecondary;
  };

  return (
    <View style={styles.muscleVolumeContainer}>
      {MUSCLE_GROUPS.map((muscle) => {
        const sets = data[muscle.key] ?? 0;
        return (
          <View key={muscle.key} style={styles.muscleRow}>
            <View style={styles.muscleLabelContainer}>
              <Feather 
                name={muscle.icon as any} 
                size={12} 
                color={Colors.dark.textSecondary} 
              />
              <ThemedText type="small" style={styles.muscleLabel}>
                {muscle.label}
              </ThemedText>
            </View>
            <View style={styles.muscleBarContainer}>
              <View 
                style={[
                  styles.muscleBar, 
                  { 
                    width: getBarWidth(sets, muscle.targetSets) as any,
                    backgroundColor: getBarColor(sets, muscle.targetSets),
                  }
                ]} 
              />
              <View style={styles.muscleBarTarget} />
            </View>
            <ThemedText type="small" style={styles.muscleSetCount}>
              {sets}/{muscle.targetSets}
            </ThemedText>
          </View>
        );
      })}
      <View style={styles.volumeLegend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: Colors.dark.success }]} />
          <ThemedText type="small" style={styles.legendText}>Target met</ThemedText>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: Colors.dark.warning }]} />
          <ThemedText type="small" style={styles.legendText}>In progress</ThemedText>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: Colors.dark.textSecondary }]} />
          <ThemedText type="small" style={styles.legendText}>Low</ThemedText>
        </View>
      </View>
    </View>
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
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.xl,
  },
  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.dark.backgroundDefault,
    alignItems: "center",
    justifyContent: "center",
  },
  readinessCard: {
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    borderWidth: 1,
  },
  readinessHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: Spacing.lg,
  },
  readinessTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  readinessLabel: {
    color: Colors.dark.textSecondary,
  },
  tapToLogBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.dark.primary + "20",
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  tapToLogText: {
    color: Colors.dark.primary,
    fontSize: 10,
  },
  scoreContainer: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  scoreText: {
    fontFamily: "ui-monospace",
  },
  scoreUnit: {
    color: Colors.dark.textSecondary,
    marginLeft: 2,
  },
  metricsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  metricBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: Colors.dark.backgroundSecondary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
  },
  metricLabel: {
    color: Colors.dark.textSecondary,
  },
  metricValue: {
    color: Colors.dark.text,
    fontWeight: "600",
  },
  todayCard: {
    marginBottom: Spacing.xl,
  },
  todayCardClickable: {
    borderWidth: 1,
    borderColor: Colors.dark.primary + '30',
  },
  todayHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  patBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  blockBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: Colors.dark.backgroundTertiary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    alignSelf: "flex-start",
    marginBottom: Spacing.sm,
  },
  blockBadgeText: {
    fontWeight: "600",
    fontSize: 12,
  },
  blockReps: {
    color: Colors.dark.textSecondary,
    marginLeft: Spacing.xs,
    fontSize: 12,
  },
  todayDescription: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.md,
  },
  todayDetails: {
    flexDirection: "row",
    gap: Spacing.lg,
  },
  todayDetail: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  todayDetailText: {
    color: Colors.dark.textSecondary,
  },
  sectionTitle: {
    marginBottom: Spacing.md,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  seeAllText: {
    color: Colors.dark.primary,
  },
  logCardioButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.dark.primary + "20",
    borderRadius: BorderRadius.sm,
  },
  logCardioText: {
    color: Colors.dark.primary,
    fontWeight: "600",
  },
  cardioCard: {
    marginBottom: Spacing.xl,
  },
  cardioStatsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingVertical: Spacing.md,
  },
  cardioStat: {
    alignItems: "center",
    gap: Spacing.xs,
  },
  cardioStatValue: {
    fontWeight: "700",
    marginTop: Spacing.xs,
  },
  cardioStatLabel: {
    color: Colors.dark.textSecondary,
  },
  cardioStatDivider: {
    width: 1,
    height: 50,
    backgroundColor: Colors.dark.divider,
  },
  statsRow: {
    flexDirection: "row",
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    paddingVertical: Spacing.lg,
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.sm,
  },
  statValue: {
    color: Colors.dark.text,
    marginBottom: Spacing.xs,
  },
  statLabel: {
    color: Colors.dark.textSecondary,
  },
  sessionsScroll: {
    paddingRight: Spacing.lg,
    gap: Spacing.md,
  },
  sessionCard: {
    width: 160,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  sessionDate: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.xs,
  },
  sessionStats: {
    flexDirection: "row",
    marginTop: Spacing.sm,
  },
  sessionStat: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  sessionStatText: {
    color: Colors.dark.textSecondary,
  },
  emptyCard: {
    marginBottom: Spacing.lg,
  },
  emptyContent: {
    alignItems: "center",
    paddingVertical: Spacing.lg,
  },
  emptyText: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.md,
  },
  emptySubtext: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.xs,
  },
  volumeCard: {
    marginBottom: Spacing.xl,
  },
  muscleVolumeContainer: {
    gap: Spacing.md,
  },
  muscleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  muscleLabelContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    width: 80,
  },
  muscleLabel: {
    color: Colors.dark.text,
  },
  muscleBarContainer: {
    flex: 1,
    height: 8,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.full,
    overflow: "hidden",
    position: "relative",
  },
  muscleBar: {
    height: "100%",
    borderRadius: BorderRadius.full,
  },
  muscleBarTarget: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: Colors.dark.divider,
  },
  muscleSetCount: {
    width: 36,
    textAlign: "right",
    color: Colors.dark.textSecondary,
    fontSize: 11,
  },
  volumeLegend: {
    flexDirection: "row",
    justifyContent: "center",
    gap: Spacing.lg,
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.divider,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: Colors.dark.textSecondary,
    fontSize: 11,
  },
  todayExercisesList: {
    marginBottom: Spacing.md,
  },
  todayExerciseItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.xs,
    gap: Spacing.sm,
  },
  todayExerciseIndex: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  todayExerciseIndexText: {
    color: Colors.dark.textSecondary,
    fontSize: 10,
    fontWeight: "600",
  },
  todayExerciseName: {
    flex: 1,
    color: Colors.dark.text,
  },
  todayExerciseSets: {
    color: Colors.dark.textSecondary,
    fontSize: 12,
  },
  moreExercisesText: {
    color: Colors.dark.primary,
    textAlign: "center",
    marginTop: Spacing.xs,
  },
  tapToStartBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.dark.success + "20",
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  tapToStartText: {
    color: Colors.dark.success,
    fontSize: 11,
    fontWeight: "600",
  },
  noRoutineHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  noRoutineHintText: {
    color: Colors.dark.textSecondary,
    flex: 1,
  },
});
