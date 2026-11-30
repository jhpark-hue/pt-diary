import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import type { TrainerTabParamList } from "./types";

import DashboardScreen from "@/app/(trainer-tabs)/index";
import ScheduleScreen from "@/app/(trainer-tabs)/schedule";
import MembersScreen from "@/app/(trainer-tabs)/members";
import VideosScreen from "@/app/(trainer-tabs)/videos";
import RevenueScreen from "@/app/(trainer-tabs)/revenue";
import EventsScreen from "@/app/(trainer-tabs)/events";
import NutritionScreen from "@/app/(trainer-tabs)/nutrition";
import ProfileScreen from "@/app/(trainer-tabs)/profile";

const Tab = createBottomTabNavigator<TrainerTabParamList>();

export function TrainerTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: "none" }, // Custom GlobalTrainerTabBar is used
      }}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Schedule" component={ScheduleScreen} />
      <Tab.Screen name="Members" component={MembersScreen} />
      <Tab.Screen name="Videos" component={VideosScreen} />
      <Tab.Screen name="Revenue" component={RevenueScreen} />
      <Tab.Screen name="Events" component={EventsScreen} />
      <Tab.Screen name="Nutrition" component={NutritionScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
