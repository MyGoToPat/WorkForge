import React, { useState, useMemo } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  TextInput,
  Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useQuery } from "@tanstack/react-query";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { Spacing, BorderRadius, Colors, Typography } from "@/constants/theme";
import type { RootStackParamList } from "@/navigation/RootStackNavigator";
import type { Exercise } from "@shared/schema";

const MUSCLE_FILTERS = [
  "All",
  "Chest",
  "Back",
  "Shoulders",
  "Arms",
  "Legs",
  "Core",
];

const EQUIPMENT_FILTERS = [
  "All",
  "Barbell",
  "Dumbbell",
  "Cable",
  "Machine",
  "Bodyweight",
];

const DEFAULT_EXERCISES: Exercise[] = [
  {
    id: "1",
    name: "Bench Press",
    muscleTarget: "Chest",
    movementPattern: "Horizontal Push",
    equipment: "Barbell",
    videoUrl: null,
    isUnilateral: false,
    createdAt: new Date(),
  },
  {
    id: "2",
    name: "Incline Dumbbell Press",
    muscleTarget: "Chest",
    movementPattern: "Incline Push",
    equipment: "Dumbbell",
    videoUrl: null,
    isUnilateral: false,
    createdAt: new Date(),
  },
  {
    id: "3",
    name: "Pull-ups",
    muscleTarget: "Back",
    movementPattern: "Vertical Pull",
    equipment: "Bodyweight",
    videoUrl: null,
    isUnilateral: false,
    createdAt: new Date(),
  },
  {
    id: "4",
    name: "Barbell Row",
    muscleTarget: "Back",
    movementPattern: "Horizontal Pull",
    equipment: "Barbell",
    videoUrl: null,
    isUnilateral: false,
    createdAt: new Date(),
  },
  {
    id: "5",
    name: "Squat",
    muscleTarget: "Legs",
    movementPattern: "Squat",
    equipment: "Barbell",
    videoUrl: null,
    isUnilateral: false,
    createdAt: new Date(),
  },
  {
    id: "6",
    name: "Romanian Deadlift",
    muscleTarget: "Legs",
    movementPattern: "Hip Hinge",
    equipment: "Barbell",
    videoUrl: null,
    isUnilateral: false,
    createdAt: new Date(),
  },
  {
    id: "7",
    name: "Overhead Press",
    muscleTarget: "Shoulders",
    movementPattern: "Vertical Push",
    equipment: "Barbell",
    videoUrl: null,
    isUnilateral: false,
    createdAt: new Date(),
  },
  {
    id: "8",
    name: "Lateral Raise",
    muscleTarget: "Shoulders",
    movementPattern: "Abduction",
    equipment: "Dumbbell",
    videoUrl: null,
    isUnilateral: false,
    createdAt: new Date(),
  },
  {
    id: "9",
    name: "Bicep Curl",
    muscleTarget: "Arms",
    movementPattern: "Elbow Flexion",
    equipment: "Dumbbell",
    videoUrl: null,
    isUnilateral: false,
    createdAt: new Date(),
  },
  {
    id: "10",
    name: "Tricep Pushdown",
    muscleTarget: "Arms",
    movementPattern: "Elbow Extension",
    equipment: "Cable",
    videoUrl: null,
    isUnilateral: false,
    createdAt: new Date(),
  },
  {
    id: "11",
    name: "Plank",
    muscleTarget: "Core",
    movementPattern: "Anti-Extension",
    equipment: "Bodyweight",
    videoUrl: null,
    isUnilateral: false,
    createdAt: new Date(),
  },
  {
    id: "12",
    name: "Cable Crunch",
    muscleTarget: "Core",
    movementPattern: "Flexion",
    equipment: "Cable",
    videoUrl: null,
    isUnilateral: false,
    createdAt: new Date(),
  },
];

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMuscle, setSelectedMuscle] = useState("All");
  const [selectedEquipment, setSelectedEquipment] = useState("All");

  const { data: exercisesData } = useQuery<Exercise[]>({
    queryKey: ["/api/exercises"],
  });

  const exercises = exercisesData ?? DEFAULT_EXERCISES;

  const filteredExercises = useMemo(() => {
    return exercises.filter((exercise) => {
      const matchesSearch =
        searchQuery === "" ||
        exercise.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesMuscle =
        selectedMuscle === "All" || exercise.muscleTarget === selectedMuscle;
      const matchesEquipment =
        selectedEquipment === "All" || exercise.equipment === selectedEquipment;
      return matchesSearch && matchesMuscle && matchesEquipment;
    });
  }, [exercises, searchQuery, selectedMuscle, selectedEquipment]);

  const handleExercisePress = (exercise: Exercise) => {
    navigation.navigate("ExerciseDetail", { exerciseId: exercise.id });
  };

  const getMuscleIcon = (muscle: string) => {
    switch (muscle) {
      case "Chest":
        return "target";
      case "Back":
        return "layers";
      case "Shoulders":
        return "arrow-up-circle";
      case "Arms":
        return "zap";
      case "Legs":
        return "trending-up";
      case "Core":
        return "disc";
      default:
        return "circle";
    }
  };

  const renderExercise = ({ item, index }: { item: Exercise; index: number }) => (
    <Animated.View entering={FadeInDown.delay(index * 50)}>
      <Card
        style={styles.exerciseCard}
        elevation={1}
        onPress={() => handleExercisePress(item)}
      >
        <View style={styles.exerciseContent}>
          <View
            style={[
              styles.exerciseIcon,
              { backgroundColor: Colors.dark.backgroundSecondary },
            ]}
          >
            <Feather
              name={getMuscleIcon(item.muscleTarget) as any}
              size={24}
              color={Colors.dark.primary}
            />
          </View>
          <View style={styles.exerciseInfo}>
            <ThemedText type="h4" numberOfLines={1}>
              {item.name}
            </ThemedText>
            <View style={styles.exerciseTags}>
              <View style={styles.tag}>
                <ThemedText type="small" style={styles.tagText}>
                  {item.muscleTarget}
                </ThemedText>
              </View>
              <View style={styles.tag}>
                <ThemedText type="small" style={styles.tagText}>
                  {item.equipment}
                </ThemedText>
              </View>
            </View>
          </View>
          <Feather
            name="chevron-right"
            size={20}
            color={Colors.dark.textSecondary}
          />
        </View>
      </Card>
    </Animated.View>
  );

  return (
    <ThemedView style={styles.container}>
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + Spacing.lg },
        ]}
      >
        <ThemedText type="h2" style={styles.screenTitle}>
          Exercise Library
        </ThemedText>

        <View style={styles.searchContainer}>
          <Feather
            name="search"
            size={20}
            color={Colors.dark.textSecondary}
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search exercises..."
            placeholderTextColor={Colors.dark.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery("")}>
              <Feather name="x" size={20} color={Colors.dark.textSecondary} />
            </Pressable>
          )}
        </View>

        <View style={styles.filtersContainer}>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={MUSCLE_FILTERS}
            keyExtractor={(item) => item}
            contentContainerStyle={styles.filtersList}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => setSelectedMuscle(item)}
                style={[
                  styles.filterChip,
                  selectedMuscle === item && styles.filterChipActive,
                ]}
              >
                <ThemedText
                  type="small"
                  style={[
                    styles.filterText,
                    selectedMuscle === item && styles.filterTextActive,
                  ]}
                >
                  {item}
                </ThemedText>
              </Pressable>
            )}
          />
        </View>

        <View style={styles.filtersContainer}>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={EQUIPMENT_FILTERS}
            keyExtractor={(item) => item}
            contentContainerStyle={styles.filtersList}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => setSelectedEquipment(item)}
                style={[
                  styles.filterChip,
                  selectedEquipment === item && styles.filterChipActive,
                ]}
              >
                <ThemedText
                  type="small"
                  style={[
                    styles.filterText,
                    selectedEquipment === item && styles.filterTextActive,
                  ]}
                >
                  {item}
                </ThemedText>
              </Pressable>
            )}
          />
        </View>
      </View>

      <FlatList
        data={filteredExercises}
        keyExtractor={(item) => item.id}
        renderItem={renderExercise}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: tabBarHeight + Spacing.fabSize + Spacing["2xl"] },
        ]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Feather name="search" size={48} color={Colors.dark.textSecondary} />
            <ThemedText type="body" style={styles.emptyText}>
              No exercises found
            </ThemedText>
            <ThemedText type="small" style={styles.emptySubtext}>
              Try adjusting your filters
            </ThemedText>
          </View>
        }
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.backgroundRoot,
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.dark.backgroundRoot,
  },
  screenTitle: {
    marginBottom: Spacing.lg,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    height: Spacing.inputHeight,
    marginBottom: Spacing.md,
  },
  searchIcon: {
    marginRight: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    color: Colors.dark.text,
    fontSize: Typography.body.fontSize,
  },
  filtersContainer: {
    marginBottom: Spacing.sm,
  },
  filtersList: {
    gap: Spacing.sm,
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.dark.divider,
  },
  filterChipActive: {
    backgroundColor: Colors.dark.primary,
    borderColor: Colors.dark.primary,
  },
  filterText: {
    color: Colors.dark.textSecondary,
  },
  filterTextActive: {
    color: Colors.dark.text,
    fontWeight: "600",
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  exerciseCard: {
    marginBottom: Spacing.sm,
  },
  exerciseContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  exerciseIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  exerciseInfo: {
    flex: 1,
  },
  exerciseTags: {
    flexDirection: "row",
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  tag: {
    backgroundColor: Colors.dark.backgroundSecondary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
  },
  tagText: {
    color: Colors.dark.textSecondary,
  },
  emptyContainer: {
    alignItems: "center",
    paddingTop: Spacing["3xl"],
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
