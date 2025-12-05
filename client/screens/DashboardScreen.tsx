import React, { useCallback } from "react";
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

  const { data: sessionsData, refetch: refetchSessions } = useQuery({
    queryKey: ["/api/sessions", user?.id],
    enabled: !!user?.id,
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refetchReadiness(), refetchGamification(), refetchSessions()]);
    setRefreshing(false);
  }, [refetchReadiness, refetchGamification, refetchSessions]);

  const readinessScore = (readinessData as any)?.score ?? 85;
  const colorState = (readinessData as any)?.colorState ?? "green";
  const stats = gamificationData as any ?? {
    totalVolumeKg: 12500,
    sessionsCompleted: 12,
    streakDays: 5,
    xpPoints: 2400,
  };

  const recentSessions = (sessionsData as any[])?.slice(0, 5) ?? [];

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
          <Pressable onPress={handleStartWorkout}>
            <View
              style={[
                styles.readinessCard,
                { borderColor: getReadinessColor() },
              ]}
            >
              <View style={styles.readinessHeader}>
                <View>
                  <ThemedText type="small" style={styles.readinessLabel}>
                    Today's Readiness
                  </ThemedText>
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
                <MetricBadge icon="heart" label="HRV" value="52ms" />
                <MetricBadge icon="activity" label="RHR" value="58bpm" />
                <MetricBadge icon="moon" label="Sleep" value="7.5h" />
              </View>
            </View>
          </Pressable>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200)}>
          <Card style={styles.todayCard} elevation={1}>
            <View style={styles.todayHeader}>
              <View style={styles.patBadge}>
                <Feather name="cpu" size={16} color={Colors.dark.patAccent} />
              </View>
              <ThemedText type="h4">Today's Workout</ThemedText>
            </View>
            <ThemedText type="body" style={styles.todayDescription}>
              Upper Body - Push Focus
            </ThemedText>
            <View style={styles.todayDetails}>
              <View style={styles.todayDetail}>
                <Feather name="layers" size={16} color={Colors.dark.textSecondary} />
                <ThemedText type="small" style={styles.todayDetailText}>
                  5 exercises
                </ThemedText>
              </View>
              <View style={styles.todayDetail}>
                <Feather name="clock" size={16} color={Colors.dark.textSecondary} />
                <ThemedText type="small" style={styles.todayDetailText}>
                  ~45 min
                </ThemedText>
              </View>
            </View>
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(300)}>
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

        <Animated.View entering={FadeInDown.delay(400)}>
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
  readinessLabel: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.xs,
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
});
