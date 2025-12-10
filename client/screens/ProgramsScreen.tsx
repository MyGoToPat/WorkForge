import React, { useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, Platform, Alert, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { RoutineBuilderModal } from "@/components/RoutineBuilderModal";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, Colors, BorderRadius, Typography } from "@/constants/theme";
import type { RootStackParamList, TemplateType } from "@/navigation/RootStackNavigator";
import type { Routine } from "@shared/schema";
import { apiRequest, getApiUrl } from "@/lib/query-client";

interface ActivationHistoryRecord {
  id: string;
  routineId: string;
  routineName: string;
  activatedAt: string;
  deactivatedAt: string | null;
  event: "activation" | "deactivation";
}

export default function ProgramsScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { theme } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const queryClient = useQueryClient();
  const [patModalVisible, setPatModalVisible] = useState(false);
  const [activatingRoutineId, setActivatingRoutineId] = useState<string | null>(null);
  const [activatingTemplate, setActivatingTemplate] = useState<TemplateType | null>(null);

  const { data: favorites = [] } = useQuery<{ id: string; exerciseId: string }[]>({
    queryKey: ['/api/favorites', user?.id],
    enabled: !!user?.id,
  });

  const { data: userRoutines = [] } = useQuery<Routine[]>({
    queryKey: ['/api/user-routines', user?.id],
    enabled: !!user?.id,
  });

  const { data: activeRoutine } = useQuery<Routine | null>({
    queryKey: ['/api/user-routines/active', user?.id],
    enabled: !!user?.id,
  });

  const { data: historyRecords = [] } = useQuery<ActivationHistoryRecord[]>({
    queryKey: ['/api/user-routines/history', user?.id],
    enabled: !!user?.id,
  });

  // Mutation to activate a saved routine
  const activateRoutineMutation = useMutation({
    mutationFn: async (routineId: string) => {
      return apiRequest('POST', `/api/user-routines/activate/${user?.id}/${routineId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines/active', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines/history', user?.id] });
      setActivatingRoutineId(null);
    },
    onError: () => {
      setActivatingRoutineId(null);
    },
  });

  // Mutation to create and activate a template
  const activateTemplateMutation = useMutation({
    mutationFn: async (template: TemplateType) => {
      // First create the routine from template
      const result = await apiRequest('POST', `/api/user-routines/from-template`, { 
        userId: user?.id, 
        template, 
        activateAfterCreate: true 
      });
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines/active', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['/api/user-routines/history', user?.id] });
      setActivatingTemplate(null);
    },
    onError: () => {
      setActivatingTemplate(null);
    },
  });

  // Separate saved programs (non-active)
  const savedRoutines = userRoutines.filter(r => r.id !== activeRoutine?.id);

  // Format date for history
  const formatHistoryDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const handleManualBuild = () => {
    navigation.navigate("ManualRoutineBuilder");
  };

  const handlePatBuild = () => {
    setPatModalVisible(true);
  };

  const handleTemplateSelect = (template: TemplateType) => {
    navigation.navigate("ManualRoutineBuilder", { template });
  };

  const handleActivateRoutine = (routineId: string) => {
    setActivatingRoutineId(routineId);
    activateRoutineMutation.mutate(routineId);
  };

  const handleActivateTemplate = (template: TemplateType) => {
    setActivatingTemplate(template);
    activateTemplateMutation.mutate(template);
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

        {activeRoutine ? (
          <View style={styles.section}>
            <ThemedText type="h4" style={styles.sectionTitle}>
              Active Program
            </ThemedText>
            <Card
              elevation={2}
              onPress={() => navigation.navigate("RoutineDetail", { routineId: activeRoutine.id })}
              style={{ ...styles.routineCard, ...styles.activeCard, borderColor: theme.success }}
            >
              <View style={styles.routineCardContent}>
                <View style={[styles.activeIconContainer, { backgroundColor: theme.success + "20" }]}>
                  <Feather name="zap" size={24} color={theme.success} />
                </View>
                <View style={styles.routineInfo}>
                  <View style={styles.routineHeader}>
                    <ThemedText type="h4" style={styles.routineName}>
                      {activeRoutine.name}
                    </ThemedText>
                    <View style={[styles.activeBadge, { backgroundColor: theme.success + "20" }]}>
                      <Feather name="check-circle" size={12} color={theme.success} />
                      <ThemedText style={[styles.activeBadgeText, { color: theme.success }]}>
                        Active
                      </ThemedText>
                    </View>
                  </View>
                  {activeRoutine.description ? (
                    <ThemedText type="small" style={[styles.routineDescription, { color: theme.textSecondary }]}>
                      {activeRoutine.description}
                    </ThemedText>
                  ) : null}
                  <View style={styles.routineMeta}>
                    <View style={styles.metaItem}>
                      <Feather name="calendar" size={12} color={theme.textSecondary} />
                      <ThemedText type="small" style={{ color: theme.textSecondary }}>
                        {activeRoutine.trainingDaysPerWeek} days/week
                      </ThemedText>
                    </View>
                    <View style={styles.metaItem}>
                      <Feather name="layers" size={12} color={theme.textSecondary} />
                      <ThemedText type="small" style={{ color: theme.textSecondary }}>
                        {activeRoutine.splitType || "Custom"}
                      </ThemedText>
                    </View>
                  </View>
                </View>
                <Feather name="chevron-right" size={20} color={theme.textSecondary} />
              </View>
            </Card>
          </View>
        ) : null}

        <View style={styles.section}>
          <ThemedText type="h4" style={styles.sectionTitle}>
            Saved Programs
          </ThemedText>
          {savedRoutines.length === 0 ? (
            <Card elevation={1} style={styles.emptyCard}>
              <View style={styles.emptyContent}>
                <Feather name="folder" size={32} color={theme.textSecondary} />
                <ThemedText type="body" style={styles.emptyText}>
                  {userRoutines.length === 0 ? "No programs yet" : "No saved programs"}
                </ThemedText>
                <ThemedText type="small" style={styles.emptySubtext}>
                  {userRoutines.length === 0 ? "Create your first program below" : "All your programs are active"}
                </ThemedText>
              </View>
            </Card>
          ) : (
            <View style={styles.routinesList}>
              {savedRoutines.map((routine) => (
                <Card
                  key={routine.id}
                  elevation={1}
                  onPress={() => navigation.navigate("RoutineDetail", { routineId: routine.id })}
                  style={styles.routineCard}
                >
                  <View style={styles.routineCardContent}>
                    <View style={styles.routineInfo}>
                      <View style={styles.routineHeader}>
                        <ThemedText type="h4" style={styles.routineName}>
                          {routine.name}
                        </ThemedText>
                      </View>
                      {routine.description ? (
                        <ThemedText type="small" style={[styles.routineDescription, { color: theme.textSecondary }]}>
                          {routine.description}
                        </ThemedText>
                      ) : null}
                      <View style={styles.routineMeta}>
                        <View style={styles.metaItem}>
                          <Feather name="calendar" size={12} color={theme.textSecondary} />
                          <ThemedText type="small" style={{ color: theme.textSecondary }}>
                            {routine.trainingDaysPerWeek} days/week
                          </ThemedText>
                        </View>
                        <View style={styles.metaItem}>
                          <Feather name="layers" size={12} color={theme.textSecondary} />
                          <ThemedText type="small" style={{ color: theme.textSecondary }}>
                            {routine.splitType || "Custom"}
                          </ThemedText>
                        </View>
                      </View>
                    </View>
                    <View style={styles.savedRoutineActions}>
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation?.();
                          handleActivateRoutine(routine.id);
                        }}
                        style={[styles.activateButton, { backgroundColor: theme.success + "20" }]}
                        disabled={activatingRoutineId === routine.id}
                      >
                        {activatingRoutineId === routine.id ? (
                          <ActivityIndicator size="small" color={theme.success} />
                        ) : (
                          <>
                            <Feather name="zap" size={14} color={theme.success} />
                            <ThemedText type="small" style={{ color: theme.success, fontWeight: "600" }}>
                              Activate
                            </ThemedText>
                          </>
                        )}
                      </Pressable>
                      <Feather name="chevron-right" size={20} color={theme.textSecondary} />
                    </View>
                  </View>
                </Card>
              ))}
            </View>
          )}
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
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation?.();
                    handleActivateTemplate('ppl');
                  }}
                  style={[styles.templateActivateButton, { backgroundColor: theme.success + "20" }]}
                  disabled={activatingTemplate === 'ppl'}
                >
                  {activatingTemplate === 'ppl' ? (
                    <ActivityIndicator size="small" color={theme.success} />
                  ) : (
                    <>
                      <Feather name="zap" size={12} color={theme.success} />
                      <ThemedText type="small" style={{ color: theme.success, fontWeight: "600" }}>
                        Activate
                      </ThemedText>
                    </>
                  )}
                </Pressable>
              </View>
            </Card>
            <Card elevation={1} style={styles.templateCard} onPress={() => handleTemplateSelect('upper_lower')}>
              <View style={styles.templateContent}>
                <View style={[styles.templateIcon, { backgroundColor: "#059669" + "20" }]}>
                  <ThemedText type="h4" style={{ color: "#059669" }}>U/L</ThemedText>
                </View>
                <ThemedText type="body">Upper Lower</ThemedText>
                <ThemedText type="small" style={styles.templateMeta}>4 days/week</ThemedText>
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation?.();
                    handleActivateTemplate('upper_lower');
                  }}
                  style={[styles.templateActivateButton, { backgroundColor: theme.success + "20" }]}
                  disabled={activatingTemplate === 'upper_lower'}
                >
                  {activatingTemplate === 'upper_lower' ? (
                    <ActivityIndicator size="small" color={theme.success} />
                  ) : (
                    <>
                      <Feather name="zap" size={12} color={theme.success} />
                      <ThemedText type="small" style={{ color: theme.success, fontWeight: "600" }}>
                        Activate
                      </ThemedText>
                    </>
                  )}
                </Pressable>
              </View>
            </Card>
            <Card elevation={1} style={styles.templateCard} onPress={() => handleTemplateSelect('full_body')}>
              <View style={styles.templateContent}>
                <View style={[styles.templateIcon, { backgroundColor: "#DC2626" + "20" }]}>
                  <ThemedText type="h4" style={{ color: "#DC2626" }}>FB</ThemedText>
                </View>
                <ThemedText type="body">Full Body</ThemedText>
                <ThemedText type="small" style={styles.templateMeta}>3 days/week</ThemedText>
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation?.();
                    handleActivateTemplate('full_body');
                  }}
                  style={[styles.templateActivateButton, { backgroundColor: theme.success + "20" }]}
                  disabled={activatingTemplate === 'full_body'}
                >
                  {activatingTemplate === 'full_body' ? (
                    <ActivityIndicator size="small" color={theme.success} />
                  ) : (
                    <>
                      <Feather name="zap" size={12} color={theme.success} />
                      <ThemedText type="small" style={{ color: theme.success, fontWeight: "600" }}>
                        Activate
                      </ThemedText>
                    </>
                  )}
                </Pressable>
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
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation?.();
                    handleActivateTemplate('strength_5x5');
                  }}
                  style={[styles.templateActivateButton, { backgroundColor: theme.success + "20" }]}
                  disabled={activatingTemplate === 'strength_5x5'}
                >
                  {activatingTemplate === 'strength_5x5' ? (
                    <ActivityIndicator size="small" color={theme.success} />
                  ) : (
                    <>
                      <Feather name="zap" size={12} color={theme.success} />
                      <ThemedText type="small" style={{ color: theme.success, fontWeight: "600" }}>
                        Activate
                      </ThemedText>
                    </>
                  )}
                </Pressable>
              </View>
            </Card>
          </View>
        </View>

        {historyRecords.length > 0 ? (
          <View style={styles.section}>
            <ThemedText type="h4" style={styles.sectionTitle}>
              Program History
            </ThemedText>
            <ThemedText type="small" style={[styles.sectionSubtitle, { marginBottom: Spacing.md }]}>
              Your program activation timeline
            </ThemedText>
            <View style={styles.historyList}>
              {historyRecords.slice(0, 10).map((record, index) => (
                <View key={record.id} style={styles.historyItem}>
                  <View style={[styles.historyDot, { backgroundColor: record.event === 'activation' ? theme.success : theme.textSecondary }]} />
                  {index < historyRecords.length - 1 ? (
                    <View style={[styles.historyLine, { backgroundColor: theme.divider }]} />
                  ) : null}
                  <View style={styles.historyContent}>
                    <View style={styles.historyHeader}>
                      <ThemedText type="body" style={styles.historyRoutineName}>
                        {record.routineName}
                      </ThemedText>
                      <View style={[
                        styles.historyEventBadge, 
                        { backgroundColor: (record.event === 'activation' ? theme.success : theme.textSecondary) + "20" }
                      ]}>
                        <ThemedText type="small" style={{ color: record.event === 'activation' ? theme.success : theme.textSecondary }}>
                          {record.event === 'activation' ? 'Activated' : 'Deactivated'}
                        </ThemedText>
                      </View>
                    </View>
                    <ThemedText type="small" style={{ color: theme.textSecondary }}>
                      {formatHistoryDate(record.event === 'activation' ? record.activatedAt : (record.deactivatedAt || record.activatedAt))}
                    </ThemedText>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : null}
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
  templateActivateButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    minWidth: 80,
    minHeight: 28,
  },
  savedRoutineActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  activateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    minWidth: 75,
    minHeight: 28,
    justifyContent: "center",
  },
  routinesList: {
    gap: Spacing.sm,
  },
  routineCard: {
    marginBottom: 0,
  },
  routineCardContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  routineInfo: {
    flex: 1,
  },
  routineHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  routineName: {
    flex: 1,
  },
  activeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  activeBadgeText: {
    ...Typography.small,
    fontSize: 10,
    fontWeight: "600",
  },
  routineDescription: {
    marginTop: 2,
  },
  routineMeta: {
    flexDirection: "row",
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  activeCard: {
    borderWidth: 2,
  },
  activeIconContainer: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  historyList: {
    gap: 0,
  },
  historyItem: {
    flexDirection: "row",
    position: "relative",
    paddingLeft: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  historyDot: {
    position: "absolute",
    left: 0,
    top: 4,
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  historyLine: {
    position: "absolute",
    left: 4,
    top: 16,
    width: 2,
    bottom: 0,
  },
  historyContent: {
    flex: 1,
  },
  historyHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    marginBottom: 2,
  },
  historyRoutineName: {
    fontWeight: "500",
  },
  historyEventBadge: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
});
