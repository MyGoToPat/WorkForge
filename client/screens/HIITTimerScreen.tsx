import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  StyleSheet,
  Pressable,
  FlatList,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  interpolate,
  Extrapolation,
} from "react-native-reanimated";
import { ThemedView } from "@/components/ThemedView";
import { ThemedText } from "@/components/ThemedText";
import { Colors, Spacing, BorderRadius } from "@/constants/theme";
import { useTheme } from "@/hooks/useTheme";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "@/navigation/RootStackNavigator";

type Props = NativeStackScreenProps<RootStackParamList, "HIITTimer">;

type Phase = "idle" | "countdown" | "work" | "rest" | "complete";

interface HIITTemplate {
  id: string;
  name: string;
  workSeconds: number;
  restSeconds: number;
  rounds: number;
  description: string;
}

const DEFAULT_TEMPLATES: HIITTemplate[] = [
  {
    id: "tabata",
    name: "Tabata",
    workSeconds: 20,
    restSeconds: 10,
    rounds: 8,
    description: "Classic 20/10 protocol - 4 minutes total",
  },
  {
    id: "30-30",
    name: "30/30",
    workSeconds: 30,
    restSeconds: 30,
    rounds: 10,
    description: "Balanced work/rest - 10 minutes total",
  },
  {
    id: "emom",
    name: "EMOM",
    workSeconds: 45,
    restSeconds: 15,
    rounds: 10,
    description: "Every Minute On the Minute - 10 minutes",
  },
  {
    id: "40-20",
    name: "40/20",
    workSeconds: 40,
    restSeconds: 20,
    rounds: 8,
    description: "High intensity intervals - 8 minutes",
  },
];

export default function HIITTimerScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  
  const [selectedTemplate, setSelectedTemplate] = useState<HIITTemplate | null>(null);
  const [customWorkSeconds, setCustomWorkSeconds] = useState(30);
  const [customRestSeconds, setCustomRestSeconds] = useState(15);
  const [customRounds, setCustomRounds] = useState(8);
  const [showTemplates, setShowTemplates] = useState(true);
  
  const [phase, setPhase] = useState<Phase>("idle");
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [currentRound, setCurrentRound] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const progress = useSharedValue(0);
  const pulseScale = useSharedValue(1);
  
  const workSeconds = selectedTemplate?.workSeconds ?? customWorkSeconds;
  const restSeconds = selectedTemplate?.restSeconds ?? customRestSeconds;
  const totalRounds = selectedTemplate?.rounds ?? customRounds;
  
  const totalWorkoutTime = (workSeconds + restSeconds) * totalRounds;
  
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };
  
  const triggerHaptic = useCallback((type: "start" | "switch" | "end") => {
    if (Platform.OS === "web") return;
    
    switch (type) {
      case "start":
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        break;
      case "switch":
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        break;
      case "end":
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
    }
  }, []);
  
  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);
  
  const startWorkout = useCallback(() => {
    setPhase("countdown");
    setTimeRemaining(3);
    setCurrentRound(1);
    setIsPaused(false);
    progress.value = 0;
    triggerHaptic("start");
  }, [triggerHaptic, progress]);
  
  const pauseWorkout = useCallback(() => {
    setIsPaused(true);
  }, []);
  
  const resumeWorkout = useCallback(() => {
    setIsPaused(false);
  }, []);
  
  const stopWorkout = useCallback(() => {
    stopTimer();
    setPhase("idle");
    setTimeRemaining(0);
    setCurrentRound(0);
    setIsPaused(false);
    progress.value = 0;
  }, [stopTimer, progress]);
  
  useEffect(() => {
    if (phase === "idle" || phase === "complete" || isPaused) {
      stopTimer();
      return;
    }
    
    timerRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          if (phase === "countdown") {
            setPhase("work");
            triggerHaptic("start");
            return workSeconds;
          } else if (phase === "work") {
            triggerHaptic("switch");
            setPhase("rest");
            return restSeconds;
          } else if (phase === "rest") {
            if (currentRound >= totalRounds) {
              setPhase("complete");
              triggerHaptic("end");
              return 0;
            }
            setCurrentRound((r) => r + 1);
            setPhase("work");
            triggerHaptic("switch");
            return workSeconds;
          }
        }
        return prev - 1;
      });
    }, 1000);
    
    return stopTimer;
  }, [phase, isPaused, currentRound, totalRounds, workSeconds, restSeconds, triggerHaptic, stopTimer]);
  
  useEffect(() => {
    if (phase === "work" || phase === "rest") {
      const maxTime = phase === "work" ? workSeconds : restSeconds;
      const currentProgress = 1 - timeRemaining / maxTime;
      progress.value = withTiming(currentProgress, { duration: 200 });
    }
  }, [timeRemaining, phase, workSeconds, restSeconds, progress]);
  
  useEffect(() => {
    if (phase === "work" || phase === "rest") {
      if (timeRemaining <= 3 && timeRemaining > 0) {
        pulseScale.value = withSpring(1.1, { damping: 5 }, () => {
          pulseScale.value = withSpring(1);
        });
      }
    }
  }, [timeRemaining, phase, pulseScale]);
  
  const circleStyle = useAnimatedStyle(() => {
    const rotation = interpolate(
      progress.value,
      [0, 1],
      [0, 360],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ rotate: `${rotation}deg` }],
    };
  });
  
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));
  
  const getPhaseColor = (): string => {
    switch (phase) {
      case "work":
        return Colors.dark.danger;
      case "rest":
        return Colors.dark.success;
      case "countdown":
        return Colors.dark.warning;
      case "complete":
        return Colors.dark.primary;
      default:
        return Colors.dark.textSecondary;
    }
  };
  
  const getPhaseLabel = (): string => {
    switch (phase) {
      case "countdown":
        return "Get Ready";
      case "work":
        return "WORK";
      case "rest":
        return "REST";
      case "complete":
        return "Complete";
      default:
        return "Ready";
    }
  };
  
  const adjustValue = (
    setter: React.Dispatch<React.SetStateAction<number>>,
    delta: number,
    min: number,
    max: number
  ) => {
    setter((prev) => Math.min(max, Math.max(min, prev + delta)));
  };
  
  const renderTemplate = ({ item }: { item: HIITTemplate }) => (
    <Pressable
      onPress={() => {
        setSelectedTemplate(item);
        setShowTemplates(false);
      }}
      style={[
        styles.templateCard,
        { backgroundColor: theme.backgroundSecondary, borderColor: theme.divider },
      ]}
    >
      <ThemedText type="h4" style={styles.templateName}>
        {item.name}
      </ThemedText>
      <ThemedText type="small" style={styles.templateDesc}>
        {item.description}
      </ThemedText>
      <View style={styles.templateStats}>
        <View style={styles.templateStat}>
          <Feather name="zap" size={14} color={Colors.dark.danger} />
          <ThemedText type="small">{item.workSeconds}s work</ThemedText>
        </View>
        <View style={styles.templateStat}>
          <Feather name="pause" size={14} color={Colors.dark.success} />
          <ThemedText type="small">{item.restSeconds}s rest</ThemedText>
        </View>
        <View style={styles.templateStat}>
          <Feather name="repeat" size={14} color={Colors.dark.info} />
          <ThemedText type="small">{item.rounds} rounds</ThemedText>
        </View>
      </View>
    </Pressable>
  );
  
  const renderCustomConfig = () => (
    <View style={styles.customConfig}>
      <View style={styles.configRow}>
        <ThemedText type="body">Work Duration</ThemedText>
        <View style={styles.stepper}>
          <Pressable
            onPress={() => adjustValue(setCustomWorkSeconds, -5, 5, 120)}
            style={[styles.stepperButton, { borderColor: theme.divider }]}
          >
            <Feather name="minus" size={18} color={theme.text} />
          </Pressable>
          <ThemedText type="h4" style={styles.stepperValue}>
            {customWorkSeconds}s
          </ThemedText>
          <Pressable
            onPress={() => adjustValue(setCustomWorkSeconds, 5, 5, 120)}
            style={[styles.stepperButton, { borderColor: theme.divider }]}
          >
            <Feather name="plus" size={18} color={theme.text} />
          </Pressable>
        </View>
      </View>
      
      <View style={styles.configRow}>
        <ThemedText type="body">Rest Duration</ThemedText>
        <View style={styles.stepper}>
          <Pressable
            onPress={() => adjustValue(setCustomRestSeconds, -5, 5, 120)}
            style={[styles.stepperButton, { borderColor: theme.divider }]}
          >
            <Feather name="minus" size={18} color={theme.text} />
          </Pressable>
          <ThemedText type="h4" style={styles.stepperValue}>
            {customRestSeconds}s
          </ThemedText>
          <Pressable
            onPress={() => adjustValue(setCustomRestSeconds, 5, 5, 120)}
            style={[styles.stepperButton, { borderColor: theme.divider }]}
          >
            <Feather name="plus" size={18} color={theme.text} />
          </Pressable>
        </View>
      </View>
      
      <View style={styles.configRow}>
        <ThemedText type="body">Rounds</ThemedText>
        <View style={styles.stepper}>
          <Pressable
            onPress={() => adjustValue(setCustomRounds, -1, 1, 30)}
            style={[styles.stepperButton, { borderColor: theme.divider }]}
          >
            <Feather name="minus" size={18} color={theme.text} />
          </Pressable>
          <ThemedText type="h4" style={styles.stepperValue}>
            {customRounds}
          </ThemedText>
          <Pressable
            onPress={() => adjustValue(setCustomRounds, 1, 1, 30)}
            style={[styles.stepperButton, { borderColor: theme.divider }]}
          >
            <Feather name="plus" size={18} color={theme.text} />
          </Pressable>
        </View>
      </View>
      
      <ThemedText type="small" style={styles.totalTime}>
        Total: {formatTime(totalWorkoutTime)}
      </ThemedText>
    </View>
  );
  
  const renderTimer = () => (
    <View style={styles.timerContainer}>
      <Animated.View style={[styles.timerCircle, pulseStyle]}>
        <View
          style={[
            styles.timerInner,
            { backgroundColor: theme.backgroundSecondary, borderColor: getPhaseColor() },
          ]}
        >
          <ThemedText type="small" style={[styles.phaseLabel, { color: getPhaseColor() }]}>
            {getPhaseLabel()}
          </ThemedText>
          <ThemedText type="h1" style={[styles.timeDisplay, { color: getPhaseColor() }]}>
            {phase === "idle" ? formatTime(totalWorkoutTime) : formatTime(timeRemaining)}
          </ThemedText>
          {phase !== "idle" && phase !== "complete" ? (
            <ThemedText type="small" style={styles.roundLabel}>
              Round {currentRound} / {totalRounds}
            </ThemedText>
          ) : null}
        </View>
        <Animated.View
          style={[
            styles.progressRing,
            { borderColor: getPhaseColor() },
            circleStyle,
          ]}
        />
      </Animated.View>
      
      <View style={styles.timerControls}>
        {phase === "idle" ? (
          <Pressable
            onPress={startWorkout}
            style={[styles.controlButton, styles.startButton]}
          >
            <Feather name="play" size={32} color="#fff" />
            <ThemedText type="body" style={styles.controlButtonText}>
              Start
            </ThemedText>
          </Pressable>
        ) : phase === "complete" ? (
          <Pressable
            onPress={stopWorkout}
            style={[styles.controlButton, styles.resetButton]}
          >
            <Feather name="refresh-cw" size={24} color="#fff" />
            <ThemedText type="body" style={styles.controlButtonText}>
              Reset
            </ThemedText>
          </Pressable>
        ) : (
          <View style={styles.activeControls}>
            {isPaused ? (
              <Pressable
                onPress={resumeWorkout}
                style={[styles.controlButton, styles.resumeButton]}
              >
                <Feather name="play" size={24} color="#fff" />
              </Pressable>
            ) : (
              <Pressable
                onPress={pauseWorkout}
                style={[styles.controlButton, styles.pauseButton]}
              >
                <Feather name="pause" size={24} color="#fff" />
              </Pressable>
            )}
            <Pressable
              onPress={stopWorkout}
              style={[styles.controlButton, styles.stopButton]}
            >
              <Feather name="square" size={24} color="#fff" />
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
  
  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
          <Feather name="chevron-left" size={28} color={theme.text} />
        </Pressable>
        <ThemedText type="h1">HIIT Timer</ThemedText>
        <View style={{ width: 28 }} />
      </View>
      
      {phase === "idle" && showTemplates ? (
        <View style={styles.content}>
          <ThemedText type="h4" style={styles.sectionTitle}>
            Choose a Template
          </ThemedText>
          <FlatList
            data={DEFAULT_TEMPLATES}
            renderItem={renderTemplate}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.templateList}
            showsVerticalScrollIndicator={false}
          />
          <Pressable
            onPress={() => {
              setSelectedTemplate(null);
              setShowTemplates(false);
            }}
            style={[styles.customButton, { borderColor: theme.divider }]}
          >
            <Feather name="sliders" size={20} color={Colors.dark.primary} />
            <ThemedText type="body" style={{ color: Colors.dark.primary }}>
              Custom Timer
            </ThemedText>
          </Pressable>
        </View>
      ) : phase === "idle" && !showTemplates ? (
        <View style={styles.content}>
          <Pressable
            onPress={() => setShowTemplates(true)}
            style={styles.backToTemplates}
          >
            <Feather name="arrow-left" size={16} color={Colors.dark.primary} />
            <ThemedText type="small" style={{ color: Colors.dark.primary }}>
              Back to templates
            </ThemedText>
          </Pressable>
          {selectedTemplate ? (
            <View style={styles.selectedTemplate}>
              <ThemedText type="h1">{selectedTemplate.name}</ThemedText>
              <ThemedText type="small" style={styles.templateDesc}>
                {selectedTemplate.description}
              </ThemedText>
            </View>
          ) : (
            renderCustomConfig()
          )}
          {renderTimer()}
        </View>
      ) : (
        <View style={styles.content}>
          {renderTimer()}
        </View>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  backButton: {
    padding: Spacing.xs,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
  },
  sectionTitle: {
    marginBottom: Spacing.md,
  },
  templateList: {
    paddingBottom: Spacing.lg,
  },
  templateCard: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  templateName: {
    marginBottom: Spacing.xs,
  },
  templateDesc: {
    opacity: 0.6,
    marginBottom: Spacing.md,
  },
  templateStats: {
    flexDirection: "row",
    gap: Spacing.lg,
  },
  templateStat: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  customButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderStyle: "dashed",
    marginTop: Spacing.md,
  },
  backToTemplates: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    marginBottom: Spacing.lg,
  },
  selectedTemplate: {
    alignItems: "center",
    marginBottom: Spacing.xl,
  },
  customConfig: {
    marginBottom: Spacing.xl,
  },
  configRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: Spacing.md,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  stepperButton: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperValue: {
    width: 60,
    textAlign: "center",
  },
  totalTime: {
    textAlign: "center",
    opacity: 0.6,
    marginTop: Spacing.md,
  },
  timerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  timerCircle: {
    width: 280,
    height: 280,
    borderRadius: 140,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  timerInner: {
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  progressRing: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 280,
    height: 280,
    borderRadius: 140,
    borderWidth: 4,
    borderColor: "transparent",
    borderTopColor: Colors.dark.primary,
  },
  phaseLabel: {
    textTransform: "uppercase",
    fontWeight: "600",
    letterSpacing: 2,
    marginBottom: Spacing.sm,
  },
  timeDisplay: {
    fontSize: 64,
    fontWeight: "700",
  },
  roundLabel: {
    marginTop: Spacing.sm,
    opacity: 0.6,
  },
  timerControls: {
    marginTop: Spacing.xl,
  },
  activeControls: {
    flexDirection: "row",
    gap: Spacing.lg,
  },
  controlButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    borderRadius: BorderRadius.full,
    minWidth: 80,
    minHeight: 60,
  },
  controlButtonText: {
    color: "#fff",
    fontWeight: "600",
  },
  startButton: {
    backgroundColor: Colors.dark.success,
  },
  pauseButton: {
    backgroundColor: Colors.dark.warning,
  },
  resumeButton: {
    backgroundColor: Colors.dark.success,
  },
  stopButton: {
    backgroundColor: Colors.dark.danger,
  },
  resetButton: {
    backgroundColor: Colors.dark.primary,
  },
});
