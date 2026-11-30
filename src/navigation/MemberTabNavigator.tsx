import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import type { MemberTabParamList } from "./types";

import HomeScreen from "@/app/(tabs)/index";
import ExerciseScreen from "@/app/(tabs)/exercise";
import PtLogScreen from "@/app/(tabs)/pt-log";
import AiHubScreen from "@/app/(tabs)/ai-hub";
import ConditionScreen from "@/app/(tabs)/condition";
import OutdoorWorkoutScreen from "@/app/(tabs)/outdoor-workout";
import OutdoorWorkoutResultScreen from "@/app/(tabs)/outdoor-workout-result";

const Tab = createBottomTabNavigator<MemberTabParamList>();

export function MemberTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: "none" }, // Custom GlobalTabBar is used
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Exercise" component={ExerciseScreen} />
      <Tab.Screen name="PtLog" component={PtLogScreen} />
      <Tab.Screen name="AiHub" component={AiHubScreen} />
      <Tab.Screen name="Condition" component={ConditionScreen} />
      <Tab.Screen name="OutdoorWorkout" component={OutdoorWorkoutScreen} />
      <Tab.Screen name="OutdoorWorkoutResult" component={OutdoorWorkoutResultScreen} />
    </Tab.Navigator>
  );
}
