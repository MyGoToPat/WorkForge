import React, { useState, useEffect } from "react";
import {
  View,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, Colors, BorderRadius } from "@/constants/theme";

export interface HIITConfig {
  mode: "intervals" | "duration";
  workSeconds: number;
  restSeconds: number;
  rounds: number;
  preset?: string;
}

interface HIITConfigModalProps {
  visible: boolean;
  exerciseName: string;
  initialConfig?: Partial<HIITConfig>;
  onSave: (config: HIITConfig) => void;
  onClose: () => void;
}

interface Preset {
  key: string;
  label: string;
  workSeconds: number;
  restSeconds: number;
  rounds: number;
}

const PRESETS: Preset[] = [
  { key: "tabata", label: "Tabata", workSeconds: 20, restSeconds: 10, rounds: 8 },
  { key: "30_30", label: "30/30", workSeconds: 30, restSeconds: 30, rounds: 10 },
  { key: "sprint", label: "Sprint", workSeconds: 15, restSeconds: 45, rounds: 8 },
  { key: "endurance", label: "Endurance", workSeconds: 60, restSeconds: 30, rounds: 6 },
];

const WORK_OPTIONS = [10, 15, 20, 30, 45, 60, 90, 120];
const REST_OPTIONS = [10, 15, 20, 30, 45, 60, 90, 120, 180];
const ROUND_OPTIONS = [2, 3, 4, 5, 6, 8, 10, 12, 15, 20];

export function HIITConfigModal({
  visible,
  exerciseName,
  initialConfig,
  onSave,
  onClose,
}: HIITConfigModalProps) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();

  const [workSeconds, setWorkSeconds] = useState(initialConfig?.workSeconds || 20);
  const [restSeconds, setRestSeconds] = useState(initialConfig?.restSeconds || 10);
  const [rounds, setRounds] = useState(initialConfig?.rounds || 8);
  const [selectedPreset, setSelectedPreset] = useState<string | null>(
    initialConfig?.preset || "tabata"
  );

  useEffect(() => {
    if (visible) {
      setWorkSeconds(initialConfig?.workSeconds || 20);
      setRestSeconds(initialConfig?.restSeconds || 10);
      setRounds(initialConfig?.rounds || 8);
      setSelectedPreset(initialConfig?.preset || "tabata");
    }
  }, [visible, initialConfig]);

  const applyPreset = (preset: Preset) => {
    setWorkSeconds(preset.workSeconds);
    setRestSeconds(preset.restSeconds);
    setRounds(preset.rounds);
    setSelectedPreset(preset.key);
  };

  const handleSave = () => {
    onSave({
      mode: "intervals",
      workSeconds,
      restSeconds,
      rounds,
      preset: selectedPreset || undefined,
    });
  };

  const totalSeconds = (workSeconds + restSeconds) * rounds;
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins === 0) return `${secs}s`;
    if (secs === 0) return `${mins}m`;
    return `${mins}m ${secs}s`;
  };

  const clearPreset = () => {
    setSelectedPreset(null);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <ThemedView style={styles.container}>
        <View style={[styles.header, { paddingTop: insets.top + Spacing.md }]}>
          <Pressable onPress={onClose} style={styles.closeButton}>
            <Feather name="x" size={24} color={theme.text} />
          </Pressable>
          <ThemedText type="h4" style={styles.headerTitle}>
            Configure Intervals
          </ThemedText>
          <Pressable onPress={handleSave} style={styles.saveButton}>
            <ThemedText type="body" style={{ color: Colors.dark.primary }}>
              Done
            </ThemedText>
          </Pressable>
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + Spacing.xl },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.exerciseHeader}>
            <Feather name="zap" size={24} color={Colors.dark.warning} />
            <ThemedText type="h3" style={styles.exerciseName}>
              {exerciseName}
            </ThemedText>
          </View>

          <Card style={styles.previewCard} elevation={1}>
            <ThemedText type="small" style={styles.previewLabel}>
              Workout Preview
            </ThemedText>
            <ThemedText type="h2" style={styles.previewMain}>
              {rounds} x {workSeconds}s / {restSeconds}s
            </ThemedText>
            <ThemedText type="body" style={styles.previewTotal}>
              Total: {formatTime(totalSeconds)}
            </ThemedText>
          </Card>

          <View style={styles.section}>
            <ThemedText type="h4" style={styles.sectionTitle}>
              Quick Presets
            </ThemedText>
            <View style={styles.presetGrid}>
              {PRESETS.map((preset) => (
                <Pressable
                  key={preset.key}
                  onPress={() => applyPreset(preset)}
                  style={[
                    styles.presetButton,
                    selectedPreset === preset.key && styles.presetButtonSelected,
                  ]}
                >
                  <ThemedText
                    type="body"
                    style={[
                      styles.presetLabel,
                      selectedPreset === preset.key && styles.presetLabelSelected,
                    ]}
                  >
                    {preset.label}
                  </ThemedText>
                  <ThemedText
                    type="small"
                    style={[
                      styles.presetDetails,
                      selectedPreset === preset.key && styles.presetDetailsSelected,
                    ]}
                  >
                    {preset.workSeconds}/{preset.restSeconds} x {preset.rounds}
                  </ThemedText>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <ThemedText type="h4" style={styles.sectionTitle}>
              Work Time
            </ThemedText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.optionsRow}
            >
              {WORK_OPTIONS.map((seconds) => (
                <Pressable
                  key={seconds}
                  onPress={() => {
                    setWorkSeconds(seconds);
                    clearPreset();
                  }}
                  style={[
                    styles.optionButton,
                    workSeconds === seconds && styles.optionButtonSelected,
                  ]}
                >
                  <ThemedText
                    type="body"
                    style={[
                      styles.optionText,
                      workSeconds === seconds && styles.optionTextSelected,
                    ]}
                  >
                    {seconds}s
                  </ThemedText>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <View style={styles.section}>
            <ThemedText type="h4" style={styles.sectionTitle}>
              Rest Time
            </ThemedText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.optionsRow}
            >
              {REST_OPTIONS.map((seconds) => (
                <Pressable
                  key={seconds}
                  onPress={() => {
                    setRestSeconds(seconds);
                    clearPreset();
                  }}
                  style={[
                    styles.optionButton,
                    restSeconds === seconds && styles.optionButtonSelectedRest,
                  ]}
                >
                  <ThemedText
                    type="body"
                    style={[
                      styles.optionText,
                      restSeconds === seconds && styles.optionTextSelectedRest,
                    ]}
                  >
                    {seconds}s
                  </ThemedText>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <View style={styles.section}>
            <ThemedText type="h4" style={styles.sectionTitle}>
              Rounds
            </ThemedText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.optionsRow}
            >
              {ROUND_OPTIONS.map((count) => (
                <Pressable
                  key={count}
                  onPress={() => {
                    setRounds(count);
                    clearPreset();
                  }}
                  style={[
                    styles.optionButton,
                    rounds === count && styles.optionButtonSelectedRounds,
                  ]}
                >
                  <ThemedText
                    type="body"
                    style={[
                      styles.optionText,
                      rounds === count && styles.optionTextSelectedRounds,
                    ]}
                  >
                    {count}
                  </ThemedText>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </ScrollView>
      </ThemedView>
    </Modal>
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
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.divider,
  },
  closeButton: {
    padding: Spacing.xs,
    width: 60,
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
  },
  saveButton: {
    padding: Spacing.xs,
    width: 60,
    alignItems: "flex-end",
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
  },
  exerciseHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  exerciseName: {
    flex: 1,
  },
  previewCard: {
    marginBottom: Spacing.xl,
    alignItems: "center",
    padding: Spacing.xl,
  },
  previewLabel: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.xs,
  },
  previewMain: {
    color: Colors.dark.primary,
    marginBottom: Spacing.xs,
  },
  previewTotal: {
    color: Colors.dark.success,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    marginBottom: Spacing.md,
  },
  presetGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  presetButton: {
    flex: 1,
    minWidth: "45%",
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.dark.divider,
  },
  presetButtonSelected: {
    borderColor: Colors.dark.patAccent,
    backgroundColor: "rgba(139, 92, 246, 0.15)",
  },
  presetLabel: {
    color: Colors.dark.text,
    fontWeight: "600",
    marginBottom: 2,
  },
  presetLabelSelected: {
    color: Colors.dark.patAccent,
  },
  presetDetails: {
    color: Colors.dark.textSecondary,
  },
  presetDetailsSelected: {
    color: Colors.dark.patAccent,
  },
  optionsRow: {
    flexDirection: "row",
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  optionButton: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.dark.divider,
    minWidth: 60,
    alignItems: "center",
  },
  optionButtonSelected: {
    borderColor: Colors.dark.success,
    backgroundColor: "rgba(74, 222, 128, 0.15)",
  },
  optionButtonSelectedRest: {
    borderColor: Colors.dark.danger,
    backgroundColor: "rgba(248, 113, 113, 0.15)",
  },
  optionButtonSelectedRounds: {
    borderColor: Colors.dark.patAccent,
    backgroundColor: "rgba(139, 92, 246, 0.15)",
  },
  optionText: {
    color: Colors.dark.text,
  },
  optionTextSelected: {
    color: Colors.dark.success,
    fontWeight: "600",
  },
  optionTextSelectedRest: {
    color: Colors.dark.danger,
    fontWeight: "600",
  },
  optionTextSelectedRounds: {
    color: Colors.dark.patAccent,
    fontWeight: "600",
  },
});
