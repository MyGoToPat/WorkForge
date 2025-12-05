import React, { useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { Feather } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/query-client";
import { Spacing, BorderRadius, Colors, Typography } from "@/constants/theme";

const SLEEP_OPTIONS = [
  { value: 4, label: "< 5h", quality: "Poor" },
  { value: 5, label: "5-6h", quality: "Fair" },
  { value: 6, label: "6-7h", quality: "Good" },
  { value: 7, label: "7-8h", quality: "Great" },
  { value: 8, label: "8+h", quality: "Excellent" },
];

const STRESS_OPTIONS = [
  { value: 1, label: "Very Low", icon: "smile" },
  { value: 2, label: "Low", icon: "meh" },
  { value: 3, label: "Moderate", icon: "meh" },
  { value: 4, label: "High", icon: "frown" },
  { value: 5, label: "Very High", icon: "alert-circle" },
];

const SORENESS_OPTIONS = [
  { value: 1, label: "None", description: "Fresh & recovered" },
  { value: 2, label: "Mild", description: "Slight muscle tightness" },
  { value: 3, label: "Moderate", description: "Noticeable soreness" },
  { value: 4, label: "High", description: "Significant soreness" },
  { value: 5, label: "Severe", description: "Very sore, limited range" },
];

const ENERGY_OPTIONS = [
  { value: 1, label: "Very Low", icon: "battery" },
  { value: 2, label: "Low", icon: "battery" },
  { value: 3, label: "Moderate", icon: "battery-charging" },
  { value: 4, label: "High", icon: "zap" },
  { value: 5, label: "Very High", icon: "zap" },
];

export default function ReadinessInputScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [sleepHours, setSleepHours] = useState(7);
  const [sleepQuality, setSleepQuality] = useState(4);
  const [stressLevel, setStressLevel] = useState(2);
  const [sorenessLevel, setSorenessLevel] = useState(2);
  const [energyLevel, setEnergyLevel] = useState(4);
  const [hrvValue, setHrvValue] = useState(50);
  const [rhrValue, setRhrValue] = useState(60);

  const submitMutation = useMutation({
    mutationFn: async () => {
      const score = calculateReadinessScore();
      const colorState = getColorState(score);
      
      const response = await apiRequest("POST", "/api/readiness", {
        userId: user?.id,
        score,
        colorState,
        hrvMs: hrvValue,
        rhrBpm: rhrValue,
        sleepHours,
        sleepQuality,
        stressLevel,
        sorenessLevel,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/readiness"] });
      navigation.goBack();
    },
    onError: (error) => {
      console.error("Failed to submit readiness:", error);
      Alert.alert("Error", "Failed to save readiness score. Please try again.");
    },
  });

  const calculateReadinessScore = () => {
    const sleepScore = (sleepQuality / 5) * 25;
    const stressScore = ((6 - stressLevel) / 5) * 25;
    const sorenessScore = ((6 - sorenessLevel) / 5) * 25;
    const energyScore = (energyLevel / 5) * 25;
    
    const rawScore = sleepScore + stressScore + sorenessScore + energyScore;
    return Math.round(Math.max(0, Math.min(100, rawScore)));
  };

  const getColorState = (score: number) => {
    if (score >= 70) return "green";
    if (score >= 40) return "yellow";
    return "red";
  };

  const score = calculateReadinessScore();
  const colorState = getColorState(score);

  const getScoreColor = () => {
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

  const getRecommendation = () => {
    if (score >= 80) return "Go all out! You're primed for a high-intensity session.";
    if (score >= 70) return "Good to train. Consider a normal training session.";
    if (score >= 50) return "Moderate session recommended. Listen to your body.";
    if (score >= 40) return "Light session advised. Focus on technique or mobility.";
    return "Recovery day recommended. Rest, stretch, or light walking.";
  };

  const handleSubmit = () => {
    submitMutation.mutate();
  };

  return (
    <ThemedView style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + Spacing.md }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.closeButton}>
          <Feather name="x" size={24} color={Colors.dark.text} />
        </Pressable>
        <ThemedText type="h4">Daily Readiness Check</ThemedText>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + Spacing["2xl"] },
        ]}
      >
        <Animated.View entering={FadeInDown.delay(100)}>
          <Card style={[styles.scoreCard, { borderColor: getScoreColor() }]} elevation={2}>
            <View style={styles.scoreHeader}>
              <View>
                <ThemedText type="small" style={styles.scoreLabel}>
                  Predicted Readiness
                </ThemedText>
                <ThemedText type="body" style={{ color: getScoreColor(), marginTop: Spacing.xs }}>
                  {score >= 70 ? "Ready to Train" : score >= 40 ? "Light Day" : "Recovery"}
                </ThemedText>
              </View>
              <View style={styles.scoreDisplay}>
                <ThemedText type="h1" style={[styles.scoreValue, { color: getScoreColor() }]}>
                  {score}
                </ThemedText>
                <ThemedText type="small" style={styles.scoreUnit}>/100</ThemedText>
              </View>
            </View>
            <ThemedText type="small" style={styles.recommendation}>
              {getRecommendation()}
            </ThemedText>
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200)}>
          <ThemedText type="h4" style={styles.sectionTitle}>
            Sleep Quality
          </ThemedText>
          <View style={styles.optionsRow}>
            {SLEEP_OPTIONS.map((option) => (
              <Pressable
                key={option.value}
                onPress={() => {
                  setSleepHours(option.value);
                  setSleepQuality(option.value === 8 ? 5 : option.value === 7 ? 4 : option.value === 6 ? 3 : option.value === 5 ? 2 : 1);
                }}
                style={[
                  styles.optionButton,
                  sleepHours === option.value && styles.optionButtonActive,
                ]}
              >
                <ThemedText
                  type="small"
                  style={[
                    styles.optionLabel,
                    sleepHours === option.value && styles.optionLabelActive,
                  ]}
                >
                  {option.label}
                </ThemedText>
                <ThemedText
                  type="small"
                  style={[
                    styles.optionSubLabel,
                    sleepHours === option.value && styles.optionLabelActive,
                  ]}
                >
                  {option.quality}
                </ThemedText>
              </Pressable>
            ))}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(300)}>
          <ThemedText type="h4" style={styles.sectionTitle}>
            Energy Level
          </ThemedText>
          <View style={styles.optionsRow}>
            {ENERGY_OPTIONS.map((option) => (
              <Pressable
                key={option.value}
                onPress={() => setEnergyLevel(option.value)}
                style={[
                  styles.optionButton,
                  energyLevel === option.value && styles.optionButtonActive,
                ]}
              >
                <Feather
                  name={option.icon as any}
                  size={18}
                  color={energyLevel === option.value ? Colors.dark.text : Colors.dark.textSecondary}
                />
                <ThemedText
                  type="small"
                  style={[
                    styles.optionLabel,
                    energyLevel === option.value && styles.optionLabelActive,
                  ]}
                >
                  {option.label}
                </ThemedText>
              </Pressable>
            ))}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(400)}>
          <ThemedText type="h4" style={styles.sectionTitle}>
            Stress Level
          </ThemedText>
          <View style={styles.optionsRow}>
            {STRESS_OPTIONS.map((option) => (
              <Pressable
                key={option.value}
                onPress={() => setStressLevel(option.value)}
                style={[
                  styles.optionButton,
                  stressLevel === option.value && styles.optionButtonActive,
                ]}
              >
                <Feather
                  name={option.icon as any}
                  size={18}
                  color={stressLevel === option.value ? Colors.dark.text : Colors.dark.textSecondary}
                />
                <ThemedText
                  type="small"
                  style={[
                    styles.optionLabel,
                    stressLevel === option.value && styles.optionLabelActive,
                  ]}
                >
                  {option.label}
                </ThemedText>
              </Pressable>
            ))}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(500)}>
          <ThemedText type="h4" style={styles.sectionTitle}>
            Muscle Soreness
          </ThemedText>
          <View style={styles.sorenessOptions}>
            {SORENESS_OPTIONS.map((option) => (
              <Pressable
                key={option.value}
                onPress={() => setSorenessLevel(option.value)}
                style={[
                  styles.sorenessButton,
                  sorenessLevel === option.value && styles.sorenessButtonActive,
                ]}
              >
                <View style={styles.sorenessContent}>
                  <ThemedText
                    type="body"
                    style={[
                      styles.sorenessLabel,
                      sorenessLevel === option.value && styles.optionLabelActive,
                    ]}
                  >
                    {option.label}
                  </ThemedText>
                  <ThemedText
                    type="small"
                    style={[
                      styles.sorenessDescription,
                      sorenessLevel === option.value && styles.optionLabelActive,
                    ]}
                  >
                    {option.description}
                  </ThemedText>
                </View>
                {sorenessLevel === option.value && (
                  <Feather name="check" size={20} color={Colors.dark.primary} />
                )}
              </Pressable>
            ))}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(600)}>
          <Card style={styles.hrvCard} elevation={1}>
            <View style={styles.hrvHeader}>
              <Feather name="heart" size={20} color={Colors.dark.primary} />
              <ThemedText type="h4" style={{ marginLeft: Spacing.sm }}>
                HRV & Resting Heart Rate
              </ThemedText>
            </View>
            <ThemedText type="small" style={styles.hrvDescription}>
              Optional: If you track HRV and RHR with a wearable, enter today's values for more accurate readiness scoring.
            </ThemedText>
            <View style={styles.hrvInputs}>
              <View style={styles.hrvInputGroup}>
                <ThemedText type="small" style={styles.hrvInputLabel}>
                  HRV (ms)
                </ThemedText>
                <View style={styles.hrvSlider}>
                  {[30, 40, 50, 60, 70, 80].map((val) => (
                    <Pressable
                      key={val}
                      onPress={() => setHrvValue(val)}
                      style={[
                        styles.hrvOption,
                        hrvValue === val && styles.hrvOptionActive,
                      ]}
                    >
                      <ThemedText
                        type="small"
                        style={hrvValue === val ? styles.hrvTextActive : styles.hrvText}
                      >
                        {val}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              </View>
              <View style={styles.hrvInputGroup}>
                <ThemedText type="small" style={styles.hrvInputLabel}>
                  RHR (bpm)
                </ThemedText>
                <View style={styles.hrvSlider}>
                  {[50, 55, 60, 65, 70, 75].map((val) => (
                    <Pressable
                      key={val}
                      onPress={() => setRhrValue(val)}
                      style={[
                        styles.hrvOption,
                        rhrValue === val && styles.hrvOptionActive,
                      ]}
                    >
                      <ThemedText
                        type="small"
                        style={rhrValue === val ? styles.hrvTextActive : styles.hrvText}
                      >
                        {val}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(700)}>
          <Button
            onPress={handleSubmit}
            style={styles.submitButton}
            disabled={submitMutation.isPending}
          >
            {submitMutation.isPending ? "Saving..." : "Save Readiness Score"}
          </Button>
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  scoreCard: {
    marginBottom: Spacing.xl,
    borderWidth: 2,
  },
  scoreHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: Spacing.md,
  },
  scoreLabel: {
    color: Colors.dark.textSecondary,
  },
  scoreDisplay: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  scoreValue: {
    fontFamily: "ui-monospace",
  },
  scoreUnit: {
    color: Colors.dark.textSecondary,
    marginLeft: 2,
  },
  recommendation: {
    color: Colors.dark.textSecondary,
    fontStyle: "italic",
  },
  sectionTitle: {
    marginBottom: Spacing.md,
  },
  optionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  optionButton: {
    flex: 1,
    minWidth: 60,
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "transparent",
  },
  optionButtonActive: {
    backgroundColor: Colors.dark.primary,
    borderColor: Colors.dark.primary,
  },
  optionLabel: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.xs,
    textAlign: "center",
  },
  optionSubLabel: {
    color: Colors.dark.textSecondary,
    fontSize: 10,
    marginTop: 2,
  },
  optionLabelActive: {
    color: Colors.dark.text,
    fontWeight: "600",
  },
  sorenessOptions: {
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  sorenessButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: "transparent",
  },
  sorenessButtonActive: {
    borderColor: Colors.dark.primary,
  },
  sorenessContent: {
    flex: 1,
  },
  sorenessLabel: {
    color: Colors.dark.text,
  },
  sorenessDescription: {
    color: Colors.dark.textSecondary,
    marginTop: 2,
  },
  hrvCard: {
    marginBottom: Spacing.xl,
  },
  hrvHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.sm,
  },
  hrvDescription: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.lg,
  },
  hrvInputs: {
    gap: Spacing.lg,
  },
  hrvInputGroup: {},
  hrvInputLabel: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.sm,
  },
  hrvSlider: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  hrvOption: {
    flex: 1,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.sm,
    paddingVertical: Spacing.sm,
    alignItems: "center",
  },
  hrvOptionActive: {
    backgroundColor: Colors.dark.primary,
  },
  hrvText: {
    color: Colors.dark.textSecondary,
  },
  hrvTextActive: {
    color: Colors.dark.text,
    fontWeight: "600",
  },
  submitButton: {
    marginTop: Spacing.md,
  },
});
