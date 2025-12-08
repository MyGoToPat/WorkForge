import React, { useState } from "react";
import { View, StyleSheet, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { RoutineBuilderModal } from "@/components/RoutineBuilderModal";
import { useAuth } from "@/hooks/useAuth";
import { Spacing, Colors, BorderRadius } from "@/constants/theme";
import type { RootStackParamList, TemplateType } from "@/navigation/RootStackNavigator";

export default function ProgramsScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [patModalVisible, setPatModalVisible] = useState(false);

  const { data: favorites = [] } = useQuery<{ id: string; exerciseId: string }[]>({
    queryKey: ['/api/favorites', user?.id],
    enabled: !!user?.id,
  });

  const handleManualBuild = () => {
    navigation.navigate("ManualRoutineBuilder");
  };

  const handlePatBuild = () => {
    setPatModalVisible(true);
  };

  const handleTemplateSelect = (template: TemplateType) => {
    navigation.navigate("ManualRoutineBuilder", { template });
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + Spacing.xl,
            paddingBottom: insets.bottom + Spacing.xl,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <ThemedText type="h1">Programs</ThemedText>
          <ThemedText type="body" style={styles.subtitle}>
            Build your perfect workout routine
          </ThemedText>
        </View>

        <View style={styles.section}>
          <ThemedText type="h4" style={styles.sectionTitle}>
            Create New Program
          </ThemedText>

          <Card
            elevation={2}
            onPress={handleManualBuild}
            style={styles.optionCard}
          >
            <View style={styles.cardContent}>
              <View style={[styles.iconContainer, { backgroundColor: Colors.dark.primary + "20" }]}>
                <Feather name="edit-3" size={28} color={Colors.dark.primary} />
              </View>
              <View style={styles.cardText}>
                <ThemedText type="h4">Build Manually</ThemedText>
                <ThemedText type="small" style={styles.cardDescription}>
                  Full control over exercises, sets, reps, and rest times
                </ThemedText>
                <View style={styles.featureList}>
                  <View style={styles.featureItem}>
                    <Feather name="check" size={14} color={Colors.dark.success} />
                    <ThemedText type="small" style={styles.featureText}>Drag-and-drop ordering</ThemedText>
                  </View>
                  <View style={styles.featureItem}>
                    <Feather name="check" size={14} color={Colors.dark.success} />
                    <ThemedText type="small" style={styles.featureText}>Custom day names</ThemedText>
                  </View>
                  <View style={styles.featureItem}>
                    <Feather name="check" size={14} color={Colors.dark.success} />
                    <ThemedText type="small" style={styles.featureText}>Exercise substitution</ThemedText>
                  </View>
                </View>
              </View>
              <Feather name="chevron-right" size={24} color={Colors.dark.textSecondary} />
            </View>
          </Card>

          <Card
            elevation={2}
            onPress={handlePatBuild}
            style={styles.optionCard}
          >
            <View style={styles.cardContent}>
              <View style={[styles.iconContainer, { backgroundColor: Colors.dark.patAccent + "20" }]}>
                <Feather name="cpu" size={28} color={Colors.dark.patAccent} />
              </View>
              <View style={styles.cardText}>
                <ThemedText type="h4">Ask Pat (AI Coach)</ThemedText>
                <ThemedText type="small" style={styles.cardDescription}>
                  Let AI design your program based on your goals
                </ThemedText>
                <View style={styles.featureList}>
                  <View style={styles.featureItem}>
                    <Feather name="check" size={14} color={Colors.dark.success} />
                    <ThemedText type="small" style={styles.featureText}>Natural language input</ThemedText>
                  </View>
                  <View style={styles.featureItem}>
                    <Feather name="check" size={14} color={Colors.dark.success} />
                    <ThemedText type="small" style={styles.featureText}>Uses your {favorites.length} favorites</ThemedText>
                  </View>
                  <View style={styles.featureItem}>
                    <Feather name="check" size={14} color={Colors.dark.success} />
                    <ThemedText type="small" style={styles.featureText}>Smart programming</ThemedText>
                  </View>
                </View>
              </View>
              <Feather name="chevron-right" size={24} color={Colors.dark.textSecondary} />
            </View>
          </Card>
        </View>

        <View style={styles.section}>
          <ThemedText type="h4" style={styles.sectionTitle}>
            Templates
          </ThemedText>
          <ThemedText type="small" style={styles.sectionSubtitle}>
            Start with a proven program structure
          </ThemedText>
          <View style={styles.templateGrid}>
            <Card elevation={1} style={styles.templateCard} onPress={() => handleTemplateSelect('ppl')}>
              <View style={styles.templateContent}>
                <View style={[styles.templateIcon, { backgroundColor: "#5B21B6" + "20" }]}>
                  <ThemedText type="h4" style={{ color: "#5B21B6" }}>PPL</ThemedText>
                </View>
                <ThemedText type="body">Push Pull Legs</ThemedText>
                <ThemedText type="small" style={styles.templateMeta}>6 days/week</ThemedText>
                <View style={styles.templateBadge}>
                  <ThemedText type="small" style={styles.templateBadgeText}>Popular</ThemedText>
                </View>
              </View>
            </Card>
            <Card elevation={1} style={styles.templateCard} onPress={() => handleTemplateSelect('upper_lower')}>
              <View style={styles.templateContent}>
                <View style={[styles.templateIcon, { backgroundColor: "#059669" + "20" }]}>
                  <ThemedText type="h4" style={{ color: "#059669" }}>U/L</ThemedText>
                </View>
                <ThemedText type="body">Upper Lower</ThemedText>
                <ThemedText type="small" style={styles.templateMeta}>4 days/week</ThemedText>
              </View>
            </Card>
            <Card elevation={1} style={styles.templateCard} onPress={() => handleTemplateSelect('full_body')}>
              <View style={styles.templateContent}>
                <View style={[styles.templateIcon, { backgroundColor: "#DC2626" + "20" }]}>
                  <ThemedText type="h4" style={{ color: "#DC2626" }}>FB</ThemedText>
                </View>
                <ThemedText type="body">Full Body</ThemedText>
                <ThemedText type="small" style={styles.templateMeta}>3 days/week</ThemedText>
              </View>
            </Card>
            <Card elevation={1} style={styles.templateCard} onPress={() => handleTemplateSelect('strength_5x5')}>
              <View style={styles.templateContent}>
                <View style={[styles.templateIcon, { backgroundColor: "#2563EB" + "20" }]}>
                  <ThemedText type="h4" style={{ color: "#2563EB" }}>5x5</ThemedText>
                </View>
                <ThemedText type="body">StrongLifts 5x5</ThemedText>
                <ThemedText type="small" style={styles.templateMeta}>3 days/week</ThemedText>
                <View style={styles.templateBadge}>
                  <ThemedText type="small" style={styles.templateBadgeText}>Beginner</ThemedText>
                </View>
              </View>
            </Card>
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText type="h4" style={styles.sectionTitle}>
            My Programs
          </ThemedText>
          <Card elevation={1} style={styles.emptyCard}>
            <View style={styles.emptyContent}>
              <Feather name="folder" size={32} color={Colors.dark.textSecondary} />
              <ThemedText type="body" style={styles.emptyText}>
                No programs yet
              </ThemedText>
              <ThemedText type="small" style={styles.emptySubtext}>
                Create your first program above
              </ThemedText>
            </View>
          </Card>
        </View>
      </ScrollView>

      <RoutineBuilderModal
        visible={patModalVisible}
        onClose={() => setPatModalVisible(false)}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
  },
  header: {
    marginBottom: Spacing.xl,
  },
  subtitle: {
    marginTop: Spacing.xs,
    opacity: 0.7,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    marginBottom: Spacing.md,
  },
  optionCard: {
    marginBottom: Spacing.md,
  },
  cardContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  cardText: {
    flex: 1,
  },
  cardDescription: {
    opacity: 0.7,
    marginTop: Spacing.xs,
  },
  featureList: {
    marginTop: Spacing.sm,
    gap: Spacing.xs,
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  featureText: {
    opacity: 0.8,
  },
  emptyCard: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing["2xl"],
  },
  emptyContent: {
    alignItems: "center",
  },
  emptyText: {
    marginTop: Spacing.md,
    opacity: 0.7,
  },
  emptySubtext: {
    marginTop: Spacing.xs,
    opacity: 0.5,
  },
  sectionSubtitle: {
    opacity: 0.6,
    marginBottom: Spacing.md,
  },
  templateGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  templateCard: {
    width: "48%" as any,
    marginBottom: Spacing.sm,
  },
  templateContent: {
    alignItems: "center",
    paddingVertical: Spacing.sm,
  },
  templateIcon: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.sm,
  },
  templateMeta: {
    opacity: 0.5,
    marginTop: Spacing.xs,
  },
  templateBadge: {
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.dark.primary + "20",
  },
  templateBadgeText: {
    color: Colors.dark.primary,
    fontSize: 10,
  },
});
