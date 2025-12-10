import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import MainTabNavigator from "@/navigation/MainTabNavigator";
import OnboardingScreen from "@/screens/OnboardingScreen";
import ActiveWorkoutScreen from "@/screens/ActiveWorkoutScreen";
import ExerciseDetailScreen from "@/screens/ExerciseDetailScreen";
import ReadinessInputScreen from "@/screens/ReadinessInputScreen";
import ManualRoutineBuilderScreen from "@/screens/ManualRoutineBuilderScreen";
import CardioLogScreen from "@/screens/CardioLogScreen";
import HIITTimerScreen from "@/screens/HIITTimerScreen";
import RoutineDetailScreen from "@/screens/RoutineDetailScreen";
import { useScreenOptions } from "@/hooks/useScreenOptions";
import { useAuth } from "@/hooks/useAuth";

export type TemplateType = 'ppl' | 'upper_lower' | 'full_body' | 'strength_5x5';

export type RootStackParamList = {
  Onboarding: undefined;
  Main: undefined;
  ActiveWorkout: undefined;
  ExerciseDetail: { exerciseId: string };
  ReadinessInput: undefined;
  ManualRoutineBuilder: { template?: TemplateType } | undefined;
  CardioLog: undefined;
  HIITTimer: undefined;
  RoutineDetail: { routineId: string };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootStackNavigator() {
  const screenOptions = useScreenOptions();
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  return (
    <Stack.Navigator screenOptions={screenOptions}>
      {!user ? (
        <Stack.Screen
          name="Onboarding"
          component={OnboardingScreen}
          options={{ headerShown: false }}
        />
      ) : (
        <>
          <Stack.Screen
            name="Main"
            component={MainTabNavigator}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="ActiveWorkout"
            component={ActiveWorkoutScreen}
            options={{
              presentation: "fullScreenModal",
              headerShown: false,
              animation: "slide_from_bottom",
            }}
          />
          <Stack.Screen
            name="ExerciseDetail"
            component={ExerciseDetailScreen}
            options={{
              presentation: "modal",
              headerTitle: "Exercise Details",
            }}
          />
          <Stack.Screen
            name="ReadinessInput"
            component={ReadinessInputScreen}
            options={{
              presentation: "modal",
              headerShown: false,
              animation: "slide_from_bottom",
            }}
          />
          <Stack.Screen
            name="ManualRoutineBuilder"
            component={ManualRoutineBuilderScreen}
            options={{
              presentation: "fullScreenModal",
              headerShown: false,
              animation: "slide_from_bottom",
            }}
          />
          <Stack.Screen
            name="CardioLog"
            component={CardioLogScreen}
            options={{
              presentation: "fullScreenModal",
              headerShown: false,
              animation: "slide_from_bottom",
            }}
          />
          <Stack.Screen
            name="HIITTimer"
            component={HIITTimerScreen}
            options={{
              presentation: "fullScreenModal",
              headerShown: false,
              animation: "slide_from_bottom",
            }}
          />
          <Stack.Screen
            name="RoutineDetail"
            component={RoutineDetailScreen}
            options={{
              presentation: "modal",
              headerTitle: "Program Details",
            }}
          />
        </>
      )}
    </Stack.Navigator>
  );
}
