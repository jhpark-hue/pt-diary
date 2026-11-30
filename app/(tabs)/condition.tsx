import { Ionicons } from "@/lib/icons";
import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { hapticLight, hapticMedium, hapticSuccess } from "@/lib/haptics";
import Colors, { iosShadow } from "@/constants/colors";
import ParallaxBackground from "@/components/ParallaxBackground";
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/lib/auth-context";
import { GLOBAL_TAB_BAR_CONTENT_H } from "@/components/GlobalTabBar";
import { t } from "@/lib/i18n";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    hapticMedium();
    if (Platform.OS === "web") {
      // window.confirm works on web where Alert.alert may not show a dialog
      if (!window.confirm(t("profile.logoutConfirm"))) return;
      setLoggingOut(true);
      try {
        await logout();
      } finally {
        setLoggingOut(false);
      }
      return;
    }
    Alert.alert(t("profile.logoutTitle"), t("profile.logoutConfirm"), [
      { text: t("profile.cancel"), style: "cancel" },
      {
        text: t("profile.logout"),
        style: "destructive",
        onPress: async () => {
          setLoggingOut(true);
          try {
            await logout();
          } finally {
            setLoggingOut(false);
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <ParallaxBackground />
      <AppHeader standalone />

      <View
        style={[
          styles.content,
          { paddingBottom: isWeb ? GLOBAL_TAB_BAR_CONTENT_H + 34 + 20 : GLOBAL_TAB_BAR_CONTENT_H + insets.bottom + 20 },
        ]}
      >
        {/* 프로필 카드 */}
        <View style={styles.profileCard}>
          <View style={styles.avatarCircle}>
            <Ionicons name="person" size={36} color={Colors.primary} />
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{user?.name ?? "-"}</Text>
            <Text style={styles.profileEmail}>{user?.email ?? "-"}</Text>
          </View>
        </View>

        {/* 로그아웃 버튼 */}
        <Pressable
          style={({ pressed }) => [styles.logoutBtn, pressed && styles.logoutBtnPressed]}
          onPress={handleLogout}
          disabled={loggingOut}
        >
          <Ionicons name="log-out-outline" size={20} color="#FF3B30" />
          <Text style={styles.logoutBtnText}>{loggingOut ? t("profile.loggingOut") : t("profile.logout")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 12,
  },

  profileCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    ...iosShadow,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.inputBg,
    alignItems: "center",
    justifyContent: "center",
  },
  profileInfo: { flex: 1, gap: 4 },
  profileName: {
    fontSize: 18,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
  },
  profileEmail: {
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: Colors.textMuted,
  },

  logoutBtn: {
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    ...iosShadow,
  },
  logoutBtnPressed: { opacity: 0.75 },
  logoutBtnText: {
    fontSize: 16,
    fontFamily: "Pretendard-Medium",
    color: "#FF3B30",
  },
});
