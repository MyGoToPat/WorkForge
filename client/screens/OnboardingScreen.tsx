import React, { useState } from "react";
import {
  View,
  StyleSheet,
  TextInput,
  ScrollView,
  Pressable,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Button } from "@/components/Button";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useAuth } from "@/hooks/useAuth";
import { Spacing, BorderRadius, Colors, Typography } from "@/constants/theme";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const GOALS = [
  { id: "strength", label: "Build Strength", icon: "zap" },
  { id: "hypertrophy", label: "Build Muscle", icon: "trending-up" },
  { id: "endurance", label: "Improve Endurance", icon: "heart" },
  { id: "general", label: "General Fitness", icon: "target" },
];

const EQUIPMENT = [
  { id: "barbell", label: "Barbell" },
  { id: "dumbbells", label: "Dumbbells" },
  { id: "cables", label: "Cable Machine" },
  { id: "machines", label: "Machines" },
  { id: "bodyweight", label: "Bodyweight" },
  { id: "kettlebell", label: "Kettlebell" },
];

const TRAINING_DAYS = [2, 3, 4, 5, 6];

const MOCK_CREDENTIALS = {
  email: "info@hipat.app",
  password: "admin123",
};

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [selectedEquipment, setSelectedEquipment] = useState<string[]>([]);
  const [trainingDays, setTrainingDays] = useState(4);
  const [isLoading, setIsLoading] = useState(false);

  const handleGoalToggle = (goalId: string) => {
    setSelectedGoals((prev) =>
      prev.includes(goalId)
        ? prev.filter((g) => g !== goalId)
        : [...prev, goalId]
    );
  };

  const handleEquipmentToggle = (equipId: string) => {
    setSelectedEquipment((prev) =>
      prev.includes(equipId)
        ? prev.filter((e) => e !== equipId)
        : [...prev, equipId]
    );
  };

  const handleNext = () => {
    if (step < 3) {
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    if (step > 0) {
      setStep(step - 1);
    }
  };

  const handleComplete = async () => {
    if (!email.trim() || !password.trim()) return;
    setIsLoading(true);
    setLoginError("");
    
    if (email.trim() === MOCK_CREDENTIALS.email && password === MOCK_CREDENTIALS.password) {
      try {
        await login(email.trim());
      } catch (error) {
        console.error("Login failed:", error);
        setLoginError("Something went wrong. Please try again.");
      }
    } else {
      setLoginError("Invalid email or password. Try info@hipat.app / admin123");
    }
    setIsLoading(false);
  };

  const canProceed = () => {
    switch (step) {
      case 0:
        return true;
      case 1:
        return selectedGoals.length > 0;
      case 2:
        return selectedEquipment.length > 0;
      case 3:
        return email.trim().length > 0 && password.trim().length > 0;
      default:
        return false;
    }
  };

  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <Animated.View entering={FadeInDown.delay(200)} style={styles.stepContainer}>
            <View style={styles.patAvatarContainer}>
              <View style={styles.patAvatar}>
                <Feather name="cpu" size={48} color={Colors.dark.patAccent} />
              </View>
            </View>
            <ThemedText type="h1" style={styles.title}>
              Meet Pat
            </ThemedText>
            <ThemedText type="body" style={styles.subtitle}>
              Your AI strength coach with PhD-level expertise in exercise science
            </ThemedText>
            <View style={styles.featureList}>
              <FeatureItem icon="target" text="Personalized programming" />
              <FeatureItem icon="mic" text="Voice coaching during workouts" />
              <FeatureItem icon="trending-up" text="Auto-regulated progression" />
              <FeatureItem icon="activity" text="Recovery-aware adjustments" />
            </View>
          </Animated.View>
        );
      case 1:
        return (
          <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContainer}>
            <ThemedText type="h2" style={styles.questionTitle}>
              What are your goals?
            </ThemedText>
            <ThemedText type="body" style={styles.subtitle}>
              Select all that apply
            </ThemedText>
            <View style={styles.optionsGrid}>
              {GOALS.map((goal) => (
                <GoalCard
                  key={goal.id}
                  {...goal}
                  selected={selectedGoals.includes(goal.id)}
                  onPress={() => handleGoalToggle(goal.id)}
                />
              ))}
            </View>
          </Animated.View>
        );
      case 2:
        return (
          <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContainer}>
            <ThemedText type="h2" style={styles.questionTitle}>
              What equipment do you have?
            </ThemedText>
            <View style={styles.chipsContainer}>
              {EQUIPMENT.map((equip) => (
                <EquipmentChip
                  key={equip.id}
                  {...equip}
                  selected={selectedEquipment.includes(equip.id)}
                  onPress={() => handleEquipmentToggle(equip.id)}
                />
              ))}
            </View>
            <View style={styles.daysSection}>
              <ThemedText type="h4" style={styles.daysLabel}>
                Training days per week
              </ThemedText>
              <View style={styles.daysSelector}>
                {TRAINING_DAYS.map((day) => (
                  <DayButton
                    key={day}
                    day={day}
                    selected={trainingDays === day}
                    onPress={() => setTrainingDays(day)}
                  />
                ))}
              </View>
            </View>
          </Animated.View>
        );
      case 3:
        return (
          <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContainer}>
            <ThemedText type="h2" style={styles.questionTitle}>
              Sign In
            </ThemedText>
            <ThemedText type="body" style={styles.subtitle}>
              Enter your credentials to continue
            </ThemedText>
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor={Colors.dark.textSecondary}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
            <TextInput
              style={[styles.input, { marginTop: Spacing.md }]}
              placeholder="Password"
              placeholderTextColor={Colors.dark.textSecondary}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="password"
            />
            {loginError ? (
              <ThemedText type="small" style={styles.errorText}>
                {loginError}
              </ThemedText>
            ) : null}
            <View style={styles.hintContainer}>
              <Feather name="info" size={14} color={Colors.dark.textSecondary} />
              <ThemedText type="small" style={styles.hintText}>
                Demo: info@hipat.app / admin123
              </ThemedText>
            </View>
          </Animated.View>
        );
      default:
        return null;
    }
  };

  return (
    <ThemedView style={styles.container}>
      <KeyboardAwareScrollViewCompat
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + Spacing.xl, paddingBottom: insets.bottom + Spacing.xl },
        ]}
      >
        <View style={styles.progressContainer}>
          {[0, 1, 2, 3].map((i) => (
            <View
              key={i}
              style={[
                styles.progressDot,
                i === step && styles.progressDotActive,
                i < step && styles.progressDotComplete,
              ]}
            />
          ))}
        </View>

        {renderStep()}

        <View style={styles.buttonContainer}>
          {step > 0 && (
            <Pressable onPress={handleBack} style={styles.backButton}>
              <Feather name="arrow-left" size={20} color={Colors.dark.text} />
              <ThemedText type="body" style={styles.backText}>
                Back
              </ThemedText>
            </Pressable>
          )}
          {step < 3 ? (
            <Button
              onPress={handleNext}
              disabled={!canProceed()}
              style={[styles.nextButton, step === 0 && { marginLeft: 0, flex: 1 }]}
            >
              {step === 0 ? "Get Started" : "Continue"}
            </Button>
          ) : (
            <Button
              onPress={handleComplete}
              disabled={!canProceed() || isLoading}
              style={styles.nextButton}
            >
              {isLoading ? "Creating Account..." : "Create Account"}
            </Button>
          )}
        </View>
      </KeyboardAwareScrollViewCompat>
    </ThemedView>
  );
}

function FeatureItem({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.featureItem}>
      <Feather name={icon as any} size={20} color={Colors.dark.primary} />
      <ThemedText type="body" style={styles.featureText}>
        {text}
      </ThemedText>
    </View>
  );
}

function GoalCard({
  id,
  label,
  icon,
  selected,
  onPress,
}: {
  id: string;
  label: string;
  icon: string;
  selected: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={() => {
        scale.value = withSpring(0.95, { damping: 15, stiffness: 200 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 15, stiffness: 200 });
      }}
      style={[
        styles.goalCard,
        selected && styles.goalCardSelected,
        animatedStyle,
      ]}
    >
      {selected ? (
        <View style={styles.checkBadge}>
          <Feather name="check" size={14} color={Colors.dark.text} />
        </View>
      ) : null}
      <View style={[styles.goalIcon, selected && styles.goalIconSelected]}>
        <Feather
          name={icon as any}
          size={24}
          color={selected ? Colors.dark.primary : Colors.dark.textSecondary}
        />
      </View>
      <ThemedText
        type="body"
        style={[styles.goalLabel, selected && styles.goalLabelSelected]}
      >
        {label}
      </ThemedText>
    </AnimatedPressable>
  );
}

function EquipmentChip({
  id,
  label,
  selected,
  onPress,
}: {
  id: string;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <ThemedText
        type="small"
        style={[styles.chipText, selected && styles.chipTextSelected]}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

function DayButton({
  day,
  selected,
  onPress,
}: {
  day: number;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.dayButton, selected && styles.dayButtonSelected]}
    >
      <ThemedText
        type="h4"
        style={[styles.dayText, selected && styles.dayTextSelected]}
      >
        {day}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.backgroundRoot,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.xl,
  },
  progressContainer: {
    flexDirection: "row",
    justifyContent: "center",
    gap: Spacing.sm,
    marginBottom: Spacing["2xl"],
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.dark.backgroundTertiary,
  },
  progressDotActive: {
    width: 24,
    backgroundColor: Colors.dark.primary,
  },
  progressDotComplete: {
    backgroundColor: Colors.dark.primary,
  },
  stepContainer: {
    flex: 1,
    alignItems: "center",
  },
  patAvatarContainer: {
    marginBottom: Spacing.xl,
  },
  patAvatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: Colors.dark.patAccent,
  },
  title: {
    textAlign: "center",
    marginBottom: Spacing.md,
  },
  subtitle: {
    textAlign: "center",
    color: Colors.dark.textSecondary,
    marginBottom: Spacing["2xl"],
    paddingHorizontal: Spacing.lg,
  },
  featureList: {
    gap: Spacing.lg,
    width: "100%",
    maxWidth: 300,
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  featureText: {
    color: Colors.dark.text,
  },
  questionTitle: {
    textAlign: "center",
    marginBottom: Spacing["2xl"],
  },
  optionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.md,
    justifyContent: "center",
    width: "100%",
  },
  goalCard: {
    width: "45%",
    aspectRatio: 1,
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.lg,
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.lg,
    borderWidth: 2,
    borderColor: "transparent",
  },
  goalCardSelected: {
    borderColor: Colors.dark.primary,
    backgroundColor: Colors.dark.backgroundSecondary,
  },
  checkBadge: {
    position: "absolute",
    top: Spacing.sm,
    right: Spacing.sm,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.dark.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  goalIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.md,
  },
  goalIconSelected: {
    backgroundColor: Colors.dark.backgroundTertiary,
  },
  goalLabel: {
    textAlign: "center",
    color: Colors.dark.textSecondary,
  },
  goalLabelSelected: {
    color: Colors.dark.text,
    fontWeight: "600",
  },
  chipsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
    justifyContent: "center",
    marginBottom: Spacing["2xl"],
  },
  chip: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.dark.backgroundDefault,
    borderWidth: 1,
    borderColor: Colors.dark.divider,
  },
  chipSelected: {
    backgroundColor: Colors.dark.primary,
    borderColor: Colors.dark.primary,
  },
  chipText: {
    color: Colors.dark.textSecondary,
  },
  chipTextSelected: {
    color: Colors.dark.text,
    fontWeight: "600",
  },
  daysSection: {
    width: "100%",
    alignItems: "center",
  },
  daysLabel: {
    marginBottom: Spacing.lg,
    color: Colors.dark.textSecondary,
  },
  daysSelector: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  dayButton: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.backgroundDefault,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "transparent",
  },
  dayButtonSelected: {
    borderColor: Colors.dark.primary,
    backgroundColor: Colors.dark.backgroundSecondary,
  },
  dayText: {
    color: Colors.dark.textSecondary,
  },
  dayTextSelected: {
    color: Colors.dark.primary,
  },
  input: {
    width: "100%",
    height: Spacing.inputHeight,
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg,
    color: Colors.dark.text,
    fontSize: Typography.body.fontSize,
    borderWidth: 1,
    borderColor: Colors.dark.divider,
  },
  buttonContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.lg,
    marginTop: Spacing["2xl"],
    paddingBottom: Spacing.xl,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
  },
  backText: {
    color: Colors.dark.text,
  },
  nextButton: {
    flex: 1,
    marginLeft: "auto",
  },
  errorText: {
    color: Colors.dark.danger,
    marginTop: Spacing.md,
    textAlign: "center",
  },
  hintContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    backgroundColor: Colors.dark.backgroundSecondary,
    padding: Spacing.md,
    borderRadius: BorderRadius.sm,
  },
  hintText: {
    color: Colors.dark.textSecondary,
  },
});
