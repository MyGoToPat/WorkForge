import React, { useState, useCallback } from "react";
import { View, StyleSheet, ScrollView, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { Feather } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useQuery } from "@tanstack/react-query";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { ExerciseVideoPlayerModal } from "@/components/ExerciseVideoPlayerModal";
import { AddExerciseDemoModal } from "@/components/AddExerciseDemoModal";
import { Spacing, BorderRadius, Colors } from "@/constants/theme";
import { useAuth } from "@/hooks/useAuth";
import { getApiUrl } from "@/lib/query-client";
import type { Exercise, ExerciseVideoLink } from "@shared/schema";

const DEFAULT_EXERCISE: Exercise = {
  id: "1",
  name: "Bench Press",
  muscleTarget: "Chest",
  movementPattern: "Horizontal Push",
  equipment: "Barbell",
  videoUrl: null,
  demoDefaultUrl: null,
  demoDefaultOwner: null,
  isUnilateral: false,
  createdAt: new Date(),
};

export default function ExerciseDetailScreen() {
  const insets = useSafeAreaInsets();
  const route = useRoute();
  const { user } = useAuth();
  const { exerciseId } = route.params as { exerciseId: string };

  const [videoModalVisible, setVideoModalVisible] = useState(false);
  const [addDemoModalVisible, setAddDemoModalVisible] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<{
    url: string;
    title: string;
    platform: "youtube" | "tiktok" | "vimeo" | "other";
  } | null>(null);

  const { data: exercise } = useQuery<Exercise>({
    queryKey: ["/api/exercises", exerciseId],
  });

  const { data: videoLinks = [] } = useQuery<ExerciseVideoLink[]>({
    queryKey: [`/api/exercises/${exerciseId}/videos`, user?.id ?? null],
    queryFn: async () => {
      const baseUrl = getApiUrl();
      const url = new URL(`/api/exercises/${exerciseId}/videos`, baseUrl);
      if (user?.id) {
        url.searchParams.set("userId", user.id);
      }
      const response = await fetch(url.toString(), { credentials: "include" });
      if (!response.ok) {
        throw new Error("Failed to fetch video links");
      }
      return response.json();
    },
  });

  const displayExercise = exercise ?? DEFAULT_EXERCISE;
  const primaryVideo = videoLinks.find((v) => v.isPrimary) || videoLinks[0];
  const additionalVideos = videoLinks.filter((v) => v.id !== primaryVideo?.id);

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

  const handlePlayVideo = useCallback((video: ExerciseVideoLink) => {
    setSelectedVideo({
      url: video.url,
      title: video.title,
      platform: video.platform as "youtube" | "tiktok" | "vimeo" | "other",
    });
    setVideoModalVisible(true);
  }, []);

  const mockPRHistory = [
    { date: "Nov 28", weight: "100kg", reps: 5 },
    { date: "Nov 21", weight: "97.5kg", reps: 5 },
    { date: "Nov 14", weight: "95kg", reps: 6 },
  ];

  const coachingTips = [
    "Keep your shoulder blades retracted and depressed",
    "Maintain a slight arch in your lower back",
    "Control the descent - 2-3 seconds",
    "Drive through your feet to maintain tension",
    "Breathe in on the descent, exhale on the push",
  ];

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + Spacing.xl },
        ]}
      >
        <Animated.View entering={FadeInDown.delay(100)}>
          <View style={styles.heroSection}>
            <View style={styles.heroIcon}>
              <Feather
                name={getMuscleIcon(displayExercise.muscleTarget) as any}
                size={48}
                color={Colors.dark.primary}
              />
            </View>
            <ThemedText type="h1" style={styles.exerciseName}>
              {displayExercise.name}
            </ThemedText>
            <View style={styles.tagsRow}>
              <View style={styles.tag}>
                <Feather
                  name="target"
                  size={14}
                  color={Colors.dark.textSecondary}
                />
                <ThemedText type="small" style={styles.tagText}>
                  {displayExercise.muscleTarget}
                </ThemedText>
              </View>
              <View style={styles.tag}>
                <Feather
                  name="tool"
                  size={14}
                  color={Colors.dark.textSecondary}
                />
                <ThemedText type="small" style={styles.tagText}>
                  {displayExercise.equipment}
                </ThemedText>
              </View>
              <View style={styles.tag}>
                <Feather
                  name="repeat"
                  size={14}
                  color={Colors.dark.textSecondary}
                />
                <ThemedText type="small" style={styles.tagText}>
                  {displayExercise.movementPattern}
                </ThemedText>
              </View>
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(150)}>
          <Card style={styles.card} elevation={1}>
            <View style={styles.cardHeader}>
              <Feather name="video" size={20} color={Colors.dark.primary} />
              <ThemedText type="h4">Demo Videos</ThemedText>
            </View>
            
            {primaryVideo ? (
              <View style={styles.videosSection}>
                <Pressable
                  onPress={() => handlePlayVideo(primaryVideo)}
                  style={styles.primaryVideoCard}
                >
                  <View style={styles.videoThumbnail}>
                    <Feather name="play-circle" size={40} color={Colors.dark.primary} />
                  </View>
                  <View style={styles.videoInfo}>
                    <ThemedText type="body" numberOfLines={1}>
                      {primaryVideo.title}
                    </ThemedText>
                    <View style={styles.platformBadge}>
                      <ThemedText type="small" style={styles.platformText}>
                        {primaryVideo.platform}
                      </ThemedText>
                    </View>
                  </View>
                  <Feather name="chevron-right" size={20} color={Colors.dark.textSecondary} />
                </Pressable>

                {additionalVideos.length > 0 ? (
                  <View style={styles.additionalVideos}>
                    <ThemedText type="small" style={styles.additionalLabel}>
                      Additional demos
                    </ThemedText>
                    <View style={styles.additionalVideosList}>
                      {additionalVideos.map((video) => (
                        <Pressable
                          key={video.id}
                          onPress={() => handlePlayVideo(video)}
                          style={styles.additionalVideoChip}
                        >
                          <Feather name="play" size={14} color={Colors.dark.textSecondary} />
                          <ThemedText type="small" numberOfLines={1} style={styles.additionalVideoText}>
                            {video.title}
                          </ThemedText>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
            ) : (
              <View style={styles.emptyVideoState}>
                <Feather name="video-off" size={32} color={Colors.dark.textSecondary} />
                <ThemedText type="body" style={styles.emptyVideoText}>
                  No demo videos yet
                </ThemedText>
                <ThemedText type="small" style={styles.emptyVideoSubtext}>
                  Add a video to help with form guidance
                </ThemedText>
              </View>
            )}

            <Pressable
              onPress={() => setAddDemoModalVisible(true)}
              style={styles.addVideoButton}
            >
              <Feather name="plus" size={18} color={Colors.dark.primary} />
              <ThemedText type="body" style={styles.addVideoButtonText}>
                Add Demo Video
              </ThemedText>
            </Pressable>
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200)}>
          <Card style={styles.card} elevation={1}>
            <View style={styles.cardHeader}>
              <Feather name="award" size={20} color={Colors.dark.warning} />
              <ThemedText type="h4">Personal Records</ThemedText>
            </View>
            <View style={styles.prList}>
              {mockPRHistory.map((pr, index) => (
                <View
                  key={index}
                  style={[
                    styles.prRow,
                    index === 0 && styles.prRowFirst,
                  ]}
                >
                  <ThemedText type="small" style={styles.prDate}>
                    {pr.date}
                  </ThemedText>
                  <View style={styles.prStats}>
                    <ThemedText type="h4">{pr.weight}</ThemedText>
                    <ThemedText type="small" style={styles.prReps}>
                      x {pr.reps}
                    </ThemedText>
                  </View>
                </View>
              ))}
            </View>
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(300)}>
          <Card style={styles.card} elevation={1}>
            <View style={styles.cardHeader}>
              <Feather name="cpu" size={20} color={Colors.dark.patAccent} />
              <ThemedText type="h4">Pat's Coaching Tips</ThemedText>
            </View>
            <View style={styles.tipsList}>
              {coachingTips.map((tip, index) => (
                <View key={index} style={styles.tipRow}>
                  <View style={styles.tipBullet}>
                    <Feather
                      name="check"
                      size={12}
                      color={Colors.dark.success}
                    />
                  </View>
                  <ThemedText type="body" style={styles.tipText}>
                    {tip}
                  </ThemedText>
                </View>
              ))}
            </View>
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(400)}>
          <Card style={styles.card} elevation={1}>
            <View style={styles.cardHeader}>
              <Feather name="info" size={20} color={Colors.dark.info} />
              <ThemedText type="h4">Exercise Details</ThemedText>
            </View>
            <View style={styles.detailsGrid}>
              <View style={styles.detailItem}>
                <ThemedText type="small" style={styles.detailLabel}>
                  Primary Muscle
                </ThemedText>
                <ThemedText type="body">{displayExercise.muscleTarget}</ThemedText>
              </View>
              <View style={styles.detailItem}>
                <ThemedText type="small" style={styles.detailLabel}>
                  Movement Type
                </ThemedText>
                <ThemedText type="body">{displayExercise.movementPattern}</ThemedText>
              </View>
              <View style={styles.detailItem}>
                <ThemedText type="small" style={styles.detailLabel}>
                  Equipment
                </ThemedText>
                <ThemedText type="body">{displayExercise.equipment}</ThemedText>
              </View>
              <View style={styles.detailItem}>
                <ThemedText type="small" style={styles.detailLabel}>
                  Bilateral/Unilateral
                </ThemedText>
                <ThemedText type="body">
                  {displayExercise.isUnilateral ? "Unilateral" : "Bilateral"}
                </ThemedText>
              </View>
            </View>
          </Card>
        </Animated.View>
      </ScrollView>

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

      <AddExerciseDemoModal
        visible={addDemoModalVisible}
        onClose={() => setAddDemoModalVisible(false)}
        exerciseId={exerciseId}
        exerciseName={displayExercise.name}
      />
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
    paddingTop: Spacing.lg,
  },
  heroSection: {
    alignItems: "center",
    marginBottom: Spacing.xl,
  },
  heroIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Colors.dark.backgroundDefault,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.lg,
  },
  exerciseName: {
    textAlign: "center",
    marginBottom: Spacing.md,
  },
  tagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: Spacing.sm,
  },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: Colors.dark.backgroundDefault,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  tagText: {
    color: Colors.dark.textSecondary,
  },
  card: {
    marginBottom: Spacing.lg,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  videosSection: {
    gap: Spacing.lg,
  },
  primaryVideoCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.md,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.md,
    gap: Spacing.md,
  },
  videoThumbnail: {
    width: 64,
    height: 64,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.dark.backgroundTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  videoInfo: {
    flex: 1,
    gap: Spacing.xs,
  },
  platformBadge: {
    alignSelf: "flex-start",
    backgroundColor: Colors.dark.backgroundTertiary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
  },
  platformText: {
    color: Colors.dark.textSecondary,
    textTransform: "capitalize",
  },
  additionalVideos: {
    gap: Spacing.sm,
  },
  additionalLabel: {
    color: Colors.dark.textSecondary,
  },
  additionalVideosList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  additionalVideoChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: Colors.dark.backgroundSecondary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  additionalVideoText: {
    color: Colors.dark.text,
    maxWidth: 120,
  },
  emptyVideoState: {
    alignItems: "center",
    paddingVertical: Spacing.xl,
    gap: Spacing.sm,
  },
  emptyVideoText: {
    color: Colors.dark.textSecondary,
  },
  emptyVideoSubtext: {
    color: Colors.dark.textSecondary,
    textAlign: "center",
  },
  addVideoButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    marginTop: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.divider,
  },
  addVideoButtonText: {
    color: Colors.dark.primary,
  },
  prList: {
    gap: Spacing.sm,
  },
  prRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.divider,
  },
  prRowFirst: {
    borderTopWidth: 0,
    paddingTop: 0,
  },
  prDate: {
    color: Colors.dark.textSecondary,
  },
  prStats: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: Spacing.xs,
  },
  prReps: {
    color: Colors.dark.textSecondary,
  },
  tipsList: {
    gap: Spacing.md,
  },
  tipRow: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  tipBullet: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  tipText: {
    flex: 1,
    color: Colors.dark.text,
  },
  detailsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  detailItem: {
    width: "50%",
    marginBottom: Spacing.lg,
  },
  detailLabel: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.xs,
  },
});
