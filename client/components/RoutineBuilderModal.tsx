import React, { useState } from "react";
import {
  View,
  StyleSheet,
  Modal,
  Pressable,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Platform,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { Card } from "@/components/Card";
import { Spacing, BorderRadius, Colors } from "@/constants/theme";
import { getApiUrl, apiRequest } from "@/lib/query-client";
import { useAuth } from "@/hooks/useAuth";

interface RoutineBuilderModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: (routine: any) => void;
}

const EXAMPLE_PROMPTS = [
  "Build me a 4 day upper/lower split for Mon/Tue/Thu/Fri",
  "Create a 3 day full body routine for Mon/Wed/Fri",
  "Design a 5 day push/pull/legs routine",
  "Make a 4 day routine focused on strength",
];

export function RoutineBuilderModal({ visible, onClose, onSuccess }: RoutineBuilderModalProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [request, setRequest] = useState("");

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
    enabled: !!user?.id && visible,
  });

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
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
  });

  const generateRoutineMutation = useMutation({
    mutationFn: async (requestText: string) => {
      if (!user?.id) throw new Error("Not logged in");
      const baseUrl = getApiUrl();
      const url = new URL("/api/pat/generate-routine", baseUrl);
      const response = await fetch(url.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: user.id,
          request: requestText,
          userProfile: user.onboardingData,
        }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to generate routine");
      }
      return response.json();
    },
    onSuccess: (data) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ["/api/routines", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/user-routines"] });
      if (onSuccess) {
        onSuccess(data);
      }
    },
  });

  const handleActivateRoutine = () => {
    const routineId = result?.routine?.id;
    if (!routineId) return;

    if (Platform.OS === "web") {
      activateRoutineMutation.mutate(routineId, {
        onSuccess: () => {
          window.alert("Program activated! Your Dashboard will now show today's workout.");
          handleClose();
        },
        onError: () => {
          window.alert("Failed to activate. You can activate it from the Programs tab.");
        },
      });
    } else {
      activateRoutineMutation.mutate(routineId, {
        onSuccess: () => {
          Alert.alert(
            "Program Activated",
            "Your Dashboard will now show today's workout.",
            [{ text: "OK", onPress: handleClose }]
          );
        },
        onError: () => {
          Alert.alert(
            "Note",
            "Failed to activate. You can activate it from the Programs tab.",
            [{ text: "OK" }]
          );
        },
      });
    }
  };

  const handleGenerate = async () => {
    if (!request.trim()) return;
    try {
      await generateRoutineMutation.mutateAsync(request.trim());
    } catch (error) {
      console.error("Failed to generate routine:", error);
    }
  };

  const handleExamplePress = (example: string) => {
    setRequest(example);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleClose = () => {
    setRequest("");
    generateRoutineMutation.reset();
    onClose();
  };

  const isGenerating = generateRoutineMutation.isPending;
  const result = generateRoutineMutation.data;
  const error = generateRoutineMutation.error;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
      <BlurView intensity={40} style={styles.backdrop} tint="dark">
        <Pressable style={styles.backdropTouch} onPress={handleClose} accessibilityRole="button" accessibilityLabel="Close modal" />
        <View style={[styles.container, { paddingBottom: insets.bottom + Spacing.lg }]}>
          <View style={styles.handle} />
          
          <View style={styles.header}>
            <View style={styles.patBadge}>
              <Feather name="cpu" size={20} color={Colors.dark.patAccent} />
            </View>
            <View style={styles.headerText}>
              <ThemedText type="h3">Ask Pat to Build Your Routine</ThemedText>
              <ThemedText type="small" style={styles.subtitle}>
                {favoriteIds.length > 0 
                  ? `Using your ${favoriteIds.length} favorite exercise${favoriteIds.length > 1 ? 's' : ''}`
                  : "Favorite exercises in Library to customize your routine"
                }
              </ThemedText>
            </View>
            <Pressable 
              onPress={handleClose} 
              style={styles.closeButton}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Feather name="x" size={24} color={Colors.dark.textSecondary} />
            </Pressable>
          </View>

          <ScrollView 
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {result ? (
              <View style={styles.resultContainer}>
                <View style={styles.successBadge}>
                  <Feather name="check-circle" size={20} color={Colors.dark.success} />
                  <ThemedText type="h4" style={styles.successText}>
                    Routine Created!
                  </ThemedText>
                </View>
                
                <Card style={styles.routineCard} elevation={1}>
                  <ThemedText type="h4">{result.routine?.name}</ThemedText>
                  <ThemedText type="body" style={styles.routineDescription}>
                    {result.routine?.description}
                  </ThemedText>
                  <View style={styles.routineDetails}>
                    <View style={styles.routineDetail}>
                      <Feather name="calendar" size={16} color={Colors.dark.textSecondary} />
                      <ThemedText type="small" style={styles.routineDetailText}>
                        {result.routine?.daysPerWeek} days/week
                      </ThemedText>
                    </View>
                    <View style={styles.routineDetail}>
                      <Feather name="layers" size={16} color={Colors.dark.textSecondary} />
                      <ThemedText type="small" style={styles.routineDetailText}>
                        {result.exercisesUsed} exercises
                      </ThemedText>
                    </View>
                  </View>
                </Card>

                {result.routine?.weeklySchedule?.map((day: any, index: number) => (
                  <Card key={index} style={styles.dayCard} elevation={1}>
                    <View style={styles.dayHeader}>
                      <ThemedText type="h4">{day.dayOfWeek}</ThemedText>
                      <View style={styles.focusBadge}>
                        <ThemedText type="small" style={styles.focusText}>
                          {day.focus}
                        </ThemedText>
                      </View>
                    </View>
                    {day.exercises?.map((ex: any, exIndex: number) => (
                      <View key={exIndex} style={styles.exerciseRow}>
                        <ThemedText type="body" numberOfLines={1} style={styles.exerciseName}>
                          {ex.exerciseName}
                        </ThemedText>
                        <ThemedText type="small" style={styles.exerciseSets}>
                          {ex.sets} x {ex.reps}
                        </ThemedText>
                      </View>
                    ))}
                  </Card>
                ))}

                {result.patMessage ? (
                  <View style={styles.patMessage}>
                    <Feather name="message-circle" size={16} color={Colors.dark.patAccent} />
                    <ThemedText type="body" style={styles.patMessageText}>
                      {result.patMessage}
                    </ThemedText>
                  </View>
                ) : null}

                <View style={styles.buttonRow}>
                  <Pressable 
                    style={styles.activateButton} 
                    onPress={handleActivateRoutine}
                    disabled={activateRoutineMutation.isPending}
                  >
                    {activateRoutineMutation.isPending ? (
                      <ActivityIndicator size="small" color={Colors.dark.text} />
                    ) : (
                      <>
                        <Feather name="check-circle" size={18} color={Colors.dark.text} />
                        <ThemedText type="body" style={styles.activateButtonText}>
                          Make Active
                        </ThemedText>
                      </>
                    )}
                  </Pressable>
                  <Pressable style={styles.doneButton} onPress={handleClose}>
                    <ThemedText type="body" style={styles.doneButtonText}>
                      Done
                    </ThemedText>
                  </Pressable>
                </View>
              </View>
            ) : (
              <>
                <View style={styles.inputContainer}>
                  <TextInput
                    style={styles.input}
                    placeholder="Tell Pat what you want, e.g., 'Build me a 4 day routine for Tue/Wed/Thu/Fri'"
                    placeholderTextColor={Colors.dark.textSecondary}
                    value={request}
                    onChangeText={setRequest}
                    multiline
                    numberOfLines={3}
                    editable={!isGenerating}
                  />
                </View>

                <ThemedText type="small" style={styles.examplesLabel}>
                  Try these examples:
                </ThemedText>
                <View style={styles.examples}>
                  {EXAMPLE_PROMPTS.map((example, index) => (
                    <Pressable
                      key={index}
                      style={styles.exampleChip}
                      onPress={() => handleExamplePress(example)}
                      disabled={isGenerating}
                    >
                      <ThemedText type="small" style={styles.exampleText}>
                        {example}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>

                {error ? (
                  <View style={styles.errorContainer}>
                    <Feather name="alert-circle" size={16} color={Colors.dark.danger} />
                    <ThemedText type="small" style={styles.errorText}>
                      {error instanceof Error ? error.message : "Something went wrong"}
                    </ThemedText>
                  </View>
                ) : null}

                {favoriteIds.length === 0 ? (
                  <View style={styles.warningContainer}>
                    <Feather name="info" size={16} color={Colors.dark.warning} />
                    <ThemedText type="small" style={styles.warningText}>
                      No favorites set. Pat will use the full exercise library. Go to Library and tap the heart icon on exercises you prefer!
                    </ThemedText>
                  </View>
                ) : null}

                <Pressable
                  style={[
                    styles.generateButton,
                    (!request.trim() || isGenerating) && styles.generateButtonDisabled,
                  ]}
                  onPress={handleGenerate}
                  disabled={!request.trim() || isGenerating}
                >
                  {isGenerating ? (
                    <>
                      <ActivityIndicator size="small" color={Colors.dark.buttonText} />
                      <ThemedText type="body" style={styles.generateButtonText}>
                        Pat is thinking...
                      </ThemedText>
                    </>
                  ) : (
                    <>
                      <Feather name="zap" size={18} color={Colors.dark.buttonText} />
                      <ThemedText type="body" style={styles.generateButtonText}>
                        Generate Routine
                      </ThemedText>
                    </>
                  )}
                </Pressable>
              </>
            )}
          </ScrollView>
        </View>
      </BlurView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdropTouch: {
    flex: 1,
  },
  container: {
    backgroundColor: Colors.dark.backgroundDefault,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    maxHeight: "90%",
    paddingTop: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: Colors.dark.divider,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: Spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: Spacing.lg,
    gap: Spacing.md,
  },
  patBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: {
    flex: 1,
  },
  subtitle: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.xs,
  },
  closeButton: {
    padding: Spacing.xs,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: Spacing.xl,
  },
  inputContainer: {
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  input: {
    color: Colors.dark.text,
    fontSize: 16,
    minHeight: 80,
    textAlignVertical: "top",
  },
  examplesLabel: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.sm,
  },
  examples: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  exampleChip: {
    backgroundColor: Colors.dark.backgroundSecondary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.dark.divider,
  },
  exampleText: {
    color: Colors.dark.textSecondary,
  },
  warningContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Spacing.sm,
    backgroundColor: Colors.dark.warning + "20",
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.lg,
  },
  warningText: {
    flex: 1,
    color: Colors.dark.warning,
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    backgroundColor: Colors.dark.danger + "20",
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.lg,
  },
  errorText: {
    flex: 1,
    color: Colors.dark.danger,
  },
  generateButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    backgroundColor: Colors.dark.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  generateButtonDisabled: {
    opacity: 0.5,
  },
  generateButtonText: {
    color: Colors.dark.buttonText,
    fontWeight: "600",
  },
  resultContainer: {
    gap: Spacing.md,
  },
  successBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  successText: {
    color: Colors.dark.success,
  },
  routineCard: {
    marginBottom: Spacing.sm,
  },
  routineDescription: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.sm,
  },
  routineDetails: {
    flexDirection: "row",
    gap: Spacing.lg,
    marginTop: Spacing.md,
  },
  routineDetail: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  routineDetailText: {
    color: Colors.dark.textSecondary,
  },
  dayCard: {
    marginBottom: Spacing.sm,
  },
  dayHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.sm,
  },
  focusBadge: {
    backgroundColor: Colors.dark.primary + "30",
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  focusText: {
    color: Colors.dark.primary,
    fontWeight: "600",
  },
  exerciseRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: Spacing.xs,
  },
  exerciseName: {
    flex: 1,
    color: Colors.dark.text,
  },
  exerciseSets: {
    color: Colors.dark.textSecondary,
    marginLeft: Spacing.md,
  },
  patMessage: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Spacing.sm,
    backgroundColor: Colors.dark.patAccent + "20",
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.md,
  },
  patMessageText: {
    flex: 1,
    color: Colors.dark.text,
  },
  buttonRow: {
    flexDirection: "row",
    gap: Spacing.md,
    marginTop: Spacing.lg,
  },
  activateButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    backgroundColor: Colors.dark.success,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  activateButtonText: {
    color: Colors.dark.buttonText,
    fontWeight: "600",
  },
  doneButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.dark.backgroundSecondary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  doneButtonText: {
    color: Colors.dark.text,
    fontWeight: "600",
  },
});
