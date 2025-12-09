import React, { useState, useMemo, useCallback } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  TextInput,
  Pressable,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { ExerciseVideoPlayerModal } from "@/components/ExerciseVideoPlayerModal";
import { Spacing, BorderRadius, Colors, Typography } from "@/constants/theme";
import { getApiUrl, apiRequest } from "@/lib/query-client";
import { useAuth } from "@/hooks/useAuth";
import type { RootStackParamList } from "@/navigation/RootStackNavigator";
import type { Exercise, ExerciseVideoLink } from "@shared/schema";

export interface LibraryScreenProps {
  mode?: 'browse' | 'picker';
  onSelectExercise?: (exercise: Exercise) => void;
  filterMuscle?: string;
  title?: string;
  subtitle?: string;
}

const MUSCLE_FILTERS = [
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

export default function LibraryScreen({
  mode = 'browse',
  onSelectExercise,
  filterMuscle,
  title,
  subtitle,
}: LibraryScreenProps = {}) {
  const insets = useSafeAreaInsets();
  const tabBarHeight = mode === 'browse' ? useBottomTabBarHeight() : 0;
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMuscle, setSelectedMuscle] = useState(filterMuscle || "All");
  const [selectedEquipment, setSelectedEquipment] = useState("All");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [videoModalVisible, setVideoModalVisible] = useState(false);
  const [loadingVideoFor, setLoadingVideoFor] = useState<string | null>(null);
  const [togglingFavorite, setTogglingFavorite] = useState<string | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<{
    url: string;
    title: string;
    platform: "youtube" | "tiktok" | "vimeo" | "other";
  } | null>(null);
  
  const isPickerMode = mode === 'picker';

  const { data: exercisesData, isLoading } = useQuery<Exercise[]>({
    queryKey: ["/api/exercises"],
  });

  const { data: favoriteIds = [] } = useQuery<string[]>({
    queryKey: ["/api/favorites", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const baseUrl = getApiUrl();
      const url = new URL(`/api/favorites/${user.id}`, baseUrl);
      const response = await fetch(url.toString(), { credentials: "include" });
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!user?.id,
  });

  const addFavoriteMutation = useMutation({
    mutationFn: async (exerciseId: string) => {
      if (!user?.id) throw new Error("Not logged in");
      return apiRequest("POST", `/api/favorites/${user.id}/${exerciseId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/favorites", user?.id] });
    },
  });

  const removeFavoriteMutation = useMutation({
    mutationFn: async (exerciseId: string) => {
      if (!user?.id) throw new Error("Not logged in");
      return apiRequest("DELETE", `/api/favorites/${user.id}/${exerciseId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/favorites", user?.id] });
    },
  });

  const handleToggleFavorite = useCallback(async (exerciseId: string) => {
    if (!user?.id) return;
    setTogglingFavorite(exerciseId);
    
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const isFavorited = favoriteIds.includes(exerciseId);
      
      if (isFavorited) {
        await removeFavoriteMutation.mutateAsync(exerciseId);
      } else {
        await addFavoriteMutation.mutateAsync(exerciseId);
      }
    } catch (error) {
      console.error("Failed to toggle favorite:", error);
    } finally {
      setTogglingFavorite(null);
    }
  }, [user?.id, favoriteIds, addFavoriteMutation, removeFavoriteMutation]);

  const exercises = exercisesData ?? [];

  const handlePlayVideo = useCallback(async (exercise: Exercise) => {
    setLoadingVideoFor(exercise.id);
    const cacheKey = [`/api/exercises/${exercise.id}/videos`, user?.id ?? null];
    
    const fetchVideos = async (): Promise<ExerciseVideoLink[]> => {
      const baseUrl = getApiUrl();
      const url = new URL(`/api/exercises/${exercise.id}/videos`, baseUrl);
      if (user?.id) {
        url.searchParams.set("userId", user.id);
      }
      const response = await fetch(url.toString(), { credentials: "include" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const contentLength = response.headers.get("content-length");
      if (response.status === 204 || contentLength === "0") {
        return [];
      }
      return response.json();
    };

    try {
      const videoLinks = await queryClient.fetchQuery<ExerciseVideoLink[]>({
        queryKey: cacheKey,
        queryFn: fetchVideos,
        staleTime: 30000,
      });
      
      const primaryVideo = videoLinks.find((v) => v.isPrimary) || videoLinks[0];
      
      if (primaryVideo) {
        setSelectedVideo({
          url: primaryVideo.url,
          title: primaryVideo.title,
          platform: primaryVideo.platform as "youtube" | "tiktok" | "vimeo" | "other",
        });
        setVideoModalVisible(true);
      } else {
        navigation.navigate("ExerciseDetail", { exerciseId: exercise.id });
      }
    } catch (error) {
      Alert.alert(
        "Unable to Load Video",
        "Could not load demo videos. Would you like to try again?",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Retry", onPress: () => handlePlayVideo(exercise) },
        ]
      );
    } finally {
      setLoadingVideoFor(null);
    }
  }, [navigation, queryClient, user?.id]);

  const filteredExercises = useMemo(() => {
    return exercises.filter((exercise) => {
      const matchesSearch =
        searchQuery === "" ||
        exercise.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesMuscle =
        selectedMuscle === "All" || exercise.muscleTarget === selectedMuscle;
      const matchesEquipment =
        selectedEquipment === "All" || exercise.equipment === selectedEquipment;
      const matchesFavorites =
        !showFavoritesOnly || favoriteIds.includes(exercise.id);
      return matchesSearch && matchesMuscle && matchesEquipment && matchesFavorites;
    });
  }, [exercises, searchQuery, selectedMuscle, selectedEquipment, showFavoritesOnly, favoriteIds]);

  const handleExercisePress = (exercise: Exercise) => {
    if (isPickerMode && onSelectExercise) {
      onSelectExercise(exercise);
    } else {
      navigation.navigate("ExerciseDetail", { exerciseId: exercise.id });
    }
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
      case "Cardio":
        return "heart";
      case "Forearms":
        return "activity";
      default:
        return "circle";
    }
  };

  const renderExercise = ({ item, index }: { item: Exercise; index: number }) => {
    const isFavorited = favoriteIds.includes(item.id);
    const isToggling = togglingFavorite === item.id;
    
    return (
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
            <Pressable
              onPress={() => handleToggleFavorite(item.id)}
              style={styles.favoriteButton}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              disabled={isToggling}
            >
              {isToggling ? (
                <ActivityIndicator size="small" color={Colors.dark.danger} />
              ) : (
                <Feather
                  name={isFavorited ? "heart" : "heart"}
                  size={22}
                  color={isFavorited ? Colors.dark.danger : Colors.dark.textSecondary}
                  style={isFavorited ? styles.heartFilled : undefined}
                />
              )}
            </Pressable>
            <Pressable
              onPress={() => handlePlayVideo(item)}
              style={styles.playButton}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              disabled={loadingVideoFor === item.id}
            >
              {loadingVideoFor === item.id ? (
                <ActivityIndicator size="small" color={Colors.dark.primary} />
              ) : (
                <Feather
                  name="play-circle"
                  size={24}
                  color={Colors.dark.primary}
                />
              )}
            </Pressable>
            {isPickerMode ? (
              <Pressable
                onPress={() => handleExercisePress(item)}
                style={styles.addButton}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Feather name="plus-circle" size={24} color={Colors.dark.success} />
              </Pressable>
            ) : (
              <Feather
                name="chevron-right"
                size={20}
                color={Colors.dark.textSecondary}
                style={styles.chevron}
              />
            )}
          </View>
        </Card>
      </Animated.View>
    );
  };

  return (
    <ThemedView style={styles.container}>
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + Spacing.lg },
        ]}
      >
        <View style={styles.titleRow}>
          <ThemedText type="h2" style={styles.screenTitle}>
            {title || "Exercise Library"}
          </ThemedText>
          {subtitle ? (
            <ThemedText type="small" style={styles.subtitleText}>
              {subtitle}
            </ThemedText>
          ) : null}
        </View>

        <View style={styles.searchRow}>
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
            {searchQuery.length > 0 ? (
              <Pressable onPress={() => setSearchQuery("")}>
                <Feather name="x" size={20} color={Colors.dark.textSecondary} />
              </Pressable>
            ) : null}
          </View>
          <Pressable
            onPress={() => setShowFavoritesOnly(!showFavoritesOnly)}
            style={[
              styles.favoritesToggle,
              showFavoritesOnly && styles.favoritesToggleActive,
            ]}
          >
            <Feather
              name="heart"
              size={20}
              color={showFavoritesOnly ? Colors.dark.danger : Colors.dark.textSecondary}
            />
            {favoriteIds.length > 0 ? (
              <View style={styles.favoriteBadge}>
                <ThemedText type="small" style={styles.favoriteBadgeText}>
                  {favoriteIds.length}
                </ThemedText>
              </View>
            ) : null}
          </Pressable>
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
      
      {selectedVideo ? (
        <ExerciseVideoPlayerModal
          visible={videoModalVisible}
          onClose={() => {
            setVideoModalVisible(false);
            setSelectedVideo(null);
          }}
          videoUrl={selectedVideo.url}
          title={selectedVideo.title}
          platform={selectedVideo.platform}
        />
      ) : null}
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
  titleRow: {
    marginBottom: Spacing.lg,
  },
  screenTitle: {
    marginBottom: Spacing.xs,
  },
  subtitleText: {
    color: Colors.dark.textSecondary,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  searchContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    height: Spacing.inputHeight,
  },
  searchIcon: {
    marginRight: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    color: Colors.dark.text,
    fontSize: Typography.body.fontSize,
  },
  favoritesToggle: {
    width: Spacing.inputHeight,
    height: Spacing.inputHeight,
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.dark.divider,
  },
  favoritesToggleActive: {
    borderColor: Colors.dark.danger,
    backgroundColor: Colors.dark.backgroundSecondary,
  },
  favoriteBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: Colors.dark.danger,
    borderRadius: BorderRadius.full,
    minWidth: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  favoriteBadgeText: {
    color: Colors.dark.text,
    fontSize: 10,
    fontWeight: "700",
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
  favoriteButton: {
    padding: Spacing.sm,
    marginRight: Spacing.xs,
  },
  heartFilled: {
    opacity: 1,
  },
  playButton: {
    padding: Spacing.sm,
    marginRight: Spacing.xs,
  },
  chevron: {
    marginLeft: Spacing.xs,
  },
  addButton: {
    padding: Spacing.sm,
    marginLeft: Spacing.xs,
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
