import { Ionicons, MaterialCommunityIcons } from "@/lib/icons";
import React from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Platform,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navGoBack, navNavigate, navReplace, navCanGoBack } from "@/src/navigation/navigationRef";
import Colors, { iosShadow } from "@/constants/colors";
import { AppHeader } from "@/components/AppHeader";
import { GLOBAL_TAB_BAR_CONTENT_H } from "@/components/GlobalTabBar";
import { t } from "@/lib/i18n";

const AI_FEATURES = [
  {
    id: "analysis",
    title: t("ai.features.analysis.title"),
    subtitle: t("ai.features.analysis.subtitle"),
    icon: "body-outline" as const,
    iconColor: "#FF6A33",
    iconBg: "#FFF0EA",
    screen: "AiAnalysis" as const,
  },
  {
    id: "trainer",
    title: t("ai.features.trainer.title"),
    subtitle: t("ai.features.trainer.subtitle"),
    icon: "chatbubble-ellipses-outline" as const,
    iconColor: "#D4AF37",
    iconBg: "#FFF8E1",
    screen: "Athena" as const,
  },
  {
    id: "meal",
    title: t("ai.features.meal.title"),
    subtitle: t("ai.features.meal.subtitle"),
    icon: "restaurant-outline" as const,
    iconColor: "#34C759",
    iconBg: "#E8F8EE",
    screen: "MealAnalysis" as const,
  },
  {
    id: "posture",
    title: t("ai.features.posture.title"),
    subtitle: t("ai.features.posture.subtitle"),
    icon: "accessibility-outline" as const,
    iconColor: "#007AFF",
    iconBg: "#E5F0FF",
    screen: "PostureTracking" as const,
  },
  {
    id: "shoe",
    title: t("ai.features.shoe.title"),
    subtitle: t("ai.features.shoe.subtitle"),
    icon: "footsteps-outline" as const,
    iconColor: "#FF9500",
    iconBg: "#FFF3E0",
    screen: null, // 준비 중
  },
  {
    id: "fitness-state",
    title: t("ai.features.fitness-state.title"),
    subtitle: t("ai.features.fitness-state.subtitle"),
    icon: "analytics-outline" as const,
    iconColor: "#FF6A33",
    iconBg: "#FFF0EA",
    screen: "FitnessState" as const,
  },
];

export default function AIHubScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <AppHeader standalone />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Platform.OS === "web" ? GLOBAL_TAB_BAR_CONTENT_H + 34 + 16 : GLOBAL_TAB_BAR_CONTENT_H + insets.bottom + 16 }]}
        showsVerticalScrollIndicator={false}
      >
        {AI_FEATURES.map((f) => (
          <Pressable key={f.id} style={styles.featureCard} onPress={() => { if (f.screen) navNavigate(f.screen as any); else Alert.alert(t("ai.comingSoon.title"), t("ai.comingSoon.message")); }}>
            <View style={[styles.featureIcon, { backgroundColor: f.iconBg }]}>
              <Ionicons name={f.icon} size={22} color={f.iconColor} />
            </View>
            <View style={styles.featureInfo}>
              <Text style={styles.featureTitle}>{f.title}</Text>
              <Text style={styles.featureSub}>{f.subtitle}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#B8C1CC" />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F4F5F7",
  },
  header: {
    height: 48,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E8E8E8",
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: "Pretendard-SemiBold",
    color: "#00192B",
  },
  scrollView: { flex: 1 },
  scrollContent: {
    padding: 16,
    gap: 10,
  },
  heroBanner: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    ...iosShadow,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 4,
  },
  heroIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: "#FFF8E1",
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitle: {
    fontSize: 16,
    fontFamily: "Pretendard-SemiBold",
    color: "#00192B",
  },
  heroSub: {
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: "#8E8E8E",
    lineHeight: 18,
  },
  featureCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 19,
    ...iosShadow,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 72,
  },
  featureIcon: {
    width: 34,
    height: 34,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  featureInfo: {
    flex: 1,
    gap: 2,
  },
  featureTitle: {
    fontSize: 16,
    fontFamily: "Pretendard-SemiBold",
    color: "#00192B",
  },
  featureSub: {
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: "#8E8E8E",
  },
});
