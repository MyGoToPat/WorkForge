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
  Alert,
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
import { ExerciseComposerModal } from "@/components/ExerciseComposerModal";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { apiRequest, getApiUrl } from "@/lib/query-client";
import { Spacing, Colors, BorderRadius, Typography } from "@/constants/theme";
import type { Exercise } from "@shared/schema";

type ScheduledDayType = "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday" | null;

const WEEKDAYS: { value: ScheduledDayType; label: string; short: string }[] = [
  { value: null, label: "Flexible", short: "Flex" },
  { value: "monday", label: "Monday", short: "Mon" },
  { value: "tuesday", label: "Tuesday", short: "Tue" },
  { value: "wednesday", label: "Wednesday", short: "Wed" },
  { value: "thursday", label: "Thursday", short: "Thu" },
  { value: "friday", label: "Friday", short: "Fri" },
  { value: "saturday", label: "Saturday", short: "Sat" },
  { value: "sunday", label: "Sunday", short: "Sun" },
];

interface WorkoutDay {
  id: string;
  name: string;
  scheduledDay?: ScheduledDayType;
  exercises: RoutineExercise[];
}

interface HIITConfig {
  mode: "intervals" | "duration";
  workSeconds: number;
  restSeconds: number;
  rounds: number;
  preset?: string;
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
  isCardio?: boolean;
  isHIIT?: boolean;
  durationSeconds?: number;
  distanceMeters?: number;
  hiitConfig?: HIITConfig;
}

const formatDuration = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  return `${mins} min`;
};

const formatDistance = (meters: number): string => {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)} km`;
  }
  return `${meters} m`;
};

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
  const [composerVisible, setComposerVisible] = useState(false);
  const [composerMode, setComposerMode] = useState<"add" | "edit">("add");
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

  const activateRoutineMutation = useMutation({
    mutationFn: async (routineId: string) => {
      const url = new URL(`/api/user-routines/activate/${user?.id}/${routineId}`, getApiUrl());
      const response = await fetch(url.toString(), { method: 'POST' });
      if (!response.ok) throw new Error('Failed to activate');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines/active'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines'] });
    },
  });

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
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/routines"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user-routines"] });
      
      const routineId = data?.id;
      if (!routineId) {
        navigation.goBack();
        return;
      }

      // Prompt user to activate the newly saved routine
      if (Platform.OS === "web") {
        const activate = window.confirm("Routine saved! Would you like to make this your active program?");
        if (activate) {
          activateRoutineMutation.mutate(routineId, {
            onSuccess: () => {
              window.alert("Program activated! Your Dashboard will now show today's workout.");
              navigation.goBack();
            },
            onError: () => {
              window.alert("Routine saved, but failed to activate. You can activate it from the Programs tab.");
              navigation.goBack();
            },
          });
        } else {
          navigation.goBack();
        }
      } else {
        Alert.alert(
          "Routine Saved!",
          "Would you like to make this your active program?",
          [
            { 
              text: "Not Now", 
              style: "cancel", 
              onPress: () => navigation.goBack() 
            },
            { 
              text: "Activate", 
              onPress: () => {
                activateRoutineMutation.mutate(routineId, {
                  onSuccess: () => {
                    Alert.alert(
                      "Program Activated",
                      "Your Dashboard will now show today's workout.",
                      [{ text: "OK", onPress: () => navigation.goBack() }]
                    );
                  },
                  onError: () => {
                    Alert.alert(
                      "Note",
                      "Routine saved, but failed to activate. You can activate it from the Programs tab.",
                      [{ text: "OK", onPress: () => navigation.goBack() }]
                    );
                  },
                });
              } 
            },
          ]
        );
      }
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

  const cycleScheduledDay = (index: number) => {
    const newDays = [...days];
    const currentDay = newDays[index].scheduledDay;
    const currentIdx = WEEKDAYS.findIndex(w => w.value === currentDay);
    const nextIdx = currentIdx === -1 ? 1 : (currentIdx + 1) % WEEKDAYS.length;
    newDays[index] = { ...newDays[index], scheduledDay: WEEKDAYS[nextIdx].value };
    setDays(newDays);
  };

  const handleComposerConfirm = (result: { 
    exercise: Exercise; 
    config: { sets: number; repsMin: number; repsMax: number; restSeconds: number; rpeTarget: number | null; notes: string; isCardio?: boolean; isHIIT?: boolean; durationSeconds?: number; distanceMeters?: number; hiitConfig?: HIITConfig }
  }) => {
    const { exercise, config } = result;
    const isCardio = config.isCardio || exercise.exerciseType === 'cardio';
    const isHIIT = config.isHIIT || false;
    
    if (composerMode === "edit" && selectedExercise) {
      const newDays = [...days];
      const exerciseIndex = newDays[selectedDayIndex].exercises.findIndex(
        (e) => e.id === selectedExercise.id
      );
      if (exerciseIndex !== -1) {
        newDays[selectedDayIndex].exercises[exerciseIndex] = {
          ...newDays[selectedDayIndex].exercises[exerciseIndex],
          exerciseId: exercise.id,
          exerciseName: exercise.name,
          muscleTarget: exercise.muscleTarget,
          sets: config.sets,
          repsMin: config.repsMin,
          repsMax: config.repsMax,
          restSeconds: config.restSeconds,
          rpeTarget: config.rpeTarget,
          notes: config.notes,
          isCardio,
          isHIIT,
          durationSeconds: config.durationSeconds,
          distanceMeters: config.distanceMeters,
          hiitConfig: config.hiitConfig,
        };
        setDays(newDays);
      }
    } else if (substitutionMode && exerciseToReplace) {
      const newExercise: RoutineExercise = {
        id: exerciseToReplace.id,
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        muscleTarget: exercise.muscleTarget,
        sets: config.sets,
        repsMin: config.repsMin,
        repsMax: config.repsMax,
        restSeconds: config.restSeconds,
        rpeTarget: config.rpeTarget,
        notes: config.notes,
        supersetGroupId: exerciseToReplace.supersetGroupId,
        isSelected: false,
        isCardio,
        isHIIT,
        durationSeconds: config.durationSeconds,
        distanceMeters: config.distanceMeters,
        hiitConfig: config.hiitConfig,
      };
      const newDays = [...days];
      const dayExercises = newDays[selectedDayIndex].exercises;
      const replaceIndex = dayExercises.findIndex((e) => e.id === exerciseToReplace.id);
      if (replaceIndex !== -1) {
        dayExercises[replaceIndex] = newExercise;
      }
      setDays(newDays);
      setSubstitutionMode(false);
      setExerciseToReplace(null);
    } else {
      const newExercise: RoutineExercise = {
        id: `ex-${Date.now()}`,
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        muscleTarget: exercise.muscleTarget,
        sets: config.sets,
        repsMin: config.repsMin,
        repsMax: config.repsMax,
        restSeconds: config.restSeconds,
        rpeTarget: config.rpeTarget,
        notes: config.notes,
        supersetGroupId: null,
        isSelected: false,
        isCardio,
        isHIIT,
        durationSeconds: config.durationSeconds,
        distanceMeters: config.distanceMeters,
        hiitConfig: config.hiitConfig,
      };
      const newDays = [...days];
      newDays[selectedDayIndex].exercises.push(newExercise);
      setDays(newDays);
    }
    
    setComposerVisible(false);
    setSelectedExercise(null);
  };

  const removeExercise = (exerciseId: string) => {
    const newDays = [...days];
    newDays[selectedDayIndex].exercises = newDays[selectedDayIndex].exercises.filter(
      (e) => e.id !== exerciseId
    );
    setDays(newDays);
  };

  const openExerciseComposer = (exercise: RoutineExercise) => {
    setSelectedExercise(exercise);
    setComposerMode("edit");
    setComposerVisible(true);
  };

  const openAddExercise = () => {
    setSelectedExercise(null);
    setComposerMode("add");
    setSubstitutionMode(false);
    setExerciseToReplace(null);
    setComposerVisible(true);
  };

  const startSubstitution = (exercise: RoutineExercise) => {
    setExerciseToReplace(exercise);
    setSubstitutionMode(true);
    setComposerMode("add");
    setComposerVisible(true);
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
                    <View style={styles.dayTabMeta}>
                      <ThemedText 
                        type="small" 
                        style={[
                          styles.dayTabCount,
                          { color: selectedDayIndex === index ? Colors.dark.primary : theme.textSecondary }
                        ]}
                      >
                        {day.exercises.length} {day.exercises.length === 1 ? 'exercise' : 'exercises'}
                      </ThemedText>
                      <Pressable 
                        onPress={(e) => {
                          e.stopPropagation();
                          cycleScheduledDay(index);
                        }}
                        hitSlop={4}
                        style={[
                          styles.scheduledDayChip,
                          { 
                            backgroundColor: day.scheduledDay 
                              ? Colors.dark.primary + '20' 
                              : Colors.dark.backgroundSecondary,
                            borderColor: day.scheduledDay 
                              ? Colors.dark.primary 
                              : theme.divider,
                          }
                        ]}
                      >
                        <ThemedText 
                          type="small" 
                          style={{ 
                            color: day.scheduledDay 
                              ? Colors.dark.primary 
                              : theme.textSecondary,
                            fontSize: 10,
                          }}
                        >
                          {WEEKDAYS.find(w => w.value === day.scheduledDay)?.short || 'Flex'}
                        </ThemedText>
                      </Pressable>
                    </View>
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
                    onPress={openAddExercise}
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
                    onPress={() => openExerciseComposer(exercise)}
                    onRemove={() => removeExercise(exercise.id)}
                    onSubstitute={() => startSubstitution(exercise)}
                    onMove={moveExercise}
                    onToggleSelect={() => toggleExerciseSelection(exercise.id)}
                    totalCount={currentDay.exercises.length}
                    supersetColor={getSupersetColor(exercise.supersetGroupId)}
                  />
                ))}
                <Pressable
                  onPress={openAddExercise}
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

        <ExerciseComposerModal
          visible={composerVisible}
          onClose={() => {
            setComposerVisible(false);
            setSubstitutionMode(false);
            setExerciseToReplace(null);
            setSelectedExercise(null);
          }}
          onConfirm={handleComposerConfirm}
          mode={composerMode}
          title={
            composerMode === "edit"
              ? "Edit Exercise"
              : substitutionMode
              ? "Substitute Exercise"
              : "Add Exercise"
          }
          initialExercise={
            composerMode === "edit" && selectedExercise
              ? exercises.find((e) => e.id === selectedExercise.exerciseId) || null
              : null
          }
          initialConfig={
            composerMode === "edit" && selectedExercise
              ? {
                  sets: selectedExercise.sets,
                  repsMin: selectedExercise.repsMin,
                  repsMax: selectedExercise.repsMax,
                  restSeconds: selectedExercise.restSeconds,
                  rpeTarget: selectedExercise.rpeTarget,
                  notes: selectedExercise.notes,
                  isCardio: selectedExercise.isCardio,
                  isHIIT: selectedExercise.isHIIT,
                  durationSeconds: selectedExercise.durationSeconds,
                  distanceMeters: selectedExercise.distanceMeters,
                  hiitConfig: selectedExercise.hiitConfig,
                }
              : undefined
          }
          filterMuscle={
            substitutionMode && exerciseToReplace
              ? exerciseToReplace.muscleTarget
              : undefined
          }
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
          <View style={styles.exerciseNameRow}>
            <ThemedText type="body" numberOfLines={1} style={styles.exerciseNameText}>
              {exercise.exerciseName}
            </ThemedText>
            {exercise.isHIIT ? (
              <View style={[styles.cardioTag, styles.hiitTag]}>
                <Feather name="zap" size={10} color={Colors.dark.warning} />
              </View>
            ) : exercise.isCardio ? (
              <View style={styles.cardioTag}>
                <Feather name="heart" size={10} color={Colors.dark.danger} />
              </View>
            ) : null}
          </View>
          <ThemedText type="small" style={styles.exerciseMeta}>
            {exercise.isHIIT && exercise.hiitConfig ? (
              <>
                {exercise.hiitConfig.rounds} x {exercise.hiitConfig.workSeconds}s work / {exercise.hiitConfig.restSeconds}s rest
              </>
            ) : exercise.isCardio ? (
              <>
                {exercise.durationSeconds ? formatDuration(exercise.durationSeconds) : "30 min"}
                {exercise.distanceMeters ? ` | ${formatDistance(exercise.distanceMeters)}` : ""}
              </>
            ) : (
              <>
                {exercise.sets} sets x {exercise.repsMin}-{exercise.repsMax} reps | {exercise.restSeconds}s rest{exercise.rpeTarget ? ` | RPE ${exercise.rpeTarget}` : ""}
              </>
            )}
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
  dayTabMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  scheduledDayChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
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
  exerciseNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  exerciseNameText: {
    flex: 1,
  },
  cardioTag: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    backgroundColor: Colors.dark.danger + "20",
    borderRadius: BorderRadius.xs,
  },
  hiitTag: {
    backgroundColor: Colors.dark.warning + "20",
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
