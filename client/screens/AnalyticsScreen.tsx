import React, { useState } from "react";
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
const CHART_WIDTH = SCREEN_WIDTH - Spacing.lg * 2;

const TIME_RANGES = ["Week", "Month", "3Mo", "Year"];

export default function AnalyticsScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const { user } = useAuth();
  const [selectedRange, setSelectedRange] = useState("Week");

  const { data: sessionsData } = useQuery({
    queryKey: ["/api/sessions", user?.id],
    enabled: !!user?.id,
  });

  const { data: gamificationData } = useQuery({
    queryKey: ["/api/gamification", user?.id],
    enabled: !!user?.id,
  });

  const stats = gamificationData as any ?? {
    totalVolumeKg: 12500,
    sessionsCompleted: 12,
    xpPoints: 2400,
  };

  const mockVolumeData = [
    { day: "Mon", value: 2100 },
    { day: "Tue", value: 0 },
    { day: "Wed", value: 2800 },
    { day: "Thu", value: 0 },
    { day: "Fri", value: 3200 },
    { day: "Sat", value: 2500 },
    { day: "Sun", value: 0 },
  ];

  const maxVolume = Math.max(...mockVolumeData.map((d) => d.value), 1);

  const mockPRs = [
    { exercise: "Bench Press", weight: "100kg", date: "Nov 28", isNew: true },
    { exercise: "Squat", weight: "140kg", date: "Nov 25", isNew: false },
    { exercise: "Deadlift", weight: "180kg", date: "Nov 20", isNew: false },
  ];

  const muscleGroups = [
    { name: "Chest", sessions: 4, color: Colors.dark.primary },
    { name: "Back", sessions: 3, color: Colors.dark.info },
    { name: "Legs", sessions: 2, color: Colors.dark.success },
    { name: "Shoulders", sessions: 3, color: Colors.dark.warning },
    { name: "Arms", sessions: 2, color: Colors.dark.patAccent },
    { name: "Core", sessions: 1, color: Colors.dark.danger },
  ];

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
                {Math.round(stats.totalVolumeKg || 0).toLocaleString()}kg
              </ThemedText>
            </View>
            <View style={styles.chartContainer}>
              {mockVolumeData.map((item, index) => (
                <View key={item.day} style={styles.barContainer}>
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
            {mockPRs.map((pr, index) => (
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
            <View style={styles.muscleGrid}>
              {muscleGroups.map((muscle) => (
                <View key={muscle.name} style={styles.muscleItem}>
                  <View
                    style={[
                      styles.muscleIndicator,
                      { backgroundColor: muscle.color },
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
                <ThemedText type="h3">Level 12</ThemedText>
              </View>
              <ThemedText type="body" style={styles.xpPoints}>
                {stats.xpPoints || 0} XP
              </ThemedText>
            </View>
            <View style={styles.xpBarContainer}>
              <View style={[styles.xpBar, { width: "65%" }]} />
            </View>
            <ThemedText type="small" style={styles.xpToNext}>
              350 XP to Level 13
            </ThemedText>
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
    height: 120,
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
    marginBottom: Spacing.sm,
  },
  bar: {
    width: "100%",
    borderRadius: BorderRadius.xs,
    minHeight: 4,
  },
  barLabel: {
    color: Colors.dark.textSecondary,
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
});
