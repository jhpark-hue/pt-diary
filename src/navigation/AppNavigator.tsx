import { Ionicons } from "@/lib/icons";
import React, { useEffect, useState } from "react";
import {
  View,
  ActivityIndicator,
  StyleSheet,
  Pressable,
  Platform,
} from "react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { hapticLight, hapticMedium, hapticSuccess } from "@/lib/haptics";

import { useAuth } from "@/lib/auth-context";
import { useTrainerAuth } from "@/lib/trainer-auth-context";
import { GlobalHeader } from "@/components/GlobalHeader";
import {
  GlobalMemberTabBar,
  GlobalTrainerTabBar,
  GLOBAL_TAB_BAR_CONTENT_H,
} from "@/components/GlobalTabBar";
import { navigationRef } from "./navigationRef";
import type { RootStackParamList } from "./types";

// Tab navigators
import { MemberTabNavigator } from "./MemberTabNavigator";
import { TrainerTabNavigator } from "./TrainerTabNavigator";

// Auth screens
import LoginScreen from "@/app/login";
import SignupScreen from "@/app/signup";
import TrainerLoginScreen from "@/app/trainer-login";
import TrainerSignupScreen from "@/app/trainer-signup";

// Member stack screens
import ActiveWorkoutScreen from "@/app/active-workout";
import AiAnalysisScreen from "@/app/ai-analysis";
import AnalysisHistoryScreen from "@/app/analysis-history";
import AthenaScreen from "@/app/athena";
import ConditionFormScreen from "@/app/condition-form";
import ExerciseFormScreen from "@/app/exercise-form";
import ExerciseGuideScreen from "@/app/exercise-guide";
import ExerciseListScreen from "@/app/exercise-list";
import ConditionListScreen from "@/app/condition-list";
import ExerciseVideoViewerScreen from "@/app/exercise-video-viewer";
import FitnessStateScreen from "@/app/fitness-state";
import InstagramScreen from "@/app/instagram";
import MealAnalysisScreen from "@/app/meal-analysis";
import MyBodyStyleScreen from "@/app/my-body-style";
import MyFeedbackScreen from "@/app/my-feedback";
import PostureTrackingScreen from "@/app/posture-tracking";
import ProgressChartScreen from "@/app/progress-chart";
import AiTrainerMatchScreen from "@/app/ai-trainer-match";
import PtLessonFormScreen from "@/app/pt-lesson-form";
import RecoveryScheduleScreen from "@/app/recovery-schedule";
import EventDetailScreen from "@/app/event-detail";
import EventsListScreen from "@/app/events-list";

// Trainer stack screens
import TrainerConditionViewScreen from "@/app/trainer-condition-view";
import TrainerExerciseGuideScreen from "@/app/trainer-exercise-guide";
import TrainerPostureCaptureScreen from "@/app/trainer-posture-capture";
import TrainerPtLessonFormScreen from "@/app/trainer-pt-lesson-form";
import TrainerRecoverySchedulesScreen from "@/app/trainer-recovery-schedules";
import TrainerRecoveryFormScreen from "@/app/trainer-recovery-form";
import TrainerRoutineFormScreen from "@/app/trainer-routine-form";
import TrainerVideoFeedbackScreen from "@/app/trainer-video-feedback";

const RootStack = createNativeStackNavigator<RootStackParamList>();

const AUTH_SCREENS = new Set([
  "Login",
  "Signup",
  "TrainerLogin",
  "TrainerSignup",
]);
const TAB_SCREENS = new Set(["MemberTabs", "TrainerTabs"]);
const SCREENS_WITH_OWN_HEADER = new Set([
  "ExerciseList",
  "ConditionList",
  "AiTrainerMatch",
]);

export function AppNavigator() {
  const { user, isLoading } = useAuth();
  const { trainer, isLoading: tLoading } = useTrainerAuth();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";

  const [routeInfo, setRouteInfo] = useState({ screen: "", tab: "" });

  useEffect(() => {
    function updateRoute() {
      if (!navigationRef.isReady()) return;
      const state = navigationRef.getState();
      if (!state) return;
      const rootRoute = state.routes[state.index];
      const screen = rootRoute?.name ?? "";
      const tabState = rootRoute?.state as any;
      const tab = tabState?.routes?.[tabState?.index ?? 0]?.name ?? "";
      setRouteInfo({ screen, tab });
    }

    const unsub = navigationRef.addListener("state", updateRoute);
    const t = setTimeout(updateRoute, 0);
    return () => {
      unsub();
      clearTimeout(t);
    };
  }, []);

  const loading = isLoading || tLoading;

  const isAuthScreen = AUTH_SCREENS.has(routeInfo.screen);
  const isTabScreen = TAB_SCREENS.has(routeInfo.screen);
  const hasOwnHeader = SCREENS_WITH_OWN_HEADER.has(routeInfo.screen);

  const showMemberTabBar = !!user && !trainer;
  const showTrainerTabBar = !!trainer;
  const showGlobalHeader =
    !!routeInfo.screen && !isAuthScreen && !isTabScreen && !hasOwnHeader;
  const showExerciseListFAB =
    routeInfo.screen === "ExerciseList" && !!user && !trainer;
  const showConditionListFAB =
    routeInfo.screen === "ConditionList" && !!user && !trainer;

  const fabBottom = isWeb
    ? GLOBAL_TAB_BAR_CONTENT_H + 34 + 16
    : GLOBAL_TAB_BAR_CONTENT_H + insets.bottom + 16;

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#FF6B35" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        {!user && !trainer ? (
          <>
            <RootStack.Screen name="Login" component={LoginScreen} />
            <RootStack.Screen name="Signup" component={SignupScreen} />
            <RootStack.Screen name="TrainerLogin" component={TrainerLoginScreen} />
            <RootStack.Screen name="TrainerSignup" component={TrainerSignupScreen} />
          </>
        ) : trainer ? (
          <>
            <RootStack.Screen name="TrainerTabs" component={TrainerTabNavigator} />
            <RootStack.Screen name="TrainerConditionView" component={TrainerConditionViewScreen} />
            <RootStack.Screen name="TrainerExerciseGuide" component={TrainerExerciseGuideScreen} />
            <RootStack.Screen name="TrainerPostureCapture" component={TrainerPostureCaptureScreen} />
            <RootStack.Screen name="TrainerPtLessonForm" component={TrainerPtLessonFormScreen} />
            <RootStack.Screen name="TrainerRecoverySchedules" component={TrainerRecoverySchedulesScreen} />
            <RootStack.Screen name="TrainerRecoveryForm" component={TrainerRecoveryFormScreen} />
            <RootStack.Screen name="TrainerRoutineForm" component={TrainerRoutineFormScreen} />
            <RootStack.Screen name="TrainerVideoFeedback" component={TrainerVideoFeedbackScreen} />
            <RootStack.Screen name="ExerciseVideoViewer" component={ExerciseVideoViewerScreen} />
            <RootStack.Screen name="EventDetail" component={EventDetailScreen} />
            <RootStack.Screen name="EventsList" component={EventsListScreen} />
          </>
        ) : (
          <>
            <RootStack.Screen name="MemberTabs" component={MemberTabNavigator} />
            <RootStack.Screen name="ActiveWorkout" component={ActiveWorkoutScreen} />
            <RootStack.Screen name="AiAnalysis" component={AiAnalysisScreen} />
            <RootStack.Screen name="AnalysisHistory" component={AnalysisHistoryScreen} />
            <RootStack.Screen name="Athena" component={AthenaScreen} />
            <RootStack.Screen name="ConditionForm" component={ConditionFormScreen} />
            <RootStack.Screen name="ExerciseForm" component={ExerciseFormScreen} />
            <RootStack.Screen name="ExerciseGuide" component={ExerciseGuideScreen} />
            <RootStack.Screen name="ExerciseList" component={ExerciseListScreen} />
            <RootStack.Screen name="ConditionList" component={ConditionListScreen} />
            <RootStack.Screen name="ExerciseVideoViewer" component={ExerciseVideoViewerScreen} />
            <RootStack.Screen name="FitnessState" component={FitnessStateScreen} />
            <RootStack.Screen name="Instagram" component={InstagramScreen} />
            <RootStack.Screen name="MealAnalysis" component={MealAnalysisScreen} />
            <RootStack.Screen name="MyBodyStyle" component={MyBodyStyleScreen} />
            <RootStack.Screen name="MyFeedback" component={MyFeedbackScreen} />
            <RootStack.Screen name="PostureTracking" component={PostureTrackingScreen} />
            <RootStack.Screen name="ProgressChart" component={ProgressChartScreen} />
            <RootStack.Screen name="AiTrainerMatch" component={AiTrainerMatchScreen} />
            <RootStack.Screen name="PtLessonForm" component={PtLessonFormScreen} />
            <RootStack.Screen name="RecoverySchedule" component={RecoveryScheduleScreen} />
            <RootStack.Screen name="EventDetail" component={EventDetailScreen} />
            <RootStack.Screen name="EventsList" component={EventsListScreen} />
          </>
        )}
      </RootStack.Navigator>

      {showGlobalHeader && (
        <View
          style={[styles.globalHeaderWrapper, { pointerEvents: "box-none" } as any]}
        >
          <GlobalHeader />
        </View>
      )}

      {showMemberTabBar && (
        <View style={styles.tabBarWrapper}>
          <GlobalMemberTabBar currentTab={routeInfo.tab} />
        </View>
      )}

      {showTrainerTabBar && (
        <View style={styles.tabBarWrapper}>
          <GlobalTrainerTabBar currentTab={routeInfo.tab} />
        </View>
      )}

      {showExerciseListFAB && (
        <Pressable
          style={[styles.fab, { bottom: fabBottom }]}
          onPress={() => {
            hapticMedium();
            navigationRef.navigate("ExerciseForm");
          }}
        >
          <Ionicons name="add" size={28} color="#fff" />
        </Pressable>
      )}

      {showConditionListFAB && (
        <Pressable
          style={[styles.fab, { bottom: fabBottom }]}
          onPress={() => {
            hapticMedium();
            navigationRef.navigate("ConditionForm");
          }}
        >
          <Ionicons name="add" size={28} color="#fff" />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: {
    flex: 1,
    backgroundColor: "#F5F6FA",
    alignItems: "center",
    justifyContent: "center",
  },
  globalHeaderWrapper: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 200,
  },
  tabBarWrapper: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 150,
  },
  fab: {
    position: "absolute",
    right: 20,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#FF6B35",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#FF6B35",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
    zIndex: 200,
  },
});
