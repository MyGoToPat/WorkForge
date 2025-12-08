import React from "react";
import { View, StyleSheet, Modal, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import LibraryScreen from "@/screens/LibraryScreen";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, Colors, BorderRadius } from "@/constants/theme";
import type { Exercise } from "@shared/schema";

interface ExercisePickerSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (exercise: Exercise) => void;
  title?: string;
  subtitle?: string;
  filterMuscle?: string;
}

export function ExercisePickerSheet({
  visible,
  onClose,
  onSelect,
  title = "Add Exercise",
  subtitle,
  filterMuscle,
}: ExercisePickerSheetProps) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();

  const handleSelectExercise = (exercise: Exercise) => {
    onSelect(exercise);
    onClose();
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
            {title}
          </ThemedText>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.content}>
          <LibraryScreen
            mode="picker"
            onSelectExercise={handleSelectExercise}
            title={title}
            subtitle={subtitle}
            filterMuscle={filterMuscle}
          />
        </View>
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
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
  },
  headerSpacer: {
    width: 32,
  },
  content: {
    flex: 1,
  },
});
