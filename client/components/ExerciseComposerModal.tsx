import React, { useState, useEffect } from "react";
import {
  View,
  StyleSheet,
  Modal,
  Pressable,
  TextInput,
  ScrollView,
  FlatList,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/hooks/useAuth";
import { Spacing, Colors, BorderRadius, Typography } from "@/constants/theme";
import { HIITConfigModal, type HIITConfig } from "@/components/HIITConfigModal";
import type { Exercise } from "@shared/schema";

const MUSCLE_GROUPS = [
  "All",
  "Chest",
  "Back",
  "Shoulders",
  "Arms",
  "Legs",
  "Core",
  "Forearms",
  "Cardio",
];

const EQUIPMENT_FILTERS = [
  "All",
  "Barbell",
  "Dumbbell",
  "Cable",
  "Machine",
  "Bodyweight",
  "Kettlebell",
];

interface ExerciseConfig {
  sets: number;
  repsMin: number;
  repsMax: number;
  restSeconds: number;
  rpeTarget: number | null;
  notes: string;
  durationSeconds?: number;
  distanceMeters?: number;
  isCardio?: boolean;
  isHIIT?: boolean;
  hiitConfig?: HIITConfig;
}

interface ExerciseComposerResult {
  exercise: Exercise;
  config: ExerciseConfig;
}

interface ExerciseComposerModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (result: ExerciseComposerResult) => void;
  initialExercise?: Exercise | null;
  initialConfig?: Partial<ExerciseConfig>;
  mode?: "add" | "edit";
  title?: string;
  filterMuscle?: string;
}

const DEFAULT_CONFIG: ExerciseConfig = {
  sets: 3,
  repsMin: 8,
  repsMax: 12,
  restSeconds: 90,
  rpeTarget: null,
  notes: "",
  durationSeconds: 1800,
  distanceMeters: undefined,
  isCardio: false,
};

const formatDuration = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins} min`;
};

const formatDistance = (meters: number): string => {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)} km`;
  }
  return `${meters} m`;
};

export function ExerciseComposerModal({
  visible,
  onClose,
  onConfirm,
  initialExercise = null,
  initialConfig,
  mode = "add",
  title,
  filterMuscle,
}: ExerciseComposerModalProps) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { user } = useAuth();
  const screenHeight = Dimensions.get("window").height;

  const [config, setConfig] = useState<ExerciseConfig>({
    ...DEFAULT_CONFIG,
    ...initialConfig,
  });
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(
    initialExercise
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMuscle, setSelectedMuscle] = useState(
    filterMuscle || "All"
  );
  const [selectedEquipment, setSelectedEquipment] = useState("All");
  const [showHIITModal, setShowHIITModal] = useState(false);
  const [pendingHIITExercise, setPendingHIITExercise] = useState<Exercise | null>(null);

  const { data: exercises = [] } = useQuery<Exercise[]>({
    queryKey: ["/api/exercises"],
  });

  const { data: favorites = [] } = useQuery<{ id: string; exerciseId: string }[]>({
    queryKey: ["/api/favorites", user?.id],
    enabled: !!user?.id,
  });

  const favoriteIds = new Set(favorites.map((f) => f.exerciseId));

  useEffect(() => {
    if (visible) {
      setConfig({ ...DEFAULT_CONFIG, ...initialConfig });
      setSelectedExercise(initialExercise);
      setSearchQuery("");
      setSelectedEquipment("All");
      if (filterMuscle) {
        setSelectedMuscle(filterMuscle);
      }
    }
  }, [visible, initialConfig, initialExercise, filterMuscle]);

  const filteredExercises = exercises.filter((ex) => {
    const matchesSearch =
      searchQuery === "" ||
      ex.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ex.muscleTarget.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesMuscle =
      selectedMuscle === "All" ||
      ex.muscleTarget.toLowerCase() === selectedMuscle.toLowerCase();
    const matchesEquipment =
      selectedEquipment === "All" ||
      (ex.equipment && ex.equipment === selectedEquipment);
    return matchesSearch && matchesMuscle && matchesEquipment;
  });

  const sortedExercises = [...filteredExercises].sort((a, b) => {
    const aFav = favoriteIds.has(a.id);
    const bFav = favoriteIds.has(b.id);
    if (aFav && !bFav) return -1;
    if (!aFav && bFav) return 1;
    return a.name.localeCompare(b.name);
  });

  const updateConfig = (updates: Partial<ExerciseConfig>) => {
    setConfig((prev) => ({ ...prev, ...updates }));
  };

  const isCardioExercise = (exercise: Exercise | null): boolean => {
    return exercise?.exerciseType === 'cardio';
  };

  const isHIITExercise = (exercise: Exercise | null): boolean => {
    return exercise?.cardioSubtype === 'hiit';
  };

  const handleSelectExercise = (exercise: Exercise) => {
    const isCardio = isCardioExercise(exercise);
    const isHIIT = isHIITExercise(exercise);

    if (isHIIT) {
      setPendingHIITExercise(exercise);
      setShowHIITModal(true);
      return;
    }

    if (mode === "edit") {
      setSelectedExercise(exercise);
      if (isCardio) {
        updateConfig({ 
          isCardio: true, 
          isHIIT: false,
          durationSeconds: exercise.defaultDurationSeconds || 1800 
        });
      } else {
        updateConfig({ isCardio: false, isHIIT: false });
      }
    } else {
      const finalConfig = isCardio 
        ? { ...config, isCardio: true, isHIIT: false, durationSeconds: exercise.defaultDurationSeconds || config.durationSeconds }
        : { ...config, isCardio: false, isHIIT: false };
      onConfirm({ exercise, config: finalConfig });
      onClose();
    }
  };

  const handleHIITConfigSave = (hiitConfig: HIITConfig) => {
    if (pendingHIITExercise) {
      const totalDuration = (hiitConfig.workSeconds + hiitConfig.restSeconds) * hiitConfig.rounds;
      const finalConfig: ExerciseConfig = {
        ...config,
        isCardio: true,
        isHIIT: true,
        hiitConfig,
        durationSeconds: totalDuration,
      };
      
      if (mode === "edit") {
        setSelectedExercise(pendingHIITExercise);
        setConfig(finalConfig);
      } else {
        onConfirm({ exercise: pendingHIITExercise, config: finalConfig });
        onClose();
      }
    }
    setShowHIITModal(false);
    setPendingHIITExercise(null);
  };

  const handleHIITModalClose = () => {
    setShowHIITModal(false);
    setPendingHIITExercise(null);
  };

  const handleConfirmEdit = () => {
    if (selectedExercise) {
      onConfirm({ exercise: selectedExercise, config });
      onClose();
    }
  };

  const modalTitle =
    title || (mode === "edit" ? "Edit Exercise" : "Add Exercise");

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
            {modalTitle}
          </ThemedText>
          {mode === "edit" ? (
            <Pressable
              onPress={handleConfirmEdit}
              style={styles.saveButton}
              disabled={!selectedExercise}
            >
              <ThemedText
                type="body"
                style={{
                  color: selectedExercise
                    ? Colors.dark.primary
                    : theme.textSecondary,
                }}
              >
                Save
              </ThemedText>
            </Pressable>
          ) : (
            <View style={styles.headerSpacer} />
          )}
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xl }}
          stickyHeaderIndices={[1]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.configSection}>
            {mode === "edit" && selectedExercise ? (
              <View style={styles.selectedExerciseHeader}>
                <View style={styles.exerciseHeaderRow}>
                  <ThemedText type="h4">{selectedExercise.name}</ThemedText>
                  {isCardioExercise(selectedExercise) ? (
                    <View style={styles.cardioTag}>
                      <Feather name="heart" size={12} color={Colors.dark.danger} />
                      <ThemedText type="small" style={{ color: Colors.dark.danger, marginLeft: 4 }}>
                        Cardio
                      </ThemedText>
                    </View>
                  ) : null}
                </View>
                <ThemedText type="small" style={{ color: theme.textSecondary }}>
                  {selectedExercise.muscleTarget}
                </ThemedText>
              </View>
            ) : null}

            {config.isHIIT || (mode === "edit" && isHIITExercise(selectedExercise)) ? (
              <>
                <View style={styles.hiitConfigSection}>
                  <ThemedText type="small" style={styles.configLabel}>
                    Interval Configuration
                  </ThemedText>
                  {config.hiitConfig ? (
                    <View style={styles.hiitPreviewCard}>
                      <View style={styles.hiitPreviewContent}>
                        <Feather name="zap" size={20} color={Colors.dark.warning} />
                        <View style={styles.hiitPreviewText}>
                          <ThemedText type="body" style={{ fontWeight: "600" }}>
                            {config.hiitConfig.rounds} x {config.hiitConfig.workSeconds}s work / {config.hiitConfig.restSeconds}s rest
                          </ThemedText>
                          <ThemedText type="small" style={{ color: Colors.dark.textSecondary }}>
                            Total: {formatDuration((config.hiitConfig.workSeconds + config.hiitConfig.restSeconds) * config.hiitConfig.rounds)}
                          </ThemedText>
                        </View>
                      </View>
                      <Pressable
                        onPress={() => {
                          setPendingHIITExercise(selectedExercise);
                          setShowHIITModal(true);
                        }}
                        style={styles.hiitEditButton}
                      >
                        <Feather name="edit-2" size={16} color={Colors.dark.primary} />
                        <ThemedText type="small" style={{ color: Colors.dark.primary, marginLeft: 4 }}>
                          Edit
                        </ThemedText>
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable
                      onPress={() => {
                        setPendingHIITExercise(selectedExercise);
                        setShowHIITModal(true);
                      }}
                      style={styles.hiitConfigButton}
                    >
                      <Feather name="zap" size={18} color={Colors.dark.warning} />
                      <ThemedText type="body" style={{ color: Colors.dark.text, marginLeft: Spacing.sm }}>
                        Configure Intervals
                      </ThemedText>
                      <Feather name="chevron-right" size={18} color={Colors.dark.textSecondary} style={{ marginLeft: "auto" }} />
                    </Pressable>
                  )}
                </View>
              </>
            ) : config.isCardio || (mode === "edit" && isCardioExercise(selectedExercise)) ? (
              <>
                <View style={styles.configRow}>
                  <View style={styles.configField}>
                    <ThemedText type="small" style={styles.configLabel}>
                      Duration
                    </ThemedText>
                    <View style={styles.durationOptions}>
                      {[900, 1800, 2700, 3600].map((seconds) => (
                        <Pressable
                          key={seconds}
                          onPress={() => updateConfig({ durationSeconds: seconds })}
                          style={[
                            styles.durationOption,
                            config.durationSeconds === seconds && styles.durationOptionActive,
                          ]}
                        >
                          <ThemedText
                            type="small"
                            style={
                              config.durationSeconds === seconds
                                ? { color: Colors.dark.primary }
                                : undefined
                            }
                          >
                            {formatDuration(seconds)}
                          </ThemedText>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                </View>

                {selectedExercise?.tracksDistance ? (
                  <View style={styles.configFieldFull}>
                    <ThemedText type="small" style={styles.configLabel}>
                      Target Distance
                    </ThemedText>
                    <View style={styles.distanceOptions}>
                      {[1000, 3000, 5000, 10000].map((meters) => (
                        <Pressable
                          key={meters}
                          onPress={() => updateConfig({ distanceMeters: meters })}
                          style={[
                            styles.distanceOption,
                            config.distanceMeters === meters && styles.distanceOptionActive,
                          ]}
                        >
                          <ThemedText
                            type="small"
                            style={
                              config.distanceMeters === meters
                                ? { color: Colors.dark.primary }
                                : undefined
                            }
                          >
                            {formatDistance(meters)}
                          </ThemedText>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}
              </>
            ) : (
              <>
                <View style={styles.configRow}>
                  <View style={styles.configField}>
                    <ThemedText type="small" style={styles.configLabel}>
                      Sets
                    </ThemedText>
                    <View style={styles.numberInput}>
                      <Pressable
                        onPress={() =>
                          updateConfig({ sets: Math.max(1, config.sets - 1) })
                        }
                        style={styles.numberButton}
                      >
                        <Feather name="minus" size={18} color={theme.text} />
                      </Pressable>
                      <ThemedText type="h4" style={styles.numberValue}>
                        {config.sets}
                      </ThemedText>
                      <Pressable
                        onPress={() => updateConfig({ sets: config.sets + 1 })}
                        style={styles.numberButton}
                      >
                        <Feather name="plus" size={18} color={theme.text} />
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.configField}>
                    <ThemedText type="small" style={styles.configLabel}>
                      Rep Range
                    </ThemedText>
                    <View style={styles.repRangeRow}>
                      <View style={styles.numberInputSmall}>
                        <Pressable
                          onPress={() =>
                            updateConfig({
                              repsMin: Math.max(1, config.repsMin - 1),
                            })
                          }
                          style={styles.numberButtonSmall}
                        >
                          <Feather name="minus" size={14} color={theme.text} />
                        </Pressable>
                        <ThemedText type="body" style={styles.numberValueSmall}>
                          {config.repsMin}
                        </ThemedText>
                        <Pressable
                          onPress={() =>
                            updateConfig({
                              repsMin: Math.min(config.repsMax, config.repsMin + 1),
                            })
                          }
                          style={styles.numberButtonSmall}
                        >
                          <Feather name="plus" size={14} color={theme.text} />
                        </Pressable>
                      </View>
                      <ThemedText type="body" style={styles.repRangeDash}>
                        -
                      </ThemedText>
                      <View style={styles.numberInputSmall}>
                        <Pressable
                          onPress={() =>
                            updateConfig({
                              repsMax: Math.max(config.repsMin, config.repsMax - 1),
                            })
                          }
                          style={styles.numberButtonSmall}
                        >
                          <Feather name="minus" size={14} color={theme.text} />
                        </Pressable>
                        <ThemedText type="body" style={styles.numberValueSmall}>
                          {config.repsMax}
                        </ThemedText>
                        <Pressable
                          onPress={() =>
                            updateConfig({ repsMax: config.repsMax + 1 })
                          }
                          style={styles.numberButtonSmall}
                        >
                          <Feather name="plus" size={14} color={theme.text} />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                </View>

                <View style={styles.configFieldFull}>
                  <ThemedText type="small" style={styles.configLabel}>
                    Rest (seconds)
                  </ThemedText>
                  <View style={styles.restOptions}>
                    {[60, 90, 120, 180].map((seconds) => (
                      <Pressable
                        key={seconds}
                        onPress={() => updateConfig({ restSeconds: seconds })}
                        style={[
                          styles.restOption,
                          config.restSeconds === seconds && styles.restOptionActive,
                        ]}
                      >
                        <ThemedText
                          type="small"
                          style={
                            config.restSeconds === seconds
                              ? { color: Colors.dark.primary }
                              : undefined
                          }
                        >
                          {seconds}s
                        </ThemedText>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </>
            )}

            <View style={styles.configFieldFull}>
              <ThemedText type="small" style={styles.configLabel}>
                Notes
              </ThemedText>
              <TextInput
                value={config.notes}
                onChangeText={(text) => updateConfig({ notes: text })}
                placeholder={config.isCardio ? "Add notes (e.g., 'zone 2 pace')" : "Add notes (e.g., 'use slow eccentric')"}
                placeholderTextColor={theme.textSecondary}
                style={[
                  styles.notesInput,
                  { color: theme.text, borderColor: theme.divider },
                ]}
              />
            </View>
          </View>

          <View style={[styles.libraryHeader, { backgroundColor: theme.backgroundRoot }]}>
            <ThemedText type="h4" style={styles.libraryTitle}>
              {mode === "edit" ? "Swap Exercise" : "Select Exercise"}
            </ThemedText>
            <View style={[styles.searchContainer, { borderColor: theme.divider }]}>
              <Feather name="search" size={18} color={theme.textSecondary} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search exercises..."
                placeholderTextColor={theme.textSecondary}
                style={[styles.searchInput, { color: theme.text }]}
              />
              {searchQuery ? (
                <Pressable onPress={() => setSearchQuery("")}>
                  <Feather name="x" size={18} color={theme.textSecondary} />
                </Pressable>
              ) : null}
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.muscleFilters}
            contentContainerStyle={styles.muscleFiltersContent}
          >
            {MUSCLE_GROUPS.map((muscle) => (
              <Pressable
                key={muscle}
                onPress={() => setSelectedMuscle(muscle)}
                style={[
                  styles.muscleChip,
                  selectedMuscle === muscle && styles.muscleChipActive,
                ]}
              >
                <ThemedText
                  type="small"
                  style={
                    selectedMuscle === muscle
                      ? { color: Colors.dark.primary }
                      : { color: theme.textSecondary }
                  }
                >
                  {muscle}
                </ThemedText>
              </Pressable>
            ))}
          </ScrollView>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.equipmentFilters}
            contentContainerStyle={styles.equipmentFiltersContent}
          >
            {EQUIPMENT_FILTERS.map((equipment) => (
              <Pressable
                key={equipment}
                onPress={() => setSelectedEquipment(equipment)}
                style={[
                  styles.equipmentChip,
                  selectedEquipment === equipment && styles.equipmentChipActive,
                ]}
              >
                <ThemedText
                  type="small"
                  style={
                    selectedEquipment === equipment
                      ? { color: Colors.dark.primary }
                      : { color: theme.textSecondary }
                  }
                >
                  {equipment}
                </ThemedText>
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.exerciseList}>
            {sortedExercises.map((exercise) => (
              <Pressable
                key={exercise.id}
                onPress={() => handleSelectExercise(exercise)}
                style={[
                  styles.exerciseItem,
                  { borderColor: theme.divider },
                  selectedExercise?.id === exercise.id && styles.exerciseItemSelected,
                ]}
              >
                <View style={styles.exerciseItemContent}>
                  <View style={styles.exerciseItemInfo}>
                    <ThemedText type="body" numberOfLines={1}>
                      {exercise.name}
                    </ThemedText>
                    <ThemedText
                      type="small"
                      style={{ color: theme.textSecondary }}
                    >
                      {exercise.muscleTarget}
                      {exercise.equipment ? ` • ${exercise.equipment}` : ""}
                    </ThemedText>
                  </View>
                  <View style={styles.exerciseItemActions}>
                    {favoriteIds.has(exercise.id) ? (
                      <Feather
                        name="heart"
                        size={16}
                        color={Colors.dark.danger}
                        style={styles.favoriteIcon}
                      />
                    ) : null}
                    {mode === "add" ? (
                      <View style={styles.addIconContainer}>
                        <Feather
                          name="plus"
                          size={20}
                          color={Colors.dark.primary}
                        />
                      </View>
                    ) : selectedExercise?.id === exercise.id ? (
                      <Feather
                        name="check-circle"
                        size={20}
                        color={Colors.dark.primary}
                      />
                    ) : null}
                  </View>
                </View>
              </Pressable>
            ))}
            {sortedExercises.length === 0 ? (
              <View style={styles.emptyState}>
                <Feather name="search" size={40} color={theme.textSecondary} />
                <ThemedText
                  type="body"
                  style={{ color: theme.textSecondary, marginTop: Spacing.md }}
                >
                  No exercises found
                </ThemedText>
              </View>
            ) : null}
          </View>
        </ScrollView>
      </ThemedView>

      <HIITConfigModal
        visible={showHIITModal}
        exerciseName={pendingHIITExercise?.name || ""}
        initialConfig={config.hiitConfig}
        onSave={handleHIITConfigSave}
        onClose={handleHIITModalClose}
      />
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
    width: 40,
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
  },
  headerSpacer: {
    width: 40,
  },
  saveButton: {
    padding: Spacing.xs,
    width: 40,
    alignItems: "flex-end",
  },
  content: {
    flex: 1,
  },
  configSection: {
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.divider,
  },
  hiitConfigSection: {
    marginBottom: Spacing.lg,
  },
  hiitPreviewCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.dark.warning + "40",
  },
  hiitPreviewContent: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  hiitPreviewText: {
    marginLeft: Spacing.sm,
    flex: 1,
  },
  hiitEditButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  hiitConfigButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.dark.warning + "40",
  },
  selectedExerciseHeader: {
    marginBottom: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.divider,
  },
  configRow: {
    flexDirection: "row",
    gap: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  configField: {
    flex: 1,
  },
  configFieldFull: {
    width: "100%",
  },
  configLabel: {
    marginBottom: Spacing.sm,
    color: Colors.dark.textSecondary,
  },
  numberInput: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm,
  },
  numberButton: {
    padding: Spacing.sm,
  },
  numberValue: {
    minWidth: 40,
    textAlign: "center",
  },
  numberInputSmall: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.sm,
    paddingVertical: Spacing.xs,
  },
  numberButtonSmall: {
    padding: Spacing.xs,
  },
  numberValueSmall: {
    minWidth: 28,
    textAlign: "center",
  },
  repRangeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
  },
  repRangeDash: {
    marginHorizontal: Spacing.xs,
  },
  restOptions: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  restOption: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: "transparent",
  },
  restOptionActive: {
    borderColor: Colors.dark.primary,
    backgroundColor: Colors.dark.primary + "20",
  },
  exerciseHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardioTag: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.dark.danger + "20",
    borderRadius: BorderRadius.sm,
  },
  durationOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  durationOption: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: "transparent",
  },
  durationOptionActive: {
    borderColor: Colors.dark.primary,
    backgroundColor: Colors.dark.primary + "20",
  },
  distanceOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  distanceOption: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: "transparent",
  },
  distanceOptionActive: {
    borderColor: Colors.dark.primary,
    backgroundColor: Colors.dark.primary + "20",
  },
  notesInput: {
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.md,
    fontSize: Typography.body.fontSize,
    minHeight: 44,
  },
  libraryHeader: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  libraryTitle: {
    marginBottom: Spacing.md,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    height: 44,
    fontSize: Typography.body.fontSize,
  },
  muscleFilters: {
    maxHeight: 44,
    marginBottom: Spacing.md,
  },
  muscleFiltersContent: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  muscleChip: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: "transparent",
  },
  muscleChipActive: {
    borderColor: Colors.dark.primary,
    backgroundColor: Colors.dark.primary + "20",
  },
  equipmentFilters: {
    maxHeight: 44,
    marginBottom: Spacing.md,
  },
  equipmentFiltersContent: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  equipmentChip: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: "transparent",
  },
  equipmentChipActive: {
    borderColor: Colors.dark.primary,
    backgroundColor: Colors.dark.primary + "20",
  },
  exerciseList: {
    paddingHorizontal: Spacing.lg,
  },
  exerciseItem: {
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginBottom: Spacing.sm,
    overflow: "hidden",
  },
  exerciseItemSelected: {
    borderColor: Colors.dark.primary,
    backgroundColor: Colors.dark.primary + "10",
  },
  exerciseItemContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: Spacing.md,
  },
  exerciseItemInfo: {
    flex: 1,
    marginRight: Spacing.md,
  },
  exerciseItemActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  favoriteIcon: {
    marginRight: Spacing.xs,
  },
  addIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.dark.primary + "20",
    justifyContent: "center",
    alignItems: "center",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing["3xl"],
  },
});
