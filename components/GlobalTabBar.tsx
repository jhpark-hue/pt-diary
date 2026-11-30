import { Ionicons } from "@/lib/icons";
import React from "react";
import { View, Text, Pressable, StyleSheet, Platform, Dimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  HomeTabIcon,
  HistoryTabIcon,
  PTTabIcon,
  AITabIcon,
  MyTabIcon,
} from "@/components/TabIcons";
import { navigationRef } from "@/src/navigation/navigationRef";
import { t } from "@/lib/i18n";

const ACTIVE_COLOR = "#00192B";
const INACTIVE_COLOR = "#B8C1CC";
const TAB_CONTENT_H = 60;
const WEB_TAB_CONTENT_H = 50;

// 아이콘(24px) 왼쪽 엣지가 탭바 좌측에서 40px에 오도록 계산
// iconCenter = p + (screenW - 2p) / (2*5) = 52  →  8p = 520 - screenW
const _SW = Dimensions.get("window").width;
const MEMBER_TAB_H_PAD = Math.max(0, (520 - _SW) / 8);

export const GLOBAL_TAB_BAR_CONTENT_H = Platform.OS === "web" ? WEB_TAB_CONTENT_H : TAB_CONTENT_H;

const MEMBER_TABS = [
  { name: "Home", label: t("tabs.home"), Icon: HomeTabIcon },
  { name: "Exercise", label: t("tabs.records"), Icon: HistoryTabIcon },
  { name: "PtLog", label: t("tabs.pt"), Icon: PTTabIcon },
  { name: "AiHub", label: t("tabs.ai"), Icon: AITabIcon },
  { name: "Condition", label: t("tabs.myInfo"), Icon: MyTabIcon },
] as const;

const TRAINER_TABS = [
  { name: "Dashboard", label: "대시보드", icon: "grid-outline" as const, iconFocused: "grid" as const },
  { name: "Schedule", label: "스케줄", icon: "calendar-outline" as const, iconFocused: "calendar" as const },
  { name: "Members", label: "회원관리", icon: "people-outline" as const, iconFocused: "people" as const },
  { name: "Videos", label: "영상관리", icon: "videocam-outline" as const, iconFocused: "videocam" as const },
  { name: "Revenue", label: "매출", icon: "wallet-outline" as const, iconFocused: "wallet" as const },
  { name: "Events", label: "이벤트", icon: "megaphone-outline" as const, iconFocused: "megaphone" as const },
  { name: "Nutrition", label: "식단관리", icon: "nutrition-outline" as const, iconFocused: "nutrition" as const },
  { name: "Profile", label: "프로필", icon: "person-outline" as const, iconFocused: "person" as const },
] as const;

interface MemberTabBarProps {
  currentTab: string;
}

export function GlobalMemberTabBar({ currentTab }: MemberTabBarProps) {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";

  const barH = isWeb
    ? WEB_TAB_CONTENT_H + 34
    : TAB_CONTENT_H + insets.bottom;

  return (
    <View
      style={[
        styles.tabBar,
        { height: barH, paddingBottom: isWeb ? 34 : insets.bottom, paddingHorizontal: MEMBER_TAB_H_PAD },
      ]}
    >
      {MEMBER_TABS.map(({ name, label, Icon }) => {
        const focused = currentTab === name || (!currentTab && name === "Home");
        return (
          <Pressable
            key={name}
            style={styles.tab}
            onPress={() => navigationRef.navigate("MemberTabs", { screen: name } as any)}
          >
            <Icon color={focused ? ACTIVE_COLOR : INACTIVE_COLOR} size={24} />
            <Text
              style={[
                styles.label,
                {
                  color: focused ? ACTIVE_COLOR : INACTIVE_COLOR,
                  fontFamily: focused ? "Pretendard-Medium" : "Pretendard-Medium",
                },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

interface TrainerTabBarProps {
  currentTab: string;
}

export function GlobalTrainerTabBar({ currentTab }: TrainerTabBarProps) {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";

  const barH = isWeb
    ? WEB_TAB_CONTENT_H + 34
    : TAB_CONTENT_H + insets.bottom;

  return (
    <View
      style={[
        styles.tabBar,
        { height: barH, paddingBottom: isWeb ? 34 : insets.bottom },
      ]}
    >
      {TRAINER_TABS.map(({ name, label, icon, iconFocused }) => {
        const focused = currentTab === name || (!currentTab && name === "Dashboard");
        return (
          <Pressable
            key={name}
            style={styles.tab}
            onPress={() => navigationRef.navigate("TrainerTabs", { screen: name } as any)}
          >
            <Ionicons
              name={focused ? iconFocused : icon}
              size={22}
              color={focused ? ACTIVE_COLOR : INACTIVE_COLOR}
            />
            <Text
              style={[
                styles.label,
                {
                  color: focused ? ACTIVE_COLOR : INACTIVE_COLOR,
                  fontFamily: focused ? "Pretendard-Medium" : "Pretendard-Medium",
                },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#E8E8E8",
    zIndex: 150,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingTop: 8,
  },
  label: {
    fontSize: 10,
    letterSpacing: -0.1,
  },
});
