import React, { useState } from "react";
import {
  View,
  StyleSheet,
  Modal,
  Pressable,
  TextInput,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ThemedText } from "@/components/ThemedText";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/hooks/useAuth";
import { Spacing, BorderRadius, Colors } from "@/constants/theme";
import { apiRequest } from "@/lib/query-client";

interface AddExerciseDemoModalProps {
  visible: boolean;
  onClose: () => void;
  exerciseId: string;
  exerciseName: string;
}

const PLATFORM_OPTIONS = [
  { value: "youtube", label: "YouTube" },
  { value: "vimeo", label: "Vimeo" },
  { value: "tiktok", label: "TikTok" },
  { value: "other", label: "Other" },
] as const;

export function AddExerciseDemoModal({
  visible,
  onClose,
  exerciseId,
  exerciseName,
}: AddExerciseDemoModalProps) {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [selectedPlatform, setSelectedPlatform] = useState<"youtube" | "vimeo" | "tiktok" | "other">("youtube");
  const [isPrimary, setIsPrimary] = useState(false);

  const createVideoMutation = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {
        exerciseId,
        title: title || `${exerciseName} Demo`,
        url,
        platform: selectedPlatform,
        visibilityScope: "global_default",
        isPrimary,
      };
      if (user?.id) {
        payload.createdByUserId = user.id;
      }
      return apiRequest("POST", "/api/exercise-videos", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/exercises/${exerciseId}/videos`, user?.id ?? null] });
      handleClose();
    },
  });

  const handleClose = () => {
    setTitle("");
    setUrl("");
    setSelectedPlatform("youtube");
    setIsPrimary(false);
    onClose();
  };

  const handleSave = () => {
    if (!url.trim()) return;
    createVideoMutation.mutate();
  };

  const detectPlatform = (videoUrl: string) => {
    if (videoUrl.includes("youtube.com") || videoUrl.includes("youtu.be")) {
      setSelectedPlatform("youtube");
    } else if (videoUrl.includes("vimeo.com")) {
      setSelectedPlatform("vimeo");
    } else if (videoUrl.includes("tiktok.com")) {
      setSelectedPlatform("tiktok");
    } else {
      setSelectedPlatform("other");
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        {Platform.OS === "ios" ? (
          <BlurView intensity={80} tint={isDark ? "dark" : "light"} style={StyleSheet.absoluteFill} />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.85)" }]} />
        )}

        <KeyboardAwareScrollViewCompat
          style={styles.scrollView}
          contentContainerStyle={[
            styles.container,
            { paddingTop: insets.top + Spacing.xl, paddingBottom: insets.bottom + Spacing.xl },
          ]}
        >
          <View style={styles.header}>
            <ThemedText type="h3" style={styles.headerTitle}>
              Add Demo Video
            </ThemedText>
            <Pressable
              onPress={handleClose}
              style={[styles.closeButton, { backgroundColor: theme.backgroundSecondary }]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Feather name="x" size={24} color={theme.text} />
            </Pressable>
          </View>

          <ThemedText type="body" style={styles.subtitle}>
            Add a demo video for {exerciseName}
          </ThemedText>

          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <ThemedText type="small" style={styles.label}>
                Video URL *
              </ThemedText>
              <TextInput
                style={[styles.input, { backgroundColor: theme.backgroundDefault, color: theme.text }]}
                placeholder="https://www.youtube.com/watch?v=..."
                placeholderTextColor={theme.textSecondary}
                value={url}
                onChangeText={(text) => {
                  setUrl(text);
                  detectPlatform(text);
                }}
                autoCapitalize="none"
                keyboardType="url"
              />
            </View>

            <View style={styles.inputGroup}>
              <ThemedText type="small" style={styles.label}>
                Title (optional)
              </ThemedText>
              <TextInput
                style={[styles.input, { backgroundColor: theme.backgroundDefault, color: theme.text }]}
                placeholder={`${exerciseName} Demo`}
                placeholderTextColor={theme.textSecondary}
                value={title}
                onChangeText={setTitle}
              />
            </View>

            <View style={styles.inputGroup}>
              <ThemedText type="small" style={styles.label}>
                Platform
              </ThemedText>
              <View style={styles.platformOptions}>
                {PLATFORM_OPTIONS.map((option) => (
                  <Pressable
                    key={option.value}
                    onPress={() => setSelectedPlatform(option.value)}
                    style={[
                      styles.platformChip,
                      { backgroundColor: theme.backgroundDefault },
                      selectedPlatform === option.value && { backgroundColor: theme.primary },
                    ]}
                  >
                    <ThemedText
                      type="small"
                      style={[
                        styles.platformText,
                        selectedPlatform === option.value && styles.platformTextActive,
                      ]}
                    >
                      {option.label}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            </View>

            <Pressable
              onPress={() => setIsPrimary(!isPrimary)}
              style={styles.checkboxRow}
            >
              <View
                style={[
                  styles.checkbox,
                  { borderColor: theme.textSecondary },
                  isPrimary && { backgroundColor: theme.primary, borderColor: theme.primary },
                ]}
              >
                {isPrimary ? (
                  <Feather name="check" size={14} color={theme.text} />
                ) : null}
              </View>
              <ThemedText type="body">Set as primary demo video</ThemedText>
            </Pressable>
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={handleClose}
              style={[styles.button, styles.cancelButton, { backgroundColor: theme.backgroundSecondary }]}
            >
              <ThemedText type="body">Cancel</ThemedText>
            </Pressable>
            <Pressable
              onPress={handleSave}
              style={[styles.button, styles.saveButton, { backgroundColor: theme.primary }]}
              disabled={!url.trim() || createVideoMutation.isPending}
            >
              {createVideoMutation.isPending ? (
                <ActivityIndicator size="small" color={theme.text} />
              ) : (
                <ThemedText type="body" style={styles.saveButtonText}>
                  Add Video
                </ThemedText>
              )}
            </Pressable>
          </View>
        </KeyboardAwareScrollViewCompat>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  container: {
    paddingHorizontal: Spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.md,
  },
  headerTitle: {
    color: Colors.dark.text,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  subtitle: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.xl,
  },
  form: {
    gap: Spacing.lg,
  },
  inputGroup: {
    gap: Spacing.sm,
  },
  label: {
    color: Colors.dark.textSecondary,
  },
  input: {
    height: Spacing.inputHeight,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    fontSize: 15,
  },
  platformOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  platformChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  platformText: {
    color: Colors.dark.textSecondary,
  },
  platformTextActive: {
    color: Colors.dark.text,
    fontWeight: "600",
  },
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: BorderRadius.xs,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  actions: {
    flexDirection: "row",
    gap: Spacing.md,
    marginTop: Spacing["2xl"],
  },
  button: {
    flex: 1,
    height: Spacing.buttonHeight,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelButton: {},
  saveButton: {},
  saveButtonText: {
    color: Colors.dark.buttonText,
    fontWeight: "600",
  },
});
