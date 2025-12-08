import React, { useState, useCallback, useEffect } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  Modal,
  FlatList,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { Feather } from "@expo/vector-icons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { RootStackParamList, TemplateType } from "@/navigation/RootStackNavigator";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  runOnJS,
} from "react-native-reanimated";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { apiRequest, getApiUrl } from "@/lib/query-client";
import { Spacing, Colors, BorderRadius, Typography } from "@/constants/theme";
import type { Exercise } from "@shared/schema";

interface WorkoutDay {
  id: string;
  name: string;
  exercises: RoutineExercise[];
}

interface RoutineExercise {
  id: string;
  exerciseId: string;
  exerciseName: string;
  muscleTarget: string;
  sets: number;
  repsMin: number;
  repsMax: number;
  restSeconds: number;
  rpeTarget: number | null;
  notes: string;
  supersetGroupId: string | null;
  isSelected: boolean;
}

const DEFAULT_SETS = 3;
const DEFAULT_REPS_MIN = 8;
const DEFAULT_REPS_MAX = 12;
const DEFAULT_REST = 90;
const DEFAULT_RPE = 7;

const SUPERSET_COLORS = [
  Colors.dark.primary,
  "#FF6B6B",
  "#4ECDC4",
  "#FFE66D",
  "#95E1D3",
];

interface TemplateDayConfig {
  name: string;
  targetMuscles?: string[];
  specificExercises?: string[];
}

interface TemplateConfig {
  name: string;
  days: TemplateDayConfig[];
}

const TEMPLATE_STRUCTURES: Record<TemplateType, TemplateConfig> = {
  ppl: {
    name: 'Push Pull Legs',
    days: [
      { name: 'Push Day', targetMuscles: ['chest', 'shoulders', 'triceps'] },
      { name: 'Pull Day', targetMuscles: ['back', 'biceps'] },
      { name: 'Leg Day', targetMuscles: ['quadriceps', 'hamstrings', 'glutes', 'calves'] },
      { name: 'Push Day 2', targetMuscles: ['chest', 'shoulders', 'triceps'] },
      { name: 'Pull Day 2', targetMuscles: ['back', 'biceps'] },
      { name: 'Leg Day 2', targetMuscles: ['quadriceps', 'hamstrings', 'glutes', 'calves'] },
    ]
  },
  upper_lower: {
    name: 'Upper Lower',
    days: [
      { name: 'Upper A', targetMuscles: ['chest', 'back', 'shoulders', 'biceps', 'triceps'] },
      { name: 'Lower A', targetMuscles: ['quadriceps', 'hamstrings', 'glutes', 'calves'] },
      { name: 'Upper B', targetMuscles: ['chest', 'back', 'shoulders', 'biceps', 'triceps'] },
      { name: 'Lower B', targetMuscles: ['quadriceps', 'hamstrings', 'glutes', 'calves'] },
    ]
  },
  full_body: {
    name: 'Full Body',
    days: [
      { name: 'Full Body A', targetMuscles: ['chest', 'back', 'quadriceps', 'shoulders', 'core'] },
      { name: 'Full Body B', targetMuscles: ['back', 'hamstrings', 'chest', 'biceps', 'triceps'] },
      { name: 'Full Body C', targetMuscles: ['quadriceps', 'glutes', 'shoulders', 'core', 'calves'] },
    ]
  },
  strength_5x5: {
    name: 'StrongLifts 5x5',
    days: [
      { name: 'Workout A', specificExercises: ['Barbell Squat', 'Barbell Bench Press', 'Barbell Row'] },
      { name: 'Workout B', specificExercises: ['Barbell Squat', 'Overhead Press', 'Deadlift'] },
    ]
  }
};

export default function ManualRoutineBuilderScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'ManualRoutineBuilder'>>();
  const { user } = useAuth();
  const { theme } = useTheme();
  const queryClient = useQueryClient();

  const templateType = route.params?.template;

  const [routineName, setRoutineName] = useState("");
  const [routineNotes, setRoutineNotes] = useState("");
  const [days, setDays] = useState<WorkoutDay[]>([
    { id: "day-1", name: "Day 1", exercises: [] },
  ]);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [exercisePickerVisible, setExercisePickerVisible] = useState(false);
  const [exerciseConfigVisible, setExerciseConfigVisible] = useState(false);
  const [selectedExercise, setSelectedExercise] = useState<RoutineExercise | null>(null);
  const [substitutionMode, setSubstitutionMode] = useState(false);
  const [exerciseToReplace, setExerciseToReplace] = useState<RoutineExercise | null>(null);
  const [templateApplied, setTemplateApplied] = useState(false);

  const { data: exercises = [] } = useQuery<Exercise[]>({
    queryKey: ["/api/exercises"],
  });

  const { data: favorites = [] } = useQuery<{ id: string; exerciseId: string }[]>({
    queryKey: ["/api/favorites", user?.id],
    enabled: !!user?.id,
  });

  const applyTemplate = useCallback((template: TemplateType) => {
    const config = TEMPLATE_STRUCTURES[template];
    if (!config || exercises.length === 0) return;

    const favoriteExercises = exercises.filter(ex => 
      favorites.some(f => f.exerciseId === ex.id)
    );

    const findExerciseForMuscle = (muscle: string, usedIds: Set<string>): Exercise | null => {
      const favorite = favoriteExercises.find(
        ex => ex.muscleTarget.toLowerCase() === muscle.toLowerCase() && !usedIds.has(ex.id)
      );
      if (favorite) return favorite;
      
      const any = exercises.find(
        ex => ex.muscleTarget.toLowerCase() === muscle.toLowerCase() && !usedIds.has(ex.id)
      );
      return any || null;
    };

    const findExerciseByName = (name: string): Exercise | null => {
      return exercises.find(ex => 
        ex.name.toLowerCase().includes(name.toLowerCase())
      ) || null;
    };

    const newDays: WorkoutDay[] = config.days.map((dayConfig, index) => {
      const usedIds = new Set<string>();
      let dayExercises: RoutineExercise[] = [];

      if (dayConfig.specificExercises) {
        dayExercises = dayConfig.specificExercises
          .map(name => findExerciseByName(name))
          .filter((ex): ex is Exercise => ex !== null)
          .map((ex, exIndex) => {
            usedIds.add(ex.id);
            const is5x5 = template === 'strength_5x5';
            return {
              id: `ex-${Date.now()}-${index}-${exIndex}`,
              exerciseId: ex.id,
              exerciseName: ex.name,
              muscleTarget: ex.muscleTarget,
              sets: is5x5 ? 5 : DEFAULT_SETS,
              repsMin: is5x5 ? 5 : DEFAULT_REPS_MIN,
              repsMax: is5x5 ? 5 : DEFAULT_REPS_MAX,
              restSeconds: is5x5 ? 180 : DEFAULT_REST,
              rpeTarget: null,
              notes: "",
              supersetGroupId: null,
              isSelected: false,
            };
          });
      } else if (dayConfig.targetMuscles) {
        dayExercises = dayConfig.targetMuscles
          .map(muscle => findExerciseForMuscle(muscle, usedIds))
          .filter((ex): ex is Exercise => ex !== null)
          .map((ex, exIndex) => {
            usedIds.add(ex.id);
            return {
              id: `ex-${Date.now()}-${index}-${exIndex}`,
              exerciseId: ex.id,
              exerciseName: ex.name,
              muscleTarget: ex.muscleTarget,
              sets: DEFAULT_SETS,
              repsMin: DEFAULT_REPS_MIN,
              repsMax: DEFAULT_REPS_MAX,
              restSeconds: DEFAULT_REST,
              rpeTarget: null,
              notes: "",
              supersetGroupId: null,
              isSelected: false,
            };
          });
      }

      return {
        id: `day-${Date.now()}-${index}`,
        name: dayConfig.name,
        exercises: dayExercises,
      };
    });

    setRoutineName(config.name);
    setDays(newDays);
    setSelectedDayIndex(0);
    setTemplateApplied(true);
  }, [exercises, favorites]);

  useEffect(() => {
    if (templateType && exercises.length > 0 && !templateApplied) {
      applyTemplate(templateType);
    }
  }, [templateType, exercises, templateApplied, applyTemplate]);

  const favoriteExerciseIds = new Set(favorites.map((f) => f.exerciseId));

  const saveRoutineMutation = useMutation({
    mutationFn: async (data: { name: string; notes: string; days: WorkoutDay[] }) => {
      const url = new URL("/api/routines", getApiUrl());
      return fetch(url.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user?.id,
          name: data.name,
          notes: data.notes,
          schedule: data.days.map((d) => d.name),
          exercises: data.days.flatMap((day, dayIndex) =>
            day.exercises.map((ex, exIndex) => ({
              dayIndex,
              exerciseId: ex.exerciseId,
              sets: ex.sets,
              repsMin: ex.repsMin,
              repsMax: ex.repsMax,
              restSeconds: ex.restSeconds,
              rpeTarget: ex.rpeTarget,
              supersetGroupId: ex.supersetGroupId,
              notes: ex.notes,
              order: exIndex,
            }))
          ),
        }),
      }).then(res => res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/routines"] });
      navigation.goBack();
    },
  });

  const addDay = () => {
    const newDay: WorkoutDay = {
      id: `day-${Date.now()}`,
      name: `Day ${days.length + 1}`,
      exercises: [],
    };
    setDays([...days, newDay]);
    setSelectedDayIndex(days.length);
  };

  const removeDay = (index: number) => {
    if (days.length <= 1) return;
    const newDays = days.filter((_, i) => i !== index);
    setDays(newDays);
    if (selectedDayIndex >= newDays.length) {
      setSelectedDayIndex(newDays.length - 1);
    }
  };

  const updateDayName = (index: number, name: string) => {
    const newDays = [...days];
    newDays[index] = { ...newDays[index], name };
    setDays(newDays);
  };

  const addExerciseToDay = (exercise: Exercise) => {
    const newExercise: RoutineExercise = {
      id: `ex-${Date.now()}`,
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      muscleTarget: exercise.muscleTarget,
      sets: DEFAULT_SETS,
      repsMin: DEFAULT_REPS_MIN,
      repsMax: DEFAULT_REPS_MAX,
      restSeconds: DEFAULT_REST,
      rpeTarget: null,
      notes: "",
      supersetGroupId: null,
      isSelected: false,
    };

    if (substitutionMode && exerciseToReplace) {
      const newDays = [...days];
      const dayExercises = newDays[selectedDayIndex].exercises;
      const replaceIndex = dayExercises.findIndex((e) => e.id === exerciseToReplace.id);
      if (replaceIndex !== -1) {
        dayExercises[replaceIndex] = { ...newExercise, id: exerciseToReplace.id };
      }
      setDays(newDays);
      setSubstitutionMode(false);
      setExerciseToReplace(null);
    } else {
      const newDays = [...days];
      newDays[selectedDayIndex].exercises.push(newExercise);
      setDays(newDays);
    }
    setExercisePickerVisible(false);
  };

  const removeExercise = (exerciseId: string) => {
    const newDays = [...days];
    newDays[selectedDayIndex].exercises = newDays[selectedDayIndex].exercises.filter(
      (e) => e.id !== exerciseId
    );
    setDays(newDays);
  };

  const openExerciseConfig = (exercise: RoutineExercise) => {
    setSelectedExercise(exercise);
    setExerciseConfigVisible(true);
  };

  const updateExerciseConfig = (updates: Partial<RoutineExercise>) => {
    if (!selectedExercise) return;
    const newDays = [...days];
    const exerciseIndex = newDays[selectedDayIndex].exercises.findIndex(
      (e) => e.id === selectedExercise.id
    );
    if (exerciseIndex !== -1) {
      newDays[selectedDayIndex].exercises[exerciseIndex] = {
        ...newDays[selectedDayIndex].exercises[exerciseIndex],
        ...updates,
      };
      setDays(newDays);
      setSelectedExercise({
        ...selectedExercise,
        ...updates,
      });
    }
  };

  const startSubstitution = (exercise: RoutineExercise) => {
    setExerciseToReplace(exercise);
    setSubstitutionMode(true);
    setExercisePickerVisible(true);
  };

  const moveExercise = useCallback(
    (fromIndex: number, toIndex: number) => {
      const newDays = [...days];
      const exercises = [...newDays[selectedDayIndex].exercises];
      const [moved] = exercises.splice(fromIndex, 1);
      exercises.splice(toIndex, 0, moved);
      newDays[selectedDayIndex].exercises = exercises;
      setDays(newDays);
    },
    [days, selectedDayIndex]
  );

  const toggleExerciseSelection = (exerciseId: string) => {
    setDays(prevDays => {
      const newDays = prevDays.map((day, i) => {
        if (i !== selectedDayIndex) return day;
        return {
          ...day,
          exercises: day.exercises.map((ex) =>
            ex.id === exerciseId ? { ...ex, isSelected: !ex.isSelected } : ex
          ),
        };
      });
      return newDays;
    });
  };

  const currentDay = days[selectedDayIndex];
  const selectedExercises = currentDay?.exercises.filter((e) => e.isSelected) || [];

  const createSuperset = () => {
    if (selectedExercises.length < 2) return;
    const supersetId = `superset-${Date.now()}`;
    const newDays = [...days];
    newDays[selectedDayIndex].exercises = newDays[selectedDayIndex].exercises.map((e) => ({
      ...e,
      supersetGroupId: e.isSelected ? supersetId : e.supersetGroupId,
      isSelected: false,
    }));
    setDays(newDays);
  };

  const removeSupersetGroup = (supersetGroupId: string) => {
    const newDays = [...days];
    newDays[selectedDayIndex].exercises = newDays[selectedDayIndex].exercises.map((e) => ({
      ...e,
      supersetGroupId: e.supersetGroupId === supersetGroupId ? null : e.supersetGroupId,
    }));
    setDays(newDays);
  };

  const getSupersetColor = (supersetGroupId: string | null): string | undefined => {
    if (!supersetGroupId) return undefined;
    const supersetIds = [...new Set(currentDay?.exercises.map((e) => e.supersetGroupId).filter(Boolean))];
    const index = supersetIds.indexOf(supersetGroupId);
    return SUPERSET_COLORS[index % SUPERSET_COLORS.length];
  };

  const handleSave = () => {
    if (!routineName.trim()) return;
    saveRoutineMutation.mutate({
      name: routineName,
      notes: routineNotes,
      days,
    });
  };

  const getSimilarExercises = (muscleTarget: string) => {
    return exercises.filter((e) => e.muscleTarget === muscleTarget);
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemedView style={styles.container}>
        <View
          style={[
            styles.header,
            { paddingTop: insets.top + Spacing.md },
          ]}
        >
          <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
            <Feather name="x" size={24} color={theme.text} />
          </Pressable>
          <ThemedText type="h3">Build Routine</ThemedText>
          <Pressable
            onPress={handleSave}
            disabled={!routineName.trim() || saveRoutineMutation.isPending}
            style={[
              styles.saveButton,
              (!routineName.trim() || saveRoutineMutation.isPending) && styles.saveButtonDisabled,
            ]}
          >
            <ThemedText
              type="body"
              style={[
                styles.saveText,
                (!routineName.trim() || saveRoutineMutation.isPending) && styles.saveTextDisabled,
              ]}
            >
              Save
            </ThemedText>
          </Pressable>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + Spacing.xl },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.inputSection}>
            <ThemedText type="small" style={styles.label}>
              Program Name
            </ThemedText>
            <TextInput
              value={routineName}
              onChangeText={setRoutineName}
              placeholder="e.g., Push Pull Legs"
              placeholderTextColor={theme.textSecondary}
              style={[styles.textInput, { color: theme.text, borderColor: theme.divider }]}
            />
          </View>

          <View style={styles.inputSection}>
            <ThemedText type="small" style={styles.label}>
              Notes (optional)
            </ThemedText>
            <TextInput
              value={routineNotes}
              onChangeText={setRoutineNotes}
              placeholder="Add any notes about this program..."
              placeholderTextColor={theme.textSecondary}
              multiline
              numberOfLines={3}
              style={[
                styles.textInput,
                styles.notesInput,
                { color: theme.text, borderColor: theme.divider },
              ]}
            />
          </View>

          <View style={styles.daysSection}>
            <View style={styles.daysSectionHeader}>
              <ThemedText type="h4">Workout Days</ThemedText>
              <Pressable onPress={addDay} style={styles.addDayButton}>
                <Feather name="plus" size={20} color={Colors.dark.primary} />
                <ThemedText type="small" style={{ color: Colors.dark.primary }}>
                  Add Day
                </ThemedText>
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.dayTabs}
              contentContainerStyle={styles.dayTabsContent}
            >
              {days.map((day, index) => (
                <Pressable
                  key={day.id}
                  onPress={() => setSelectedDayIndex(index)}
                  style={[
                    styles.dayTab,
                    selectedDayIndex === index && styles.dayTabActive,
                  ]}
                >
                  <View style={styles.dayTabContent}>
                    <TextInput
                      value={day.name}
                      onChangeText={(text) => updateDayName(index, text)}
                      style={[
                        styles.dayTabText,
                        { color: selectedDayIndex === index ? Colors.dark.primary : theme.textSecondary },
                      ]}
                      selectTextOnFocus
                    />
                    <ThemedText 
                      type="small" 
                      style={[
                        styles.dayTabCount,
                        { color: selectedDayIndex === index ? Colors.dark.primary : theme.textSecondary }
                      ]}
                    >
                      {day.exercises.length} {day.exercises.length === 1 ? 'exercise' : 'exercises'}
                    </ThemedText>
                  </View>
                  {days.length > 1 ? (
                    <Pressable
                      onPress={() => removeDay(index)}
                      hitSlop={8}
                      style={styles.removeDayButton}
                    >
                      <Feather name="x" size={14} color={theme.textSecondary} />
                    </Pressable>
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <View style={styles.exercisesSection}>
            <View style={styles.exercisesSectionHeader}>
              <ThemedText type="h4">{currentDay?.name} Exercises</ThemedText>
              <ThemedText type="small" style={styles.exerciseCount}>
                {currentDay?.exercises.length || 0} exercises
              </ThemedText>
            </View>

            {currentDay?.exercises.length === 0 ? (
              <Card elevation={1} style={styles.emptyExercises}>
                <View style={styles.emptyContent}>
                  <Feather name="plus-circle" size={32} color={theme.textSecondary} />
                  <ThemedText type="body" style={styles.emptyText}>
                    No exercises yet
                  </ThemedText>
                  <Pressable
                    onPress={() => setExercisePickerVisible(true)}
                    style={styles.addFirstExerciseButton}
                  >
                    <ThemedText type="body" style={{ color: Colors.dark.primary }}>
                      Add Exercise
                    </ThemedText>
                  </Pressable>
                </View>
              </Card>
            ) : (
              <View style={styles.exercisesList}>
                {selectedExercises.length >= 2 ? (
                  <Pressable onPress={createSuperset} style={styles.createSupersetButton}>
                    <Feather name="layers" size={16} color={Colors.dark.primary} />
                    <ThemedText type="small" style={{ color: Colors.dark.primary }}>
                      Create Superset ({selectedExercises.length} selected)
                    </ThemedText>
                  </Pressable>
                ) : null}
                {currentDay?.exercises.map((exercise, index) => (
                  <DraggableExerciseCard
                    key={exercise.id}
                    exercise={exercise}
                    index={index}
                    onPress={() => openExerciseConfig(exercise)}
                    onRemove={() => removeExercise(exercise.id)}
                    onSubstitute={() => startSubstitution(exercise)}
                    onMove={moveExercise}
                    onToggleSelect={() => toggleExerciseSelection(exercise.id)}
                    totalCount={currentDay.exercises.length}
                    supersetColor={getSupersetColor(exercise.supersetGroupId)}
                  />
                ))}
                <Pressable
                  onPress={() => setExercisePickerVisible(true)}
                  style={styles.addExerciseButton}
                >
                  <Feather name="plus" size={20} color={Colors.dark.primary} />
                  <ThemedText type="body" style={{ color: Colors.dark.primary }}>
                    Add Exercise
                  </ThemedText>
                </Pressable>
              </View>
            )}
          </View>
        </ScrollView>

        <ExercisePickerModal
          visible={exercisePickerVisible}
          onClose={() => {
            setExercisePickerVisible(false);
            setSubstitutionMode(false);
            setExerciseToReplace(null);
          }}
          exercises={
            substitutionMode && exerciseToReplace
              ? getSimilarExercises(exerciseToReplace.muscleTarget)
              : exercises
          }
          favoriteIds={favoriteExerciseIds}
          onSelect={addExerciseToDay}
          title={substitutionMode ? "Substitute Exercise" : "Add Exercise"}
          subtitle={
            substitutionMode && exerciseToReplace
              ? `Showing ${exerciseToReplace.muscleTarget} exercises`
              : undefined
          }
        />

        <ExerciseConfigModal
          visible={exerciseConfigVisible}
          onClose={() => setExerciseConfigVisible(false)}
          exercise={selectedExercise}
          onUpdate={updateExerciseConfig}
        />
      </ThemedView>
    </GestureHandlerRootView>
  );
}

interface DraggableExerciseCardProps {
  exercise: RoutineExercise;
  index: number;
  onPress: () => void;
  onRemove: () => void;
  onSubstitute: () => void;
  onMove: (from: number, to: number) => void;
  onToggleSelect: () => void;
  totalCount: number;
  supersetColor?: string;
}

function DraggableExerciseCard({
  exercise,
  index,
  onPress,
  onRemove,
  onSubstitute,
  onMove,
  onToggleSelect,
  totalCount,
  supersetColor,
}: DraggableExerciseCardProps) {
  const { theme } = useTheme();

  return (
    <View style={styles.exerciseCard}>
      {supersetColor ? (
        <View style={[styles.supersetIndicator, { backgroundColor: supersetColor }]} />
      ) : null}
      <View style={styles.exerciseCardContent}>
        <Pressable
          onPress={onToggleSelect}
          style={styles.checkboxContainer}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: exercise.isSelected }}
          testID={`exercise-checkbox-${index}`}
        >
          <View
            style={[
              styles.checkboxButton,
              exercise.isSelected && styles.checkboxButtonSelected,
            ]}
          >
            {exercise.isSelected ? (
              <Feather name="check" size={16} color={Colors.dark.primary} />
            ) : null}
          </View>
        </Pressable>
        <View style={styles.exerciseOrderButtons}>
          <Pressable
            onPress={() => index > 0 && onMove(index, index - 1)}
            disabled={index === 0}
            style={[styles.orderButton, index === 0 && styles.orderButtonDisabled]}
          >
            <Feather
              name="chevron-up"
              size={16}
              color={index === 0 ? theme.textSecondary : theme.text}
            />
          </Pressable>
          <ThemedText type="small" style={styles.orderNumber}>
            {index + 1}
          </ThemedText>
          <Pressable
            onPress={() => index < totalCount - 1 && onMove(index, index + 1)}
            disabled={index === totalCount - 1}
            style={[styles.orderButton, index === totalCount - 1 && styles.orderButtonDisabled]}
          >
            <Feather
              name="chevron-down"
              size={16}
              color={index === totalCount - 1 ? theme.textSecondary : theme.text}
            />
          </Pressable>
        </View>

        <Pressable onPress={onPress} style={styles.exerciseInfo}>
          <ThemedText type="body" numberOfLines={1}>
            {exercise.exerciseName}
          </ThemedText>
          <ThemedText type="small" style={styles.exerciseMeta}>
            {exercise.sets} sets x {exercise.repsMin}-{exercise.repsMax} reps | {exercise.restSeconds}s rest{exercise.rpeTarget ? ` | RPE ${exercise.rpeTarget}` : ""}
          </ThemedText>
          {exercise.notes ? (
            <ThemedText type="small" style={styles.exerciseNotes} numberOfLines={1}>
              {exercise.notes}
            </ThemedText>
          ) : null}
        </Pressable>

        <View style={styles.exerciseActions}>
          <Pressable onPress={onSubstitute} style={styles.actionButton} hitSlop={8}>
            <Feather name="refresh-cw" size={16} color={Colors.dark.info} />
          </Pressable>
          <Pressable onPress={onRemove} style={styles.actionButton} hitSlop={8}>
            <Feather name="trash-2" size={16} color={Colors.dark.danger} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

interface ExercisePickerModalProps {
  visible: boolean;
  onClose: () => void;
  exercises: Exercise[];
  favoriteIds: Set<string>;
  onSelect: (exercise: Exercise) => void;
  title: string;
  subtitle?: string;
}

function ExercisePickerModal({
  visible,
  onClose,
  exercises,
  favoriteIds,
  onSelect,
  title,
  subtitle,
}: ExercisePickerModalProps) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const [search, setSearch] = useState("");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  const filteredExercises = exercises.filter((ex) => {
    const matchesSearch =
      search === "" ||
      ex.name.toLowerCase().includes(search.toLowerCase()) ||
      ex.muscleTarget.toLowerCase().includes(search.toLowerCase());
    const matchesFavorites = !showFavoritesOnly || favoriteIds.has(ex.id);
    return matchesSearch && matchesFavorites;
  });

  const groupedExercises = filteredExercises.reduce(
    (acc, ex) => {
      if (!acc[ex.muscleTarget]) {
        acc[ex.muscleTarget] = [];
      }
      acc[ex.muscleTarget].push(ex);
      return acc;
    },
    {} as Record<string, Exercise[]>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <ThemedView style={[styles.modalContainer, { paddingTop: insets.top }]}>
        <View style={styles.modalHeader}>
          <View>
            <ThemedText type="h3">{title}</ThemedText>
            {subtitle ? (
              <ThemedText type="small" style={styles.modalSubtitle}>
                {subtitle}
              </ThemedText>
            ) : null}
          </View>
          <Pressable onPress={onClose}>
            <Feather name="x" size={24} color={theme.text} />
          </Pressable>
        </View>

        <View style={styles.searchContainer}>
          <Feather name="search" size={18} color={theme.textSecondary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search exercises..."
            placeholderTextColor={theme.textSecondary}
            style={[styles.searchInput, { color: theme.text }]}
          />
        </View>

        <View style={styles.filterRow}>
          <Pressable
            onPress={() => setShowFavoritesOnly(!showFavoritesOnly)}
            style={[styles.filterButton, showFavoritesOnly && styles.filterButtonActive]}
          >
            <Feather
              name="heart"
              size={14}
              color={showFavoritesOnly ? Colors.dark.primary : theme.textSecondary}
            />
            <ThemedText
              type="small"
              style={showFavoritesOnly ? { color: Colors.dark.primary } : undefined}
            >
              Favorites ({favoriteIds.size})
            </ThemedText>
          </Pressable>
        </View>

        <ScrollView
          style={styles.exerciseList}
          contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xl }}
        >
          {Object.entries(groupedExercises).map(([muscle, exs]) => (
            <View key={muscle} style={styles.muscleGroup}>
              <ThemedText type="small" style={styles.muscleGroupTitle}>
                {muscle.toUpperCase()}
              </ThemedText>
              {exs.map((ex) => (
                <Pressable
                  key={ex.id}
                  onPress={() => onSelect(ex)}
                  style={styles.exercisePickerItem}
                >
                  <View style={styles.exercisePickerInfo}>
                    <ThemedText type="body">{ex.name}</ThemedText>
                    <ThemedText type="small" style={{ opacity: 0.7 }}>
                      {ex.equipment}
                    </ThemedText>
                  </View>
                  {favoriteIds.has(ex.id) ? (
                    <Feather name="heart" size={16} color={Colors.dark.primary} />
                  ) : null}
                </Pressable>
              ))}
            </View>
          ))}
        </ScrollView>
      </ThemedView>
    </Modal>
  );
}

interface ExerciseConfigModalProps {
  visible: boolean;
  onClose: () => void;
  exercise: RoutineExercise | null;
  onUpdate: (updates: Partial<RoutineExercise>) => void;
}

function ExerciseConfigModal({
  visible,
  onClose,
  exercise,
  onUpdate,
}: ExerciseConfigModalProps) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();

  if (!exercise) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <ThemedView style={[styles.modalContainer, { paddingTop: insets.top }]}>
        <View style={styles.modalHeader}>
          <ThemedText type="h3">Configure Exercise</ThemedText>
          <Pressable onPress={onClose}>
            <Feather name="x" size={24} color={theme.text} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.configContent}
          contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xl }}
        >
          <ThemedText type="h4" style={styles.configExerciseName}>
            {exercise.exerciseName}
          </ThemedText>

          <View style={styles.configRow}>
            <View style={styles.configField}>
              <ThemedText type="small" style={styles.configLabel}>
                Sets
              </ThemedText>
              <View style={styles.numberInput}>
                <Pressable
                  onPress={() => onUpdate({ sets: Math.max(1, exercise.sets - 1) })}
                  style={styles.numberButton}
                >
                  <Feather name="minus" size={18} color={theme.text} />
                </Pressable>
                <ThemedText type="h4" style={styles.numberValue}>
                  {exercise.sets}
                </ThemedText>
                <Pressable
                  onPress={() => onUpdate({ sets: exercise.sets + 1 })}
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
                <View style={styles.numberInput}>
                  <Pressable
                    onPress={() => onUpdate({ repsMin: Math.max(1, exercise.repsMin - 1) })}
                    style={styles.numberButton}
                  >
                    <Feather name="minus" size={14} color={theme.text} />
                  </Pressable>
                  <ThemedText type="body" style={styles.numberValue}>
                    {exercise.repsMin}
                  </ThemedText>
                  <Pressable
                    onPress={() => onUpdate({ repsMin: Math.min(exercise.repsMax, exercise.repsMin + 1) })}
                    style={styles.numberButton}
                  >
                    <Feather name="plus" size={14} color={theme.text} />
                  </Pressable>
                </View>
                <ThemedText type="body">-</ThemedText>
                <View style={styles.numberInput}>
                  <Pressable
                    onPress={() => onUpdate({ repsMax: Math.max(exercise.repsMin, exercise.repsMax - 1) })}
                    style={styles.numberButton}
                  >
                    <Feather name="minus" size={14} color={theme.text} />
                  </Pressable>
                  <ThemedText type="body" style={styles.numberValue}>
                    {exercise.repsMax}
                  </ThemedText>
                  <Pressable
                    onPress={() => onUpdate({ repsMax: exercise.repsMax + 1 })}
                    style={styles.numberButton}
                  >
                    <Feather name="plus" size={14} color={theme.text} />
                  </Pressable>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.configRow}>
            <View style={styles.configField}>
              <ThemedText type="small" style={styles.configLabel}>
                Rest (seconds)
              </ThemedText>
              <View style={styles.restOptions}>
                {[60, 90, 120, 180].map((seconds) => (
                  <Pressable
                    key={seconds}
                    onPress={() => onUpdate({ restSeconds: seconds })}
                    style={[
                      styles.restOption,
                      exercise.restSeconds === seconds && styles.restOptionActive,
                    ]}
                  >
                    <ThemedText
                      type="small"
                      style={
                        exercise.restSeconds === seconds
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

            <View style={styles.configField}>
              <ThemedText type="small" style={styles.configLabel}>
                RPE Target
              </ThemedText>
              <View style={styles.rpeOptions}>
                {[6, 7, 8, 9, 10].map((rpe) => (
                  <Pressable
                    key={rpe}
                    onPress={() => onUpdate({ rpeTarget: exercise.rpeTarget === rpe ? null : rpe })}
                    style={[
                      styles.rpeOption,
                      exercise.rpeTarget === rpe && styles.rpeOptionActive,
                    ]}
                  >
                    <ThemedText
                      type="small"
                      style={
                        exercise.rpeTarget === rpe
                          ? { color: Colors.dark.primary }
                          : undefined
                      }
                    >
                      {rpe}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>

          <View style={styles.configField}>
            <ThemedText type="small" style={styles.configLabel}>
              Notes
            </ThemedText>
            <TextInput
              value={exercise.notes}
              onChangeText={(text) => onUpdate({ notes: text })}
              placeholder="Add notes (e.g., 'use slow eccentric')"
              placeholderTextColor={theme.textSecondary}
              multiline
              numberOfLines={3}
              style={[
                styles.configTextInput,
                styles.configNotesInput,
                { color: theme.text, borderColor: theme.divider },
              ]}
            />
          </View>
        </ScrollView>
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  backButton: {
    padding: Spacing.xs,
  },
  saveButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  saveButtonDisabled: {
    opacity: 0.4,
  },
  saveText: {
    color: Colors.dark.primary,
    fontWeight: "600",
  },
  saveTextDisabled: {
    color: Colors.dark.textSecondary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
  },
  inputSection: {
    marginBottom: Spacing.lg,
  },
  label: {
    marginBottom: Spacing.xs,
    opacity: 0.7,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    fontSize: Typography.body.fontSize,
  },
  notesInput: {
    height: 80,
    textAlignVertical: "top",
  },
  daysSection: {
    marginBottom: Spacing.xl,
  },
  daysSectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  addDayButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  dayTabs: {
    marginHorizontal: -Spacing.lg,
  },
  dayTabsContent: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  dayTab: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.dark.backgroundSecondary,
    gap: Spacing.xs,
  },
  dayTabActive: {
    backgroundColor: Colors.dark.primary + "20",
    borderWidth: 1,
    borderColor: Colors.dark.primary,
  },
  dayTabContent: {
    flexDirection: "column",
  },
  dayTabCount: {
    fontSize: 10,
    opacity: 0.7,
  },
  dayTabText: {
    fontSize: Typography.small.fontSize,
    fontWeight: "500",
    minWidth: 60,
  },
  removeDayButton: {
    marginLeft: Spacing.xs,
  },
  exercisesSection: {
    flex: 1,
  },
  exercisesSectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  exerciseCount: {
    opacity: 0.6,
  },
  emptyExercises: {
    alignItems: "center",
    paddingVertical: Spacing["2xl"],
  },
  emptyContent: {
    alignItems: "center",
    gap: Spacing.md,
  },
  emptyText: {
    opacity: 0.7,
  },
  addFirstExerciseButton: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.dark.primary,
  },
  exercisesList: {
    gap: Spacing.sm,
  },
  exerciseCard: {
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  exerciseCardContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  exerciseOrderButtons: {
    alignItems: "center",
    marginRight: Spacing.md,
  },
  orderButton: {
    padding: Spacing.xs,
  },
  orderButtonDisabled: {
    opacity: 0.3,
  },
  orderNumber: {
    width: 24,
    textAlign: "center",
  },
  exerciseInfo: {
    flex: 1,
  },
  exerciseMeta: {
    opacity: 0.6,
    marginTop: Spacing.xs,
  },
  exerciseNotes: {
    opacity: 0.5,
    marginTop: Spacing.xs,
    fontStyle: "italic",
  },
  exerciseActions: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  actionButton: {
    padding: Spacing.xs,
  },
  addExerciseButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    paddingVertical: Spacing.lg,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: Colors.dark.primary,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.sm,
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.divider,
  },
  modalSubtitle: {
    opacity: 0.6,
    marginTop: Spacing.xs,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: Spacing.lg,
    marginVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.sm,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: Typography.body.fontSize,
  },
  filterRow: {
    flexDirection: "row",
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.dark.backgroundSecondary,
  },
  filterButtonActive: {
    backgroundColor: Colors.dark.primary + "20",
  },
  exerciseList: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
  },
  muscleGroup: {
    marginBottom: Spacing.lg,
  },
  muscleGroupTitle: {
    opacity: 0.6,
    marginBottom: Spacing.sm,
    fontWeight: "600",
  },
  exercisePickerItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.divider,
  },
  exercisePickerInfo: {
    flex: 1,
  },
  configContent: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  configExerciseName: {
    marginBottom: Spacing.xl,
  },
  configRow: {
    flexDirection: "row",
    gap: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  configField: {
    flex: 1,
    marginBottom: Spacing.lg,
  },
  configLabel: {
    marginBottom: Spacing.sm,
    opacity: 0.7,
  },
  numberInput: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.sm,
  },
  numberButton: {
    padding: Spacing.md,
  },
  numberValue: {
    minWidth: 40,
    textAlign: "center",
  },
  configTextInput: {
    borderWidth: 1,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    fontSize: Typography.body.fontSize,
  },
  configNotesInput: {
    height: 80,
    textAlignVertical: "top",
  },
  restOptions: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  restOption: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.dark.backgroundSecondary,
  },
  restOptionActive: {
    backgroundColor: Colors.dark.primary + "20",
    borderWidth: 1,
    borderColor: Colors.dark.primary,
  },
  repRangeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  rpeOptions: {
    flexDirection: "row",
    gap: Spacing.xs,
  },
  rpeOption: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.dark.backgroundSecondary,
    minWidth: 40,
    alignItems: "center",
  },
  rpeOptionActive: {
    backgroundColor: Colors.dark.primary + "20",
    borderWidth: 1,
    borderColor: Colors.dark.primary,
  },
  supersetIndicator: {
    position: "absolute",
    left: 0,
    top: 4,
    bottom: 4,
    width: 4,
    borderRadius: 2,
  },
  checkboxContainer: {
    padding: Spacing.sm,
    marginRight: Spacing.xs,
  },
  checkboxButton: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.sm,
    borderWidth: 2,
    borderColor: Colors.dark.divider,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxButtonSelected: {
    borderColor: Colors.dark.primary,
    backgroundColor: Colors.dark.primary + "20",
  },
  createSupersetButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.dark.primary + "15",
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.dark.primary + "40",
  },
});
