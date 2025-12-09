import React, { useState, useRef, useCallback } from "react";
import {
  View,
  StyleSheet,
  TextInput,
  ScrollView,
  Pressable,
  Platform,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  interpolate,
} from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Button } from "@/components/Button";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useAuth } from "@/hooks/useAuth";
import { Spacing, BorderRadius, Colors, Typography } from "@/constants/theme";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const { width: SCREEN_WIDTH } = Dimensions.get("window");
const ITEM_HEIGHT = 44;
const PICKER_HEIGHT = ITEM_HEIGHT * 5;

const MOCK_CREDENTIALS = {
  email: "info@hipat.app",
  password: "admin123",
};

const TOTAL_STEPS = 16;

const TRAINING_CHALLENGES = [
  { id: "plateau", label: "I've hit a plateau" },
  { id: "consistency", label: "Not consistent or too busy" },
  { id: "recovery", label: "Poor recovery or bad sleep" },
  { id: "motivation", label: "Lack of motivation" },
  { id: "knowledge", label: "Unsure what actually works" },
  { id: "injuries", label: "Struggling with pain or injuries" },
  { id: "nutrition", label: "Poor nutrition habits" },
];

const CONDITION_SUGGESTIONS = [
  "Shoulder pain",
  "I'm pregnant",
  "Travel often",
  "Back pain",
  "Knee issues",
  "Limited time",
];

const generateNextWorkoutDates = () => {
  const today = new Date();
  const options: { id: string; label: string; value: string }[] = [];
  
  options.push({
    id: "today",
    label: "Today",
    value: today.toISOString().split("T")[0],
  });
  
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  options.push({
    id: "tomorrow",
    label: "Tomorrow",
    value: tomorrow.toISOString().split("T")[0],
  });
  
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  
  for (let i = 2; i <= 6; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() + i);
    options.push({
      id: `day_${i}`,
      label: `${dayNames[date.getDay()]} ${monthNames[date.getMonth()]} ${date.getDate()}`,
      value: date.toISOString().split("T")[0],
    });
  }
  
  return options;
};

const EXPERIENCE_LEVELS = [
  { id: "beginner", label: "Beginner", description: "New to strength training" },
  { id: "intermediate", label: "Intermediate", description: "1-3 years of training" },
  { id: "advanced", label: "Advanced", description: "3+ years consistent training" },
];

const TRAINING_FREQUENCIES = [
  { id: "2", label: "2 days/week", value: 2 },
  { id: "3", label: "3 days/week", value: 3 },
  { id: "4", label: "4 days/week", value: 4 },
  { id: "5", label: "5 days/week", value: 5 },
  { id: "6", label: "6 days/week", value: 6 },
];

const SESSION_DURATIONS = [
  { id: "30", label: "30 minutes", value: 30 },
  { id: "45", label: "45 minutes", value: 45 },
  { id: "60", label: "60 minutes", value: 60 },
  { id: "75", label: "75 minutes", value: 75 },
  { id: "90", label: "90+ minutes", value: 90 },
];

const GOALS = [
  { id: "strength", label: "Build Strength", icon: "zap" },
  { id: "hypertrophy", label: "Build Muscle", icon: "trending-up" },
  { id: "endurance", label: "Improve Endurance", icon: "heart" },
  { id: "general", label: "General Fitness", icon: "target" },
  { id: "weight_loss", label: "Lose Weight", icon: "activity" },
  { id: "athletic", label: "Athletic Performance", icon: "award" },
];

const EQUIPMENT_TIERS = [
  { id: "home_minimal", label: "Home Minimal", description: "Dumbbells, bands, bodyweight", icon: "home" },
  { id: "home_gym", label: "Home Gym", description: "Barbell, rack, bench, dumbbells", icon: "box" },
  { id: "commercial_gym", label: "Commercial Gym", description: "Full access to machines and free weights", icon: "grid" },
];

const MEDICAL_CONDITIONS = [
  "Back pain",
  "Shoulder injury",
  "Knee issues",
  "Hip issues",
  "Heart condition",
  "High blood pressure",
  "Diabetes",
  "None",
];

const SLEEP_HOURS = ["5 or less", "6 hours", "7 hours", "8 hours", "9+ hours"];

const generateHeightFeet = () => Array.from({ length: 4 }, (_, i) => i + 4);
const generateHeightInches = () => Array.from({ length: 12 }, (_, i) => i);
const generateWeightLbs = () => Array.from({ length: 301 }, (_, i) => i + 80);
const generateWeightKg = () => Array.from({ length: 150 }, (_, i) => i + 35);
const generateAges = () => Array.from({ length: 70 }, (_, i) => i + 13);

type OnboardingData = {
  experienceLevel: string;
  trainingFrequency: number;
  sessionDuration: number;
  age: number;
  heightFeet: number;
  heightInches: number;
  weightLbs: number;
  weightKg: number;
  sleepHours: string;
  medicalConditions: string[];
  goals: string[];
  equipmentTier: string;
  weightUnit: "lb" | "kg";
  distanceUnit: "mi" | "km";
  referralCode: string;
  notificationsEnabled: boolean;
  trainingConditions: string;
  trainingChallenges: string[];
  plannedStartDate: string;
  healthKitEnabled: boolean;
};

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { login, signup } = useAuth();
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loginError, setLoginError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");

  const [onboardingData, setOnboardingData] = useState<OnboardingData>({
    experienceLevel: "",
    trainingFrequency: 4,
    sessionDuration: 60,
    age: 30,
    heightFeet: 5,
    heightInches: 10,
    weightLbs: 170,
    weightKg: 77,
    sleepHours: "7 hours",
    medicalConditions: [],
    goals: [],
    equipmentTier: "",
    weightUnit: "lb",
    distanceUnit: "mi",
    referralCode: "",
    notificationsEnabled: false,
    trainingConditions: "",
    trainingChallenges: [],
    plannedStartDate: generateNextWorkoutDates()[1].value,
    healthKitEnabled: false,
  });

  const updateData = useCallback(<K extends keyof OnboardingData>(key: K, value: OnboardingData[K]) => {
    setOnboardingData(prev => ({ ...prev, [key]: value }));
  }, []);

  const toggleGoal = (goalId: string) => {
    setOnboardingData(prev => ({
      ...prev,
      goals: prev.goals.includes(goalId)
        ? prev.goals.filter(g => g !== goalId)
        : [...prev.goals, goalId]
    }));
  };

  const toggleMedicalCondition = (condition: string) => {
    setOnboardingData(prev => {
      if (condition === "None") {
        return { ...prev, medicalConditions: prev.medicalConditions.includes("None") ? [] : ["None"] };
      }
      const filtered = prev.medicalConditions.filter(c => c !== "None");
      return {
        ...prev,
        medicalConditions: filtered.includes(condition)
          ? filtered.filter(c => c !== condition)
          : [...filtered, condition]
      };
    });
  };

  const toggleTrainingChallenge = (challengeId: string) => {
    setOnboardingData(prev => ({
      ...prev,
      trainingChallenges: prev.trainingChallenges.includes(challengeId)
        ? prev.trainingChallenges.filter(c => c !== challengeId)
        : [...prev.trainingChallenges, challengeId]
    }));
  };

  const appendConditionSuggestion = (suggestion: string) => {
    setOnboardingData(prev => {
      const currentText = prev.trainingConditions.trim();
      const newText = currentText ? `${currentText}, ${suggestion.toLowerCase()}` : suggestion;
      return { ...prev, trainingConditions: newText };
    });
  };

  const handleNext = () => {
    if (step < TOTAL_STEPS - 1) {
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
    if (password.trim().length < 6) {
      setLoginError("Password must be at least 6 characters");
      return;
    }
    setIsLoading(true);
    setLoginError("");

    try {
      if (authMode === "signup") {
        await signup(email.trim(), password, displayName.trim() || undefined, onboardingData);
      } else {
        await login(email.trim(), password, onboardingData);
      }
    } catch (error: any) {
      console.error("Auth failed:", error);
      const message = error?.message || "";
      if (message.includes("409") || message.includes("already registered")) {
        setLoginError("Email already registered. Try logging in instead.");
      } else if (message.includes("401") || message.includes("Invalid")) {
        setLoginError("Invalid email or password.");
      } else {
        setLoginError("Something went wrong. Please try again.");
      }
    }
    setIsLoading(false);
  };

  const canProceed = (): boolean => {
    switch (step) {
      case 0: return true;
      case 1: return onboardingData.experienceLevel !== "";
      case 2: return true;
      case 3: return true;
      case 4: return true;
      case 5: return true;
      case 6: return true;
      case 7: return onboardingData.goals.length > 0;
      case 8: return true;
      case 9: return true;
      case 10: return onboardingData.equipmentTier !== "";
      case 11: return true;
      case 12: return onboardingData.plannedStartDate !== "";
      case 13: return true;
      case 14: return true;
      case 15: return email.trim().length > 0 && password.trim().length > 0;
      default: return false;
    }
  };

  const getStepTitle = () => {
    switch (step) {
      case 0: return "";
      case 1: return "Training Experience";
      case 2: return "Training Frequency";
      case 3: return "Session Duration";
      case 4: return "How old are you?";
      case 5: return "Height & Weight";
      case 6: return "Sleep & Recovery";
      case 7: return "What are your goals?";
      case 8: return "Training Conditions";
      case 9: return "Training Challenges";
      case 10: return "Equipment Access";
      case 11: return "What units do you prefer?";
      case 12: return "Next Workout";
      case 13: return "Apple Health";
      case 14: return "Stay on track";
      case 15: return "Save your progress";
      default: return "";
    }
  };

  const getStepSubtitle = () => {
    switch (step) {
      case 0: return "";
      case 1: return "Help us understand your training background";
      case 2: return "How many days per week can you train?";
      case 3: return "How long are your typical workouts?";
      case 4: return "This helps us tailor your programming";
      case 5: return "This will be used to tailor your training to your body. You can always update this.";
      case 6: return "Recovery is as important as training";
      case 7: return "Select all that apply";
      case 8: return "Any conditions that affect your training?";
      case 9: return "What are your biggest training challenges?";
      case 10: return "What equipment do you have access to?";
      case 11: return "To ensure Workout Forge displays values in your preferred units.";
      case 12: return "When are you planning to workout next?";
      case 13: return "Connect to sync workouts and recovery data";
      case 14: return "Enable notifications to get workout reminders and coaching tips";
      case 15: return "Create an account with Apple or your phone number to continue";
      default: return "";
    }
  };

  const renderProgressBar = () => {
    const progress = (step + 1) / TOTAL_STEPS;
    return (
      <View style={styles.progressBarContainer}>
        {step > 0 ? (
          <Pressable onPress={handleBack} style={styles.backArrow}>
            <Feather name="arrow-left" size={24} color={Colors.dark.text} />
          </Pressable>
        ) : (
          <View style={styles.backArrow} />
        )}
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </View>
      </View>
    );
  };

  const renderStep = () => {
    switch (step) {
      case 0:
        return <WelcomeStep />;
      case 1:
        return (
          <ExperienceLevelStep
            selected={onboardingData.experienceLevel}
            onSelect={(level) => updateData("experienceLevel", level)}
          />
        );
      case 2:
        return (
          <SingleSelectStep
            options={TRAINING_FREQUENCIES}
            selected={onboardingData.trainingFrequency.toString()}
            onSelect={(id) => updateData("trainingFrequency", parseInt(id))}
          />
        );
      case 3:
        return (
          <SingleSelectStep
            options={SESSION_DURATIONS}
            selected={onboardingData.sessionDuration.toString()}
            onSelect={(id) => updateData("sessionDuration", parseInt(id))}
          />
        );
      case 4:
        return (
          <AgePickerStep
            age={onboardingData.age}
            onAgeChange={(age) => updateData("age", age)}
          />
        );
      case 5:
        return (
          <HeightWeightStep
            heightFeet={onboardingData.heightFeet}
            heightInches={onboardingData.heightInches}
            weightLbs={onboardingData.weightLbs}
            weightUnit={onboardingData.weightUnit}
            onHeightFeetChange={(v) => updateData("heightFeet", v)}
            onHeightInchesChange={(v) => updateData("heightInches", v)}
            onWeightChange={(v) => updateData("weightLbs", v)}
          />
        );
      case 6:
        return (
          <SleepMedicalStep
            sleepHours={onboardingData.sleepHours}
            medicalConditions={onboardingData.medicalConditions}
            onSleepChange={(v) => updateData("sleepHours", v)}
            onConditionToggle={toggleMedicalCondition}
          />
        );
      case 7:
        return (
          <GoalsStep
            selectedGoals={onboardingData.goals}
            onToggle={toggleGoal}
          />
        );
      case 8:
        return (
          <TrainingConditionsStep
            conditions={onboardingData.trainingConditions}
            onConditionsChange={(v) => updateData("trainingConditions", v)}
            onSuggestionPress={appendConditionSuggestion}
          />
        );
      case 9:
        return (
          <TrainingChallengesStep
            selectedChallenges={onboardingData.trainingChallenges}
            onToggle={toggleTrainingChallenge}
          />
        );
      case 10:
        return (
          <EquipmentStep
            selected={onboardingData.equipmentTier}
            onSelect={(tier) => updateData("equipmentTier", tier)}
          />
        );
      case 11:
        return (
          <UnitsStep
            weightUnit={onboardingData.weightUnit}
            distanceUnit={onboardingData.distanceUnit}
            onWeightUnitChange={(v) => updateData("weightUnit", v)}
            onDistanceUnitChange={(v) => updateData("distanceUnit", v)}
          />
        );
      case 12:
        return (
          <NextWorkoutDateStep
            selectedDate={onboardingData.plannedStartDate}
            onSelect={(v) => updateData("plannedStartDate", v)}
          />
        );
      case 13:
        return (
          <AppleHealthStep
            enabled={onboardingData.healthKitEnabled}
            onToggle={(v) => updateData("healthKitEnabled", v)}
          />
        );
      case 14:
        return (
          <NotificationsStep
            enabled={onboardingData.notificationsEnabled}
            onToggle={(v) => updateData("notificationsEnabled", v)}
          />
        );
      case 15:
        return (
          <AccountStep
            email={email}
            password={password}
            displayName={displayName}
            loginError={loginError}
            authMode={authMode}
            onEmailChange={setEmail}
            onPasswordChange={setPassword}
            onDisplayNameChange={setDisplayName}
            onAuthModeChange={setAuthMode}
          />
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
          { paddingTop: insets.top + Spacing.lg, paddingBottom: insets.bottom + Spacing.xl },
        ]}
      >
        {step > 0 ? renderProgressBar() : null}

        {step > 0 ? (
          <Animated.View entering={FadeInDown.delay(50)} style={styles.headerContainer}>
            <ThemedText type="h1" style={styles.stepTitle}>
              {getStepTitle()}
            </ThemedText>
            <ThemedText type="body" style={styles.stepSubtitle}>
              {getStepSubtitle()}
            </ThemedText>
          </Animated.View>
        ) : null}

        {renderStep()}

        <View style={styles.buttonContainer}>
          {step < TOTAL_STEPS - 1 ? (
            <Button
              onPress={handleNext}
              disabled={!canProceed()}
              style={styles.continueButton}
            >
              {step === 0 ? "Get Started" : "Continue"}
            </Button>
          ) : (
            <Button
              onPress={handleComplete}
              disabled={!canProceed() || isLoading}
              style={styles.continueButton}
            >
              {isLoading 
                ? (authMode === "login" ? "Logging In..." : "Creating Account...") 
                : (authMode === "login" ? "Log In" : "Create Account")}
            </Button>
          )}
        </View>
      </KeyboardAwareScrollViewCompat>
    </ThemedView>
  );
}

function WelcomeStep() {
  return (
    <Animated.View entering={FadeInDown.delay(200)} style={styles.welcomeContainer}>
      <View style={styles.patAvatarContainer}>
        <View style={styles.patAvatar}>
          <Feather name="cpu" size={48} color={Colors.dark.patAccent} />
        </View>
      </View>
      <ThemedText type="h1" style={styles.welcomeTitle}>
        Meet Pat
      </ThemedText>
      <ThemedText type="body" style={styles.welcomeSubtitle}>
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
}

function FeatureItem({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.featureItem}>
      <Feather name={icon as any} size={20} color={Colors.dark.onboardingAccent} />
      <ThemedText type="body" style={styles.featureText}>
        {text}
      </ThemedText>
    </View>
  );
}

function ExperienceLevelStep({ 
  selected, 
  onSelect 
}: { 
  selected: string; 
  onSelect: (level: string) => void;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContent}>
      <View style={styles.optionsListFull}>
        {EXPERIENCE_LEVELS.map((level) => (
          <OptionCard
            key={level.id}
            label={level.label}
            description={level.description}
            selected={selected === level.id}
            onPress={() => onSelect(level.id)}
          />
        ))}
      </View>
    </Animated.View>
  );
}

function SingleSelectStep({
  options,
  selected,
  onSelect,
}: {
  options: { id: string; label: string; value?: number }[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContent}>
      <View style={styles.optionsListFull}>
        {options.map((option) => (
          <OptionButton
            key={option.id}
            label={option.label}
            selected={selected === option.id}
            onPress={() => onSelect(option.id)}
          />
        ))}
      </View>
    </Animated.View>
  );
}

function AgePickerStep({
  age,
  onAgeChange,
}: {
  age: number;
  onAgeChange: (age: number) => void;
}) {
  const ages = generateAges();
  
  return (
    <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContent}>
      <View style={styles.pickerContainer}>
        <WheelPicker
          data={ages}
          selectedValue={age}
          onValueChange={onAgeChange}
          renderItem={(item) => `${item} years`}
        />
      </View>
    </Animated.View>
  );
}

function HeightWeightStep({
  heightFeet,
  heightInches,
  weightLbs,
  weightUnit,
  onHeightFeetChange,
  onHeightInchesChange,
  onWeightChange,
}: {
  heightFeet: number;
  heightInches: number;
  weightLbs: number;
  weightUnit: "lb" | "kg";
  onHeightFeetChange: (v: number) => void;
  onHeightInchesChange: (v: number) => void;
  onWeightChange: (v: number) => void;
}) {
  const feet = generateHeightFeet();
  const inches = generateHeightInches();
  const weights = weightUnit === "lb" ? generateWeightLbs() : generateWeightKg();

  return (
    <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContent}>
      <View style={styles.dualPickerContainer}>
        <View style={styles.pickerSection}>
          <ThemedText type="h4" style={styles.pickerLabel}>Height</ThemedText>
          <View style={styles.heightPickerRow}>
            <View style={styles.heightPickerColumn}>
              <WheelPicker
                data={feet}
                selectedValue={heightFeet}
                onValueChange={onHeightFeetChange}
                renderItem={(item) => `${item} ft`}
              />
            </View>
            <View style={styles.heightPickerColumn}>
              <WheelPicker
                data={inches}
                selectedValue={heightInches}
                onValueChange={onHeightInchesChange}
                renderItem={(item) => `${item} in`}
              />
            </View>
          </View>
        </View>
        <View style={styles.pickerSection}>
          <ThemedText type="h4" style={styles.pickerLabel}>Weight</ThemedText>
          <WheelPicker
            data={weights}
            selectedValue={weightLbs}
            onValueChange={onWeightChange}
            renderItem={(item) => `${item} ${weightUnit}`}
          />
        </View>
      </View>
    </Animated.View>
  );
}

function SleepMedicalStep({
  sleepHours,
  medicalConditions,
  onSleepChange,
  onConditionToggle,
}: {
  sleepHours: string;
  medicalConditions: string[];
  onSleepChange: (v: string) => void;
  onConditionToggle: (condition: string) => void;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContent}>
      <View style={styles.sectionContainer}>
        <ThemedText type="h4" style={styles.sectionLabel}>Average sleep per night</ThemedText>
        <View style={styles.chipsContainer}>
          {SLEEP_HOURS.map((hours) => (
            <Chip
              key={hours}
              label={hours}
              selected={sleepHours === hours}
              onPress={() => onSleepChange(hours)}
            />
          ))}
        </View>
      </View>
      <View style={styles.sectionContainer}>
        <ThemedText type="h4" style={styles.sectionLabel}>Any injuries or conditions?</ThemedText>
        <View style={styles.chipsContainer}>
          {MEDICAL_CONDITIONS.map((condition) => (
            <Chip
              key={condition}
              label={condition}
              selected={medicalConditions.includes(condition)}
              onPress={() => onConditionToggle(condition)}
            />
          ))}
        </View>
      </View>
    </Animated.View>
  );
}

function GoalsStep({
  selectedGoals,
  onToggle,
}: {
  selectedGoals: string[];
  onToggle: (goalId: string) => void;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContent}>
      <View style={styles.optionsGrid}>
        {GOALS.map((goal) => (
          <GoalCard
            key={goal.id}
            {...goal}
            selected={selectedGoals.includes(goal.id)}
            onPress={() => onToggle(goal.id)}
          />
        ))}
      </View>
    </Animated.View>
  );
}

function TrainingConditionsStep({
  conditions,
  onConditionsChange,
  onSuggestionPress,
}: {
  conditions: string;
  onConditionsChange: (v: string) => void;
  onSuggestionPress: (suggestion: string) => void;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContent}>
      <View style={styles.conditionsContainer}>
        <TextInput
          style={styles.conditionsInput}
          placeholder="Type or tap suggestions below..."
          placeholderTextColor={Colors.dark.textSecondary}
          value={conditions}
          onChangeText={onConditionsChange}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />
        <View style={styles.suggestionChipsContainer}>
          {CONDITION_SUGGESTIONS.map((suggestion) => (
            <Pressable
              key={suggestion}
              onPress={() => onSuggestionPress(suggestion)}
              style={styles.suggestionChip}
            >
              <ThemedText type="small" style={styles.suggestionChipText}>
                {suggestion}
              </ThemedText>
            </Pressable>
          ))}
        </View>
        <ThemedText type="small" style={styles.conditionsHint}>
          Share any physical limitations, lifestyle factors, or special circumstances that might affect your training.
        </ThemedText>
      </View>
    </Animated.View>
  );
}

function TrainingChallengesStep({
  selectedChallenges,
  onToggle,
}: {
  selectedChallenges: string[];
  onToggle: (challengeId: string) => void;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContent}>
      <View style={styles.challengesContainer}>
        {TRAINING_CHALLENGES.map((challenge) => (
          <Pressable
            key={challenge.id}
            onPress={() => onToggle(challenge.id)}
            style={[
              styles.challengeItem,
              selectedChallenges.includes(challenge.id) && styles.challengeItemSelected
            ]}
          >
            <View style={[
              styles.challengeCheckbox,
              selectedChallenges.includes(challenge.id) && styles.challengeCheckboxSelected
            ]}>
              {selectedChallenges.includes(challenge.id) ? (
                <Feather name="check" size={14} color={Colors.dark.text} />
              ) : null}
            </View>
            <ThemedText type="body" style={styles.challengeLabel}>
              {challenge.label}
            </ThemedText>
          </Pressable>
        ))}
        <ThemedText type="small" style={styles.challengesHint}>
          Select all that apply. Pat will personalize your program based on these challenges.
        </ThemedText>
      </View>
    </Animated.View>
  );
}

function NextWorkoutDateStep({
  selectedDate,
  onSelect,
}: {
  selectedDate: string;
  onSelect: (date: string) => void;
}) {
  const dateOptions = generateNextWorkoutDates();
  
  return (
    <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContent}>
      <View style={styles.optionsListFull}>
        {dateOptions.map((option) => (
          <OptionButton
            key={option.id}
            label={option.label}
            selected={selectedDate === option.value}
            onPress={() => onSelect(option.value)}
          />
        ))}
      </View>
    </Animated.View>
  );
}

function AppleHealthStep({
  enabled,
  onToggle,
}: {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
}) {
  const isIOS = Platform.OS === "ios";
  
  return (
    <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContent}>
      <View style={styles.healthContainer}>
        <View style={styles.healthIcon}>
          <Feather name="heart" size={48} color={Colors.dark.danger} />
        </View>
        {isIOS ? (
          <>
            <ThemedText type="body" style={styles.healthDescription}>
              Connect Apple Health to sync workouts, track recovery metrics, and let Pat optimize your training based on real data.
            </ThemedText>
            <View style={styles.healthFeatures}>
              <View style={styles.healthFeatureItem}>
                <Feather name="activity" size={18} color={Colors.dark.onboardingAccent} />
                <ThemedText type="small" style={styles.healthFeatureText}>Workouts</ThemedText>
              </View>
              <View style={styles.healthFeatureItem}>
                <Feather name="moon" size={18} color={Colors.dark.onboardingAccent} />
                <ThemedText type="small" style={styles.healthFeatureText}>Sleep</ThemedText>
              </View>
              <View style={styles.healthFeatureItem}>
                <Feather name="heart" size={18} color={Colors.dark.onboardingAccent} />
                <ThemedText type="small" style={styles.healthFeatureText}>Heart Rate</ThemedText>
              </View>
            </View>
            <View style={styles.healthOptions}>
              <OptionButton
                label="Connect Apple Health"
                selected={enabled}
                onPress={() => onToggle(true)}
              />
              <OptionButton
                label="Skip for Now"
                selected={!enabled}
                onPress={() => onToggle(false)}
              />
            </View>
          </>
        ) : (
          <>
            <ThemedText type="body" style={styles.healthDescription}>
              Apple Health integration is available on iOS devices. You can connect it later in Settings when using the app on your iPhone.
            </ThemedText>
            <View style={styles.healthOptions}>
              <OptionButton
                label="Continue"
                selected={true}
                onPress={() => onToggle(false)}
              />
            </View>
          </>
        )}
      </View>
    </Animated.View>
  );
}

function EquipmentStep({
  selected,
  onSelect,
}: {
  selected: string;
  onSelect: (tier: string) => void;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContent}>
      <View style={styles.optionsListFull}>
        {EQUIPMENT_TIERS.map((tier) => (
          <OptionCard
            key={tier.id}
            label={tier.label}
            description={tier.description}
            icon={tier.icon}
            selected={selected === tier.id}
            onPress={() => onSelect(tier.id)}
          />
        ))}
      </View>
    </Animated.View>
  );
}

function UnitsStep({
  weightUnit,
  distanceUnit,
  onWeightUnitChange,
  onDistanceUnitChange,
}: {
  weightUnit: "lb" | "kg";
  distanceUnit: "mi" | "km";
  onWeightUnitChange: (unit: "lb" | "kg") => void;
  onDistanceUnitChange: (unit: "mi" | "km") => void;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContent}>
      <View style={styles.unitsContainer}>
        <View style={styles.unitSection}>
          <ThemedText type="body" style={styles.unitLabel}>Weight Unit</ThemedText>
          <View style={styles.unitButtonsRow}>
            <UnitButton
              label="lb"
              selected={weightUnit === "lb"}
              onPress={() => onWeightUnitChange("lb")}
            />
            <UnitButton
              label="kg"
              selected={weightUnit === "kg"}
              onPress={() => onWeightUnitChange("kg")}
            />
          </View>
        </View>
        <View style={styles.unitSection}>
          <ThemedText type="body" style={styles.unitLabel}>Distance Unit</ThemedText>
          <View style={styles.unitButtonsRow}>
            <UnitButton
              label="mi"
              selected={distanceUnit === "mi"}
              onPress={() => onDistanceUnitChange("mi")}
            />
            <UnitButton
              label="km"
              selected={distanceUnit === "km"}
              onPress={() => onDistanceUnitChange("km")}
            />
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

function NotificationsStep({
  enabled,
  onToggle,
}: {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContent}>
      <View style={styles.notificationsContainer}>
        <View style={styles.notificationIcon}>
          <Feather name="bell" size={48} color={Colors.dark.onboardingAccent} />
        </View>
        <ThemedText type="body" style={styles.notificationDescription}>
          Get timely reminders for your workouts, recovery tips, and progress updates from Pat.
        </ThemedText>
        <View style={styles.notificationOptions}>
          <OptionButton
            label="Enable Notifications"
            selected={enabled}
            onPress={() => onToggle(true)}
          />
          <OptionButton
            label="Maybe Later"
            selected={!enabled}
            onPress={() => onToggle(false)}
          />
        </View>
      </View>
    </Animated.View>
  );
}

function AccountStep({
  email,
  password,
  displayName,
  loginError,
  authMode,
  onEmailChange,
  onPasswordChange,
  onDisplayNameChange,
  onAuthModeChange,
}: {
  email: string;
  password: string;
  displayName: string;
  loginError: string;
  authMode: "login" | "signup";
  onEmailChange: (email: string) => void;
  onPasswordChange: (password: string) => void;
  onDisplayNameChange: (name: string) => void;
  onAuthModeChange: (mode: "login" | "signup") => void;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(100)} style={styles.stepContent}>
      <View style={styles.authModeToggle}>
        <Pressable
          style={[styles.authModeButton, authMode === "login" && styles.authModeButtonActive]}
          onPress={() => onAuthModeChange("login")}
        >
          <ThemedText type="body" style={[styles.authModeText, authMode === "login" && styles.authModeTextActive]}>
            Log In
          </ThemedText>
        </Pressable>
        <Pressable
          style={[styles.authModeButton, authMode === "signup" && styles.authModeButtonActive]}
          onPress={() => onAuthModeChange("signup")}
        >
          <ThemedText type="body" style={[styles.authModeText, authMode === "signup" && styles.authModeTextActive]}>
            Create Account
          </ThemedText>
        </Pressable>
      </View>

      <View style={styles.loginForm}>
        {authMode === "signup" ? (
          <TextInput
            style={styles.input}
            placeholder="Name (optional)"
            placeholderTextColor={Colors.dark.textSecondary}
            value={displayName}
            onChangeText={onDisplayNameChange}
            autoCapitalize="words"
            autoComplete="name"
          />
        ) : null}
        <TextInput
          style={[styles.input, authMode === "signup" && { marginTop: Spacing.md }]}
          placeholder="Email"
          placeholderTextColor={Colors.dark.textSecondary}
          value={email}
          onChangeText={onEmailChange}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
        <TextInput
          style={[styles.input, { marginTop: Spacing.md }]}
          placeholder="Password"
          placeholderTextColor={Colors.dark.textSecondary}
          value={password}
          onChangeText={onPasswordChange}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="password"
        />
        {loginError ? (
          <ThemedText type="small" style={styles.errorText}>
            {loginError}
          </ThemedText>
        ) : null}
        {authMode === "login" ? (
          <View style={styles.hintContainer}>
            <Feather name="info" size={14} color={Colors.dark.textSecondary} />
            <ThemedText type="small" style={styles.hintText}>
              Demo: info@hipat.app / admin123
            </ThemedText>
          </View>
        ) : (
          <View style={styles.hintContainer}>
            <Feather name="info" size={14} color={Colors.dark.textSecondary} />
            <ThemedText type="small" style={styles.hintText}>
              Password must be at least 6 characters
            </ThemedText>
          </View>
        )}
      </View>
    </Animated.View>
  );
}

function OptionCard({
  label,
  description,
  icon,
  selected,
  onPress,
}: {
  label: string;
  description?: string;
  icon?: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.optionCard, selected && styles.optionCardSelected]}
    >
      {icon ? (
        <View style={[styles.optionIconContainer, selected && styles.optionIconContainerSelected]}>
          <Feather name={icon as any} size={24} color={selected ? Colors.dark.text : Colors.dark.textSecondary} />
        </View>
      ) : null}
      <View style={styles.optionTextContainer}>
        <ThemedText type="h4" style={[styles.optionLabel, selected && styles.optionLabelSelected]}>
          {label}
        </ThemedText>
        {description ? (
          <ThemedText type="small" style={styles.optionDescription}>
            {description}
          </ThemedText>
        ) : null}
      </View>
      {selected ? (
        <View style={styles.checkCircle}>
          <Feather name="check" size={16} color={Colors.dark.text} />
        </View>
      ) : null}
    </Pressable>
  );
}

function OptionButton({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.optionButton, selected && styles.optionButtonSelected]}
    >
      <ThemedText type="body" style={[styles.optionButtonText, selected && styles.optionButtonTextSelected]}>
        {label}
      </ThemedText>
      {selected ? (
        <View style={styles.checkCircleSmall}>
          <Feather name="check" size={14} color={Colors.dark.text} />
        </View>
      ) : null}
    </Pressable>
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
      style={[styles.goalCard, selected && styles.goalCardSelected, animatedStyle]}
    >
      {selected ? (
        <View style={styles.goalCheckBadge}>
          <Feather name="check" size={14} color={Colors.dark.text} />
        </View>
      ) : null}
      <View style={[styles.goalIcon, selected && styles.goalIconSelected]}>
        <Feather
          name={icon as any}
          size={24}
          color={selected ? Colors.dark.onboardingAccent : Colors.dark.textSecondary}
        />
      </View>
      <ThemedText type="body" style={[styles.goalLabel, selected && styles.goalLabelSelected]}>
        {label}
      </ThemedText>
    </AnimatedPressable>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <ThemedText type="small" style={[styles.chipText, selected && styles.chipTextSelected]}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

function UnitButton({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.unitButton, selected && styles.unitButtonSelected]}
    >
      <ThemedText type="h4" style={[styles.unitButtonText, selected && styles.unitButtonTextSelected]}>
        {label}
      </ThemedText>
      {selected ? (
        <View style={styles.unitCheckCircle}>
          <Feather name="check" size={14} color={Colors.dark.text} />
        </View>
      ) : null}
    </Pressable>
  );
}

function WheelPicker({
  data,
  selectedValue,
  onValueChange,
  renderItem,
}: {
  data: number[];
  selectedValue: number;
  onValueChange: (value: number) => void;
  renderItem: (item: number) => string;
}) {
  const scrollViewRef = useRef<ScrollView>(null);
  const selectedIndex = data.indexOf(selectedValue);

  const handleScroll = useCallback((event: any) => {
    const offsetY = event.nativeEvent.contentOffset.y;
    const index = Math.round(offsetY / ITEM_HEIGHT);
    const clampedIndex = Math.max(0, Math.min(index, data.length - 1));
    if (data[clampedIndex] !== selectedValue) {
      onValueChange(data[clampedIndex]);
    }
  }, [data, selectedValue, onValueChange]);

  React.useEffect(() => {
    if (scrollViewRef.current && selectedIndex >= 0) {
      scrollViewRef.current.scrollTo({
        y: selectedIndex * ITEM_HEIGHT,
        animated: false,
      });
    }
  }, []);

  return (
    <View style={styles.wheelPicker}>
      <View style={styles.wheelPickerHighlight} />
      <ScrollView
        ref={scrollViewRef}
        style={styles.wheelPickerScroll}
        contentContainerStyle={{ paddingVertical: ITEM_HEIGHT * 2 }}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        onMomentumScrollEnd={handleScroll}
        onScrollEndDrag={handleScroll}
      >
        {data.map((item, index) => {
          const isSelected = item === selectedValue;
          return (
            <View key={item} style={styles.wheelPickerItem}>
              <ThemedText
                type="h4"
                style={[
                  styles.wheelPickerText,
                  isSelected && styles.wheelPickerTextSelected,
                ]}
              >
                {renderItem(item)}
              </ThemedText>
            </View>
          );
        })}
      </ScrollView>
    </View>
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
  progressBarContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.xl,
  },
  backArrow: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  progressBar: {
    flex: 1,
    height: 4,
    backgroundColor: Colors.dark.backgroundTertiary,
    borderRadius: 2,
    marginLeft: Spacing.sm,
  },
  progressFill: {
    height: "100%",
    backgroundColor: Colors.dark.onboardingAccent,
    borderRadius: 2,
  },
  headerContainer: {
    marginBottom: Spacing["2xl"],
  },
  stepTitle: {
    marginBottom: Spacing.sm,
  },
  stepSubtitle: {
    color: Colors.dark.textSecondary,
  },
  welcomeContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: Spacing["3xl"],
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
  welcomeTitle: {
    textAlign: "center",
    marginBottom: Spacing.md,
  },
  welcomeSubtitle: {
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
  stepContent: {
    flex: 1,
  },
  optionsListFull: {
    gap: Spacing.md,
  },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.lg,
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    borderColor: "transparent",
  },
  optionCardSelected: {
    borderColor: Colors.dark.onboardingAccent,
    backgroundColor: Colors.dark.backgroundSecondary,
  },
  optionIconContainer: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  optionIconContainerSelected: {
    backgroundColor: Colors.dark.backgroundTertiary,
  },
  optionTextContainer: {
    flex: 1,
  },
  optionLabel: {
    color: Colors.dark.text,
  },
  optionLabelSelected: {
    color: Colors.dark.text,
  },
  optionDescription: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.xs,
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.dark.onboardingAccent,
    alignItems: "center",
    justifyContent: "center",
  },
  optionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: Spacing.lg,
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    borderColor: "transparent",
  },
  optionButtonSelected: {
    borderColor: Colors.dark.onboardingAccent,
    backgroundColor: Colors.dark.backgroundSecondary,
  },
  optionButtonText: {
    color: Colors.dark.text,
  },
  optionButtonTextSelected: {
    color: Colors.dark.text,
    fontWeight: "600",
  },
  checkCircleSmall: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.dark.onboardingAccent,
    alignItems: "center",
    justifyContent: "center",
  },
  pickerContainer: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  dualPickerContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    flex: 1,
  },
  pickerSection: {
    alignItems: "center",
    flex: 1,
  },
  pickerLabel: {
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.md,
  },
  heightPickerRow: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  heightPickerColumn: {
    flex: 1,
  },
  wheelPicker: {
    height: PICKER_HEIGHT,
    overflow: "hidden",
    position: "relative",
  },
  wheelPickerHighlight: {
    position: "absolute",
    top: ITEM_HEIGHT * 2,
    left: 0,
    right: 0,
    height: ITEM_HEIGHT,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.sm,
    zIndex: 0,
  },
  wheelPickerScroll: {
    height: PICKER_HEIGHT,
  },
  wheelPickerItem: {
    height: ITEM_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: Spacing.lg,
  },
  wheelPickerText: {
    color: Colors.dark.textSecondary,
    textAlign: "center",
  },
  wheelPickerTextSelected: {
    color: Colors.dark.text,
    fontWeight: "600",
  },
  sectionContainer: {
    marginBottom: Spacing["2xl"],
  },
  sectionLabel: {
    color: Colors.dark.text,
    marginBottom: Spacing.md,
  },
  chipsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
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
    backgroundColor: Colors.dark.onboardingAccent,
    borderColor: Colors.dark.onboardingAccent,
  },
  chipText: {
    color: Colors.dark.textSecondary,
  },
  chipTextSelected: {
    color: Colors.dark.text,
    fontWeight: "600",
  },
  optionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.md,
    justifyContent: "center",
  },
  goalCard: {
    width: "45%",
    aspectRatio: 1.1,
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.lg,
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.lg,
    borderWidth: 2,
    borderColor: "transparent",
  },
  goalCardSelected: {
    borderColor: Colors.dark.onboardingAccent,
    backgroundColor: Colors.dark.backgroundSecondary,
  },
  goalCheckBadge: {
    position: "absolute",
    top: Spacing.sm,
    right: Spacing.sm,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.dark.onboardingAccent,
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
  unitsContainer: {
    gap: Spacing["2xl"],
  },
  unitSection: {
    gap: Spacing.md,
  },
  unitLabel: {
    color: Colors.dark.text,
  },
  unitButtonsRow: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  unitButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: Spacing.lg,
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    borderColor: "transparent",
  },
  unitButtonSelected: {
    borderColor: Colors.dark.onboardingAccent,
    backgroundColor: Colors.dark.backgroundSecondary,
  },
  unitButtonText: {
    color: Colors.dark.textSecondary,
  },
  unitButtonTextSelected: {
    color: Colors.dark.text,
  },
  unitCheckCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.dark.onboardingAccent,
    alignItems: "center",
    justifyContent: "center",
  },
  notificationsContainer: {
    alignItems: "center",
    paddingTop: Spacing["2xl"],
  },
  notificationIcon: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.xl,
  },
  notificationDescription: {
    textAlign: "center",
    color: Colors.dark.textSecondary,
    marginBottom: Spacing["2xl"],
    paddingHorizontal: Spacing.lg,
  },
  notificationOptions: {
    width: "100%",
    gap: Spacing.md,
  },
  authButtonsContainer: {
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  appleButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.md,
    padding: Spacing.lg,
    backgroundColor: Colors.dark.text,
    borderRadius: BorderRadius.md,
  },
  appleButtonText: {
    color: Colors.dark.backgroundRoot,
    fontWeight: "600",
  },
  phoneButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.md,
    padding: Spacing.lg,
    backgroundColor: "transparent",
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    borderColor: Colors.dark.onboardingAccent,
  },
  phoneButtonText: {
    color: Colors.dark.onboardingAccent,
    fontWeight: "600",
  },
  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: Spacing.lg,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.dark.divider,
  },
  dividerText: {
    color: Colors.dark.textSecondary,
    marginHorizontal: Spacing.md,
  },
  loginForm: {
    width: "100%",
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
  authModeToggle: {
    flexDirection: "row",
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.md,
    padding: Spacing.xs,
    marginBottom: Spacing.xl,
  },
  authModeButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: "center",
    borderRadius: BorderRadius.sm,
  },
  authModeButtonActive: {
    backgroundColor: Colors.dark.onboardingAccent,
  },
  authModeText: {
    color: Colors.dark.textSecondary,
    fontWeight: "500",
  },
  authModeTextActive: {
    color: Colors.dark.text,
    fontWeight: "600",
  },
  buttonContainer: {
    marginTop: Spacing["2xl"],
    paddingBottom: Spacing.xl,
  },
  continueButton: {
    width: "100%",
  },
  conditionsContainer: {
    gap: Spacing.lg,
  },
  conditionsInput: {
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    color: Colors.dark.text,
    fontSize: Typography.body.fontSize,
    minHeight: 120,
    borderWidth: 1,
    borderColor: Colors.dark.divider,
  },
  suggestionChipsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  suggestionChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderWidth: 1,
    borderColor: Colors.dark.onboardingAccent,
  },
  suggestionChipText: {
    color: Colors.dark.onboardingAccent,
  },
  conditionsHint: {
    color: Colors.dark.textSecondary,
    textAlign: "center",
  },
  challengesContainer: {
    gap: Spacing.md,
  },
  challengeItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.lg,
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    borderColor: "transparent",
    gap: Spacing.md,
  },
  challengeItemSelected: {
    borderColor: Colors.dark.onboardingAccent,
    backgroundColor: Colors.dark.backgroundSecondary,
  },
  challengeCheckbox: {
    width: 24,
    height: 24,
    borderRadius: BorderRadius.sm,
    borderWidth: 2,
    borderColor: Colors.dark.divider,
    alignItems: "center",
    justifyContent: "center",
  },
  challengeCheckboxSelected: {
    backgroundColor: Colors.dark.onboardingAccent,
    borderColor: Colors.dark.onboardingAccent,
  },
  challengeLabel: {
    color: Colors.dark.text,
    flex: 1,
  },
  challengesHint: {
    color: Colors.dark.textSecondary,
    textAlign: "center",
    marginTop: Spacing.md,
  },
  healthContainer: {
    alignItems: "center",
    paddingTop: Spacing["2xl"],
    gap: Spacing.lg,
  },
  healthIcon: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  healthDescription: {
    textAlign: "center",
    color: Colors.dark.textSecondary,
    paddingHorizontal: Spacing.lg,
  },
  healthFeatures: {
    flexDirection: "row",
    justifyContent: "center",
    gap: Spacing.xl,
    marginVertical: Spacing.md,
  },
  healthFeatureItem: {
    alignItems: "center",
    gap: Spacing.xs,
  },
  healthFeatureText: {
    color: Colors.dark.textSecondary,
  },
  healthOptions: {
    width: "100%",
    gap: Spacing.md,
    marginTop: Spacing.lg,
  },
});
