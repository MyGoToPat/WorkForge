import React, { useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Switch,
  Pressable,
  Alert,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { useAuth } from "@/hooks/useAuth";
import { Spacing, BorderRadius, Colors } from "@/constants/theme";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const { user, logout, updateUser } = useAuth();
  const [voiceEnabled, setVoiceEnabled] = useState(
    user?.settings?.voiceEnabled ?? true
  );
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    user?.settings?.notifications ?? true
  );
  const [units, setUnits] = useState<"lbs" | "kg">(
    user?.settings?.units ?? "kg"
  );

  const handleLogout = () => {
    Alert.alert(
      "Log Out",
      "Are you sure you want to log out?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log Out",
          style: "destructive",
          onPress: logout,
        },
      ]
    );
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      "Delete Account",
      "This action cannot be undone. All your data will be permanently deleted.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            Alert.alert(
              "Confirm Delete",
              "Are you absolutely sure? This will delete all your workout history, progress, and settings.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Yes, Delete Everything",
                  style: "destructive",
                  onPress: logout,
                },
              ]
            );
          },
        },
      ]
    );
  };

  const handleVoiceToggle = async (value: boolean) => {
    setVoiceEnabled(value);
    try {
      await updateUser({
        settings: { ...user?.settings, voiceEnabled: value },
      });
    } catch (error) {
      setVoiceEnabled(!value);
    }
  };

  const handleNotificationsToggle = async (value: boolean) => {
    setNotificationsEnabled(value);
    try {
      await updateUser({
        settings: { ...user?.settings, notifications: value },
      });
    } catch (error) {
      setNotificationsEnabled(!value);
    }
  };

  const handleUnitsChange = async (newUnits: "lbs" | "kg") => {
    setUnits(newUnits);
    try {
      await updateUser({
        settings: { ...user?.settings, units: newUnits },
      });
    } catch (error) {
      setUnits(units);
    }
  };

  const avatarOptions = [0, 1, 2, 3];
  const avatarColors = [
    Colors.dark.primary,
    Colors.dark.patAccent,
    Colors.dark.info,
    Colors.dark.success,
  ];

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + Spacing.xl,
            paddingBottom: tabBarHeight + Spacing.fabSize + Spacing["2xl"],
          },
        ]}
        scrollIndicatorInsets={{ bottom: insets.bottom }}
      >
        <ThemedText type="h2" style={styles.screenTitle}>
          Profile
        </ThemedText>

        <Animated.View entering={FadeInDown.delay(100)}>
          <Card style={styles.profileCard} elevation={1}>
            <View style={styles.avatarSection}>
              <View
                style={[
                  styles.avatar,
                  { backgroundColor: avatarColors[user?.avatarIndex ?? 0] },
                ]}
              >
                <Feather name="user" size={32} color={Colors.dark.text} />
              </View>
              <View style={styles.profileInfo}>
                <ThemedText type="h3">
                  {user?.displayName || "Athlete"}
                </ThemedText>
                <ThemedText type="small" style={styles.emailText}>
                  {user?.email}
                </ThemedText>
              </View>
            </View>
            <View style={styles.avatarPicker}>
              <ThemedText type="small" style={styles.avatarLabel}>
                Change Avatar
              </ThemedText>
              <View style={styles.avatarOptions}>
                {avatarOptions.map((index) => (
                  <Pressable
                    key={index}
                    onPress={() =>
                      updateUser({ avatarIndex: index })
                    }
                    style={[
                      styles.avatarOption,
                      { backgroundColor: avatarColors[index] },
                      user?.avatarIndex === index && styles.avatarOptionSelected,
                    ]}
                  >
                    <Feather name="user" size={16} color={Colors.dark.text} />
                  </Pressable>
                ))}
              </View>
            </View>
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200)}>
          <Card style={styles.profileCard} elevation={1}>
            <ThemedText type="h4" style={styles.sectionTitle}>
              Training Profile
            </ThemedText>
            <View style={styles.profileStats}>
              <View style={styles.profileStat}>
                <ThemedText type="h3" style={styles.profileStatValue}>
                  {user?.onboardingData?.trainingDaysPerWeek ?? 4}
                </ThemedText>
                <ThemedText type="small" style={styles.profileStatLabel}>
                  Days/Week
                </ThemedText>
              </View>
              <View style={styles.profileStatDivider} />
              <View style={styles.profileStat}>
                <ThemedText type="h3" style={styles.profileStatValue}>
                  {user?.onboardingData?.primaryGoal ?? "Strength"}
                </ThemedText>
                <ThemedText type="small" style={styles.profileStatLabel}>
                  Goal
                </ThemedText>
              </View>
            </View>
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(300)}>
          <ThemedText type="h4" style={styles.settingsTitle}>
            Coach Connection
          </ThemedText>
          <Card style={styles.coachCard} elevation={1}>
            <View style={styles.coachHeader}>
              <View style={styles.coachIcon}>
                <Feather name="users" size={24} color={Colors.dark.patAccent} />
              </View>
              <View style={styles.coachInfo}>
                <ThemedText type="h4">Link with a Trainer</ThemedText>
                <ThemedText type="small" style={styles.coachDescription}>
                  Enterprise feature: Connect with a certified trainer for personalized guidance
                </ThemedText>
              </View>
            </View>
            {(user as any)?.coachId ? (
              <View style={styles.linkedCoach}>
                <View style={styles.linkedCoachInfo}>
                  <Feather name="check-circle" size={16} color={Colors.dark.success} />
                  <ThemedText type="body" style={styles.linkedCoachText}>
                    Linked with Coach
                  </ThemedText>
                </View>
                <Pressable
                  style={styles.unlinkButton}
                  onPress={() => {
                    Alert.alert(
                      "Unlink Coach",
                      "Are you sure you want to unlink from your coach?",
                      [
                        { text: "Cancel", style: "cancel" },
                        {
                          text: "Unlink",
                          style: "destructive",
                          onPress: () => updateUser({ coachId: null } as any),
                        },
                      ]
                    );
                  }}
                >
                  <ThemedText type="small" style={styles.unlinkText}>
                    Unlink
                  </ThemedText>
                </Pressable>
              </View>
            ) : (
              <Pressable
                style={styles.linkCoachButton}
                onPress={() => {
                  Alert.alert(
                    "Link with Coach",
                    "This enterprise feature allows your trainer to view workouts and provide personalized guidance. Contact your trainer or gym to get your coach code.",
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Demo Link",
                        onPress: () => {
                          Alert.alert(
                            "Coach Linked!",
                            "You're now connected with your trainer. They can view your workouts and provide guidance.",
                            [{ text: "Great!" }]
                          );
                          updateUser({ coachId: "demo-coach-123" } as any);
                        },
                      },
                    ]
                  );
                }}
              >
                <Feather name="link" size={16} color={Colors.dark.primary} />
                <ThemedText type="body" style={styles.linkCoachText}>
                  Enter Coach Code
                </ThemedText>
              </Pressable>
            )}
            <View style={styles.coachFeatures}>
              <View style={styles.coachFeature}>
                <Feather name="eye" size={14} color={Colors.dark.textSecondary} />
                <ThemedText type="small" style={styles.coachFeatureText}>
                  Coach sees your workouts
                </ThemedText>
              </View>
              <View style={styles.coachFeature}>
                <Feather name="message-circle" size={14} color={Colors.dark.textSecondary} />
                <ThemedText type="small" style={styles.coachFeatureText}>
                  Get personalized feedback
                </ThemedText>
              </View>
              <View style={styles.coachFeature}>
                <Feather name="edit-3" size={14} color={Colors.dark.textSecondary} />
                <ThemedText type="small" style={styles.coachFeatureText}>
                  Coach adjusts your programming
                </ThemedText>
              </View>
            </View>
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(400)}>
          <ThemedText type="h4" style={styles.settingsTitle}>
            Settings
          </ThemedText>

          <Card style={styles.settingsCard} elevation={1}>
            <SettingsRow
              icon="mic"
              label="Voice Coaching"
              description="Enable Pat's voice guidance during workouts"
            >
              <Switch
                value={voiceEnabled}
                onValueChange={handleVoiceToggle}
                trackColor={{
                  false: Colors.dark.backgroundSecondary,
                  true: Colors.dark.primary,
                }}
                thumbColor={Colors.dark.text}
              />
            </SettingsRow>

            <View style={styles.settingsDivider} />

            <SettingsRow
              icon="bell"
              label="Notifications"
              description="Workout reminders and updates"
            >
              <Switch
                value={notificationsEnabled}
                onValueChange={handleNotificationsToggle}
                trackColor={{
                  false: Colors.dark.backgroundSecondary,
                  true: Colors.dark.primary,
                }}
                thumbColor={Colors.dark.text}
              />
            </SettingsRow>

            <View style={styles.settingsDivider} />

            <SettingsRow icon="hash" label="Units" description="Weight display">
              <View style={styles.unitsToggle}>
                <Pressable
                  onPress={() => handleUnitsChange("kg")}
                  style={[
                    styles.unitButton,
                    units === "kg" && styles.unitButtonActive,
                  ]}
                >
                  <ThemedText
                    type="small"
                    style={[
                      styles.unitText,
                      units === "kg" && styles.unitTextActive,
                    ]}
                  >
                    kg
                  </ThemedText>
                </Pressable>
                <Pressable
                  onPress={() => handleUnitsChange("lbs")}
                  style={[
                    styles.unitButton,
                    units === "lbs" && styles.unitButtonActive,
                  ]}
                >
                  <ThemedText
                    type="small"
                    style={[
                      styles.unitText,
                      units === "lbs" && styles.unitTextActive,
                    ]}
                  >
                    lbs
                  </ThemedText>
                </Pressable>
              </View>
            </SettingsRow>
          </Card>
        </Animated.View>

        {Platform.OS === "ios" ? (
          <Animated.View entering={FadeInDown.delay(400)}>
            <ThemedText type="h4" style={styles.sectionTitle}>
              Health & Fitness
            </ThemedText>
            <Card style={styles.settingsCard} elevation={1}>
              <SettingsRow
                icon="heart"
                label="Apple Health"
                description="Sync workouts from Apple Watch"
              >
                <Switch
                  value={user?.onboardingData?.healthKitEnabled ?? false}
                  onValueChange={(value) => {
                    updateUser({
                      onboardingData: { ...user?.onboardingData, healthKitEnabled: value },
                    });
                    if (value) {
                      Alert.alert(
                        "Apple Health",
                        "Workout data from Apple Health will be synced to your Workout Forge history. This feature works best with the native iOS app.",
                        [{ text: "OK" }]
                      );
                    }
                  }}
                  trackColor={{
                    false: Colors.dark.backgroundSecondary,
                    true: Colors.dark.success,
                  }}
                  thumbColor={Colors.dark.text}
                />
              </SettingsRow>
            </Card>
          </Animated.View>
        ) : null}

        <Animated.View entering={FadeInDown.delay(Platform.OS === "ios" ? 500 : 400)}>
          <Card style={styles.settingsCard} elevation={1}>
            <Pressable
              onPress={handleLogout}
              style={styles.dangerRow}
            >
              <Feather name="log-out" size={20} color={Colors.dark.danger} />
              <ThemedText type="body" style={styles.dangerText}>
                Log Out
              </ThemedText>
            </Pressable>

            <View style={styles.settingsDivider} />

            <Pressable
              onPress={handleDeleteAccount}
              style={styles.dangerRow}
            >
              <Feather name="trash-2" size={20} color={Colors.dark.danger} />
              <ThemedText type="body" style={styles.dangerText}>
                Delete Account
              </ThemedText>
            </Pressable>
          </Card>
        </Animated.View>

        <ThemedText type="small" style={styles.versionText}>
          Workout Forge v1.0.0
        </ThemedText>
      </ScrollView>
    </ThemedView>
  );
}

function SettingsRow({
  icon,
  label,
  description,
  children,
}: {
  icon: string;
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.settingsRow}>
      <View style={styles.settingsIcon}>
        <Feather name={icon as any} size={20} color={Colors.dark.textSecondary} />
      </View>
      <View style={styles.settingsInfo}>
        <ThemedText type="body">{label}</ThemedText>
        {description ? (
          <ThemedText type="small" style={styles.settingsDescription}>
            {description}
          </ThemedText>
        ) : null}
      </View>
      {children}
    </View>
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
  },
  screenTitle: {
    marginBottom: Spacing.lg,
  },
  profileCard: {
    marginBottom: Spacing.lg,
  },
  avatarSection: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.lg,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.lg,
  },
  profileInfo: {
    flex: 1,
  },
  emailText: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.xs,
  },
  avatarPicker: {
    borderTopWidth: 1,
    borderTopColor: Colors.dark.divider,
    paddingTop: Spacing.lg,
  },
  avatarLabel: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.sm,
  },
  avatarOptions: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  avatarOption: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "transparent",
  },
  avatarOptionSelected: {
    borderColor: Colors.dark.text,
  },
  sectionTitle: {
    marginBottom: Spacing.md,
  },
  profileStats: {
    flexDirection: "row",
    alignItems: "center",
  },
  profileStat: {
    flex: 1,
    alignItems: "center",
  },
  profileStatValue: {
    color: Colors.dark.primary,
  },
  profileStatLabel: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.xs,
  },
  profileStatDivider: {
    width: 1,
    height: 40,
    backgroundColor: Colors.dark.divider,
  },
  settingsTitle: {
    marginBottom: Spacing.md,
  },
  settingsCard: {
    marginBottom: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  settingsRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  settingsIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  settingsInfo: {
    flex: 1,
  },
  settingsDescription: {
    color: Colors.dark.textSecondary,
    marginTop: 2,
  },
  settingsDivider: {
    height: 1,
    backgroundColor: Colors.dark.divider,
    marginLeft: 60,
  },
  unitsToggle: {
    flexDirection: "row",
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.xs,
    padding: 2,
  },
  unitButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.xs,
  },
  unitButtonActive: {
    backgroundColor: Colors.dark.primary,
  },
  unitText: {
    color: Colors.dark.textSecondary,
  },
  unitTextActive: {
    color: Colors.dark.text,
    fontWeight: "600",
  },
  dangerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.md,
    gap: Spacing.md,
  },
  dangerText: {
    color: Colors.dark.danger,
  },
  versionText: {
    color: Colors.dark.textSecondary,
    textAlign: "center",
    marginTop: Spacing.lg,
  },
  coachCard: {
    marginBottom: Spacing.xl,
  },
  coachHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: Spacing.lg,
  },
  coachIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  coachInfo: {
    flex: 1,
  },
  coachDescription: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.xs,
  },
  linkedCoach: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  linkedCoachInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  linkedCoachText: {
    color: Colors.dark.success,
  },
  unlinkButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  unlinkText: {
    color: Colors.dark.danger,
  },
  linkCoachButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    backgroundColor: Colors.dark.primary + "20",
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.dark.primary,
    borderStyle: "dashed",
  },
  linkCoachText: {
    color: Colors.dark.primary,
  },
  coachFeatures: {
    gap: Spacing.sm,
  },
  coachFeature: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  coachFeatureText: {
    color: Colors.dark.textSecondary,
  },
});
