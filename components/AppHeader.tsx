import { Ionicons } from "@/lib/icons";
import React from "react";
import { View, Text, Pressable, StyleSheet, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppLogo } from "@/components/AppLogo";
import { navCanGoBack, navGoBack } from "@/src/navigation/navigationRef";

export const APP_HEADER_H = 48;

interface AppHeaderProps {
  extraRight?: React.ReactNode;
  onClose?: () => void;
  standalone?: boolean;
  title?: string;
}

export function AppHeader({ extraRight, onClose, standalone = false, title }: AppHeaderProps) {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";

  const topPad = standalone ? (isWeb ? 67 : insets.top) : 0;

  // On root tab screens there is no history to go back to — hide the arrow.
  const canGoBack = navCanGoBack();

  const goBack = () => {
    if (navCanGoBack()) navGoBack();
  };

  const handleClose = onClose ?? goBack;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.inner}>
        {canGoBack ? (
          <Pressable style={styles.backBtn} onPress={goBack} hitSlop={8}>
            <Ionicons name="chevron-back" size={24} color="#00192B" />
          </Pressable>
        ) : (
          <View style={styles.backBtn} />
        )}
        <View style={styles.centerRow}>
          <AppLogo />
          <Text style={styles.title}>{title ?? "PT Diary"}</Text>
        </View>
        <View style={styles.rightGroup}>
          {extraRight}
          <View style={styles.pill}>
            <Pressable style={styles.pillBtn}>
              <Ionicons name="ellipsis-horizontal" size={18} color="#00192B" />
            </Pressable>
            <View style={styles.pillDivider} />
            <Pressable style={styles.pillBtn} onPress={handleClose}>
              <Ionicons name="close" size={18} color="#00192B" />
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E8E8E8",
  },
  inner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    height: APP_HEADER_H,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  centerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    paddingHorizontal: 4,
  },
  title: {
    fontFamily: "Pretendard-SemiBold",
    fontSize: 17,
    color: "#00192B",
  },
  rightGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F2F2F7",
    borderRadius: 10,
    overflow: "hidden",
  },
  pillBtn: {
    width: 36,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  pillDivider: {
    width: 1,
    height: 16,
    backgroundColor: "#D1D1D6",
  },
});
