import React, { useEffect, useState } from "react";
import {
  Image,
  View,
  Text,
  Pressable,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { QueryClientProvider } from "@tanstack/react-query";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { KeyboardProvider } from "react-native-keyboard-controller";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { OfflineBanner } from "@/components/OfflineBanner";
import { queryClient } from "@/lib/query-client";
import { AuthProvider } from "@/lib/auth-context";
import { TrainerAuthProvider } from "@/lib/trainer-auth-context";
import { navigationRef } from "@/src/navigation/navigationRef";
import { AppNavigator } from "@/src/navigation/AppNavigator";

SplashScreen.preventAutoHideAsync();

const PRELOAD_IMAGES: number[] = [
  require("@/assets/icons/body_chest.png"),
  require("@/assets/icons/body_back.png"),
  require("@/assets/icons/body_shoulder.png"),
  require("@/assets/icons/body_arm.png"),
  require("@/assets/icons/body_legs.png"),
  require("@/assets/icons/body_core.png"),
  require("@/assets/icons/heart.png"),
];

function AppContent() {
  const [fontWarningVisible, setFontWarningVisible] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    "Pretendard-Regular": require("@/assets/fonts/Pretendard-Regular.ttf"),
    "Pretendard-Medium": require("@/assets/fonts/Pretendard-Medium.ttf"),
    "Pretendard-SemiBold": require("@/assets/fonts/Pretendard-SemiBold.ttf"),
    "Pretendard-Bold": require("@/assets/fonts/Pretendard-Bold.ttf"),
    // react-native-vector-icons font families — required for web (@font-face injection)
    // and ensures the fonts are linked/available on native as well.
    Ionicons: require("react-native-vector-icons/Fonts/Ionicons.ttf"),
    MaterialCommunityIcons: require("react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf"),
    Feather: require("react-native-vector-icons/Fonts/Feather.ttf"),
  });

  // Warm image cache in the background (not blocking, web-safe)
  useEffect(() => {
    PRELOAD_IMAGES.forEach((source) => {
      try {
        const resolved = Image.resolveAssetSource(source);
        if (resolved?.uri) Image.prefetch(resolved.uri).catch(() => {});
      } catch {
        // resolveAssetSource may fail on web — ignore
      }
    });
  }, []);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  // Make font-loading failures observable instead of silently rendering
  // blank icon boxes (e.g. if an icon TTF fails to load).
  useEffect(() => {
    if (fontError) {
      console.error(
        "[App] Font loading failed — some icons/text may not render correctly:",
        fontError,
      );
      setFontWarningVisible(true);
    }
  }, [fontError]);

  if (!fontsLoaded && !fontError) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#FF6B35" />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef}>
      <AppNavigator />
      <OfflineBanner />
      {fontWarningVisible && (
        <View style={styles.fontWarningBanner} pointerEvents="box-none">
          <Text style={styles.fontWarningText}>
            일부 아이콘/글꼴을 불러오지 못했습니다. 화면이 다르게 보일 수
            있어요.
          </Text>
          <Pressable
            onPress={() => setFontWarningVisible(false)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="경고 닫기"
          >
            <Text style={styles.fontWarningClose}>✕</Text>
          </Pressable>
        </View>
      )}
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TrainerAuthProvider>
            <GestureHandlerRootView style={styles.root}>
              <SafeAreaProvider>
                <KeyboardProvider>
                  <AppContent />
                </KeyboardProvider>
              </SafeAreaProvider>
            </GestureHandlerRootView>
          </TrainerAuthProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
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
  fontWarningBanner: {
    position: "absolute",
    top: 60,
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(30, 30, 30, 0.92)",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    zIndex: 1000,
    elevation: 6,
  },
  fontWarningText: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 13,
    marginRight: 10,
  },
  fontWarningClose: {
    color: "#FFFFFF",
    fontSize: 14,
    padding: 2,
  },
});
