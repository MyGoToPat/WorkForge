import React, { useState, useMemo } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useQuery } from "@tanstack/react-query";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { useAuth } from "@/hooks/useAuth";
import { Spacing, BorderRadius, Colors, Typography } from "@/constants/theme";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const TIME_RANGES = ["Week", "Month", "3Mo", "Year"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface Session {
  id: string;
  userId: string;
  createdAt: string;
  endTime?: string;
  totalVolumeKg?: string;
  status: string;
  notes?: string;
}

interface ExerciseSet {
  id: string;
  sessionExerciseId: string;
  weightKg: string;
  reps: number;
  rpe?: string;
  createdAt: string;
}

interface SessionExercise {
  id: string;
  sessionId: string;
  exerciseId: string;
  exercise?: {
    name: string;
    muscleTarget: string;
  };
  sets?: ExerciseSet[];
}

export default function AnalyticsScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const { user } = useAuth();
  const [selectedRange, setSelectedRange] = useState("Week");

  const { data: sessionsData } = useQuery<Session[]>({
    queryKey: ["/api/sessions", user?.id],
    enabled: !!user?.id,
  });

  const { data: gamificationData } = useQuery({
    queryKey: ["/api/gamification", user?.id],
    enabled: !!user?.id,
  });

  const { data: prsData } = useQuery({
    queryKey: ["/api/prs", user?.id],
    enabled: !!user?.id,
  });

  const sessions = sessionsData ?? [];
  const stats = gamificationData as any ?? {
    totalVolumeKg: 0,
    sessionsCompleted: 0,
    xpPoints: 0,
    level: 1,
    currentLevelXp: 0,
    xpToNextLevel: 1000,
  };

  const volumeByDay = useMemo(() => {
    const now = new Date();
    const dayVolumes: { day: string; value: number; date: Date }[] = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      const dayName = DAYS[date.getDay()];
      dayVolumes.push({ day: dayName, value: 0, date });
    }

    sessions.forEach((session) => {
      if (session.status !== "completed") return;
      const sessionDate = new Date(session.createdAt);
      const volume = parseFloat(session.totalVolumeKg || "0");

      const matchingDay = dayVolumes.find(
        (d) => d.date.toDateString() === sessionDate.toDateString()
      );
      if (matchingDay) {
        matchingDay.value += volume;
      }
    });

    return dayVolumes;
  }, [sessions]);

  const totalWeekVolume = useMemo(() => {
    return volumeByDay.reduce((acc, d) => acc + d.value, 0);
  }, [volumeByDay]);

  const maxVolume = Math.max(...volumeByDay.map((d) => d.value), 1);

  const personalRecords = useMemo(() => {
    const prs = prsData as any[];
    if (!prs || prs.length === 0) {
      return [
        { exercise: "No PRs yet", weight: "—", date: "Start training!", isNew: false },
      ];
    }
    return prs.slice(0, 5).map((pr: any) => ({
      exercise: pr.exerciseName || "Unknown",
      weight: `${pr.weightKg}kg`,
      date: new Date(pr.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      isNew: new Date(pr.createdAt) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    }));
  }, [prsData]);

  const muscleGroupStats = useMemo(() => {
    const muscleMap: Record<string, number> = {
      Chest: 0,
      Back: 0,
      Legs: 0,
      Shoulders: 0,
      Arms: 0,
      Core: 0,
    };

    const colors: Record<string, string> = {
      Chest: Colors.dark.primary,
      Back: Colors.dark.info,
      Legs: Colors.dark.success,
      Shoulders: Colors.dark.warning,
      Arms: Colors.dark.patAccent,
      Core: Colors.dark.danger,
    };

    sessions.forEach((session) => {
      if (session.status !== "completed") return;
      const sessionExercises = (session as any).exercises || [];
      sessionExercises.forEach((se: any) => {
        const target = se.exercise?.muscleTarget;
        if (target && target in muscleMap) {
          muscleMap[target]++;
        }
      });
    });

    return Object.entries(muscleMap).map(([name, sessions]) => ({
      name,
      sessions,
      color: colors[name],
    }));
  }, [sessions]);

  const level = Math.floor((stats.xpPoints || 0) / 1000) + 1;
  const currentLevelXp = (stats.xpPoints || 0) % 1000;
  const xpToNextLevel = 1000;
  const xpProgress = (currentLevelXp / xpToNextLevel) * 100;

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
        scrollIndicatorInsets={{ bottom: insets.bottom }}
      >
        <ThemedText type="h2" style={styles.screenTitle}>
          The Lab
        </ThemedText>

        <Animated.View entering={FadeInDown.delay(100)}>
          <View style={styles.rangeSelector}>
            {TIME_RANGES.map((range) => (
              <Pressable
                key={range}
                onPress={() => setSelectedRange(range)}
                style={[
                  styles.rangeButton,
                  selectedRange === range && styles.rangeButtonActive,
                ]}
              >
                <ThemedText
                  type="small"
                  style={[
                    styles.rangeText,
                    selectedRange === range && styles.rangeTextActive,
                  ]}
                >
                  {range}
                </ThemedText>
              </Pressable>
            ))}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200)}>
          <Card style={styles.chartCard} elevation={1}>
            <View style={styles.chartHeader}>
              <ThemedText type="h4">Volume Lifted</ThemedText>
              <ThemedText type="stat" style={styles.totalVolume}>
                {Math.round(totalWeekVolume).toLocaleString()}kg
              </ThemedText>
            </View>
            <View style={styles.chartContainer}>
              {volumeByDay.map((item) => (
                <View key={item.day + item.date.toISOString()} style={styles.barContainer}>
                  <View style={styles.barWrapper}>
                    <View
                      style={[
                        styles.bar,
                        {
                          height: `${(item.value / maxVolume) * 100}%`,
                          backgroundColor:
                            item.value > 0
                              ? Colors.dark.primary
                              : Colors.dark.backgroundSecondary,
                        },
                      ]}
                    />
                  </View>
                  <ThemedText type="small" style={styles.barLabel}>
                    {item.day}
                  </ThemedText>
                  {item.value > 0 && (
                    <ThemedText type="small" style={styles.barValue}>
                      {Math.round(item.value / 1000)}k
                    </ThemedText>
                  )}
                </View>
              ))}
            </View>
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(300)}>
          <ThemedText type="h4" style={styles.sectionTitle}>
            Personal Records
          </ThemedText>
          <View style={styles.prList}>
            {personalRecords.map((pr, index) => (
              <Card key={index} style={styles.prCard} elevation={1}>
                <View style={styles.prContent}>
                  <View>
                    <View style={styles.prHeader}>
                      <ThemedText type="h4">{pr.exercise}</ThemedText>
                      {pr.isNew && (
                        <View style={styles.newBadge}>
                          <ThemedText type="small" style={styles.newBadgeText}>
                            NEW
                          </ThemedText>
                        </View>
                      )}
                    </View>
                    <ThemedText type="small" style={styles.prDate}>
                      {pr.date}
                    </ThemedText>
                  </View>
                  <View style={styles.prWeight}>
                    <Feather
                      name="award"
                      size={16}
                      color={Colors.dark.warning}
                    />
                    <ThemedText type="h3" style={styles.prWeightText}>
                      {pr.weight}
                    </ThemedText>
                  </View>
                </View>
              </Card>
            ))}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(400)}>
          <ThemedText type="h4" style={styles.sectionTitle}>
            Muscle Group Focus
          </ThemedText>
          <Card style={styles.muscleCard} elevation={1}>
            {muscleGroupStats.every(m => m.sessions === 0) ? (
              <View style={styles.emptyMuscle}>
                <Feather name="target" size={32} color={Colors.dark.textSecondary} />
                <ThemedText type="body" style={styles.emptyText}>
                  Complete workouts to see muscle group distribution
                </ThemedText>
              </View>
            ) : (
              <View style={styles.muscleGrid}>
                {muscleGroupStats.map((muscle) => (
                  <View key={muscle.name} style={styles.muscleItem}>
                    <View
                      style={[
                        styles.muscleIndicator,
                        { backgroundColor: muscle.sessions > 0 ? muscle.color : Colors.dark.backgroundSecondary },
                      ]}
                    >
                      <ThemedText type="h4" style={styles.muscleCount}>
                        {muscle.sessions}
                      </ThemedText>
                    </View>
                    <ThemedText type="small" style={styles.muscleName}>
                      {muscle.name}
                    </ThemedText>
                  </View>
                ))}
              </View>
            )}
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(500)}>
          <ThemedText type="h4" style={styles.sectionTitle}>
            XP Progress
          </ThemedText>
          <Card style={styles.xpCard} elevation={1}>
            <View style={styles.xpHeader}>
              <View style={styles.xpLevel}>
                <Feather name="star" size={20} color={Colors.dark.warning} />
                <ThemedText type="h3">Level {level}</ThemedText>
              </View>
              <ThemedText type="body" style={styles.xpPoints}>
                {stats.xpPoints || 0} XP
              </ThemedText>
            </View>
            <View style={styles.xpBarContainer}>
              <View style={[styles.xpBar, { width: `${xpProgress}%` }]} />
            </View>
            <ThemedText type="small" style={styles.xpToNext}>
              {xpToNextLevel - currentLevelXp} XP to Level {level + 1}
            </ThemedText>
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(600)}>
          <Card style={styles.statsCard} elevation={1}>
            <ThemedText type="h4" style={styles.statsCardTitle}>
              All-Time Stats
            </ThemedText>
            <View style={styles.statsGrid}>
              <View style={styles.statItem}>
                <Feather name="trending-up" size={20} color={Colors.dark.primary} />
                <ThemedText type="h3" style={styles.statValue}>
                  {Math.round(stats.totalVolumeKg || 0).toLocaleString()}kg
                </ThemedText>
                <ThemedText type="small" style={styles.statLabel}>
                  Total Volume
                </ThemedText>
              </View>
              <View style={styles.statItem}>
                <Feather name="calendar" size={20} color={Colors.dark.success} />
                <ThemedText type="h3" style={styles.statValue}>
                  {stats.sessionsCompleted || 0}
                </ThemedText>
                <ThemedText type="small" style={styles.statLabel}>
                  Sessions
                </ThemedText>
              </View>
              <View style={styles.statItem}>
                <Feather name="zap" size={20} color={Colors.dark.warning} />
                <ThemedText type="h3" style={styles.statValue}>
                  {stats.streakDays || 0}
                </ThemedText>
                <ThemedText type="small" style={styles.statLabel}>
                  Day Streak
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
  },
  screenTitle: {
    marginBottom: Spacing.lg,
  },
  rangeSelector: {
    flexDirection: "row",
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.sm,
    padding: Spacing.xs,
    marginBottom: Spacing.xl,
  },
  rangeButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: "center",
    borderRadius: BorderRadius.xs,
  },
  rangeButtonActive: {
    backgroundColor: Colors.dark.primary,
  },
  rangeText: {
    color: Colors.dark.textSecondary,
  },
  rangeTextActive: {
    color: Colors.dark.text,
    fontWeight: "600",
  },
  chartCard: {
    marginBottom: Spacing.xl,
  },
  chartHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.lg,
  },
  totalVolume: {
    color: Colors.dark.primary,
  },
  chartContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    height: 140,
    alignItems: "flex-end",
  },
  barContainer: {
    flex: 1,
    alignItems: "center",
  },
  barWrapper: {
    width: 24,
    height: 100,
    justifyContent: "flex-end",
    marginBottom: Spacing.xs,
  },
  bar: {
    width: "100%",
    borderRadius: BorderRadius.xs,
    minHeight: 4,
  },
  barLabel: {
    color: Colors.dark.textSecondary,
  },
  barValue: {
    color: Colors.dark.primary,
    fontSize: 10,
    marginTop: 2,
  },
  sectionTitle: {
    marginBottom: Spacing.md,
  },
  prList: {
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  prCard: {
    paddingVertical: Spacing.md,
  },
  prContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  prHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  newBadge: {
    backgroundColor: Colors.dark.success,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
  },
  newBadgeText: {
    color: Colors.dark.backgroundRoot,
    fontWeight: "700",
    fontSize: 10,
  },
  prDate: {
    color: Colors.dark.textSecondary,
    marginTop: 2,
  },
  prWeight: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  prWeightText: {
    color: Colors.dark.text,
  },
  muscleCard: {
    marginBottom: Spacing.xl,
  },
  muscleGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  muscleItem: {
    width: "30%",
    alignItems: "center",
    marginBottom: Spacing.lg,
  },
  muscleIndicator: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.xs,
  },
  muscleCount: {
    color: Colors.dark.text,
  },
  muscleName: {
    color: Colors.dark.textSecondary,
  },
  emptyMuscle: {
    alignItems: "center",
    paddingVertical: Spacing.xl,
  },
  emptyText: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.md,
    textAlign: "center",
  },
  xpCard: {
    marginBottom: Spacing.xl,
  },
  xpHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  xpLevel: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  xpPoints: {
    color: Colors.dark.textSecondary,
  },
  xpBarContainer: {
    height: 8,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.full,
    marginBottom: Spacing.sm,
  },
  xpBar: {
    height: "100%",
    backgroundColor: Colors.dark.warning,
    borderRadius: BorderRadius.full,
  },
  xpToNext: {
    color: Colors.dark.textSecondary,
    textAlign: "center",
  },
  statsCard: {
    marginBottom: Spacing.xl,
  },
  statsCardTitle: {
    marginBottom: Spacing.lg,
    textAlign: "center",
  },
  statsGrid: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  statItem: {
    alignItems: "center",
  },
  statValue: {
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  statLabel: {
    color: Colors.dark.textSecondary,
  },
});
