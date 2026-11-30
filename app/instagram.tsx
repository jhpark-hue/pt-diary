import { Ionicons } from "@/lib/icons";
import React from "react";
import { StyleSheet, View, Platform, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navGoBack } from "@/src/navigation/navigationRef";
import { WebView } from "react-native-webview";
import Colors from "@/constants/colors";

const INSTAGRAM_URL = "https://www.instagram.com/fitnessmazoo/";

export default function InstagramScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 }]}>
      <View style={styles.header}>
        <Pressable onPress={() => navGoBack()} style={styles.headerBtn} testID="instagram-back">
          <Ionicons name="close" size={24} color={Colors.text} />
        </Pressable>
        <View style={styles.headerTitleRow}>
          <Ionicons name="logo-instagram" size={20} color="#E1306C" />
        </View>
        <Pressable
          onPress={() => {
            const { Linking } = require("react-native");
            Linking.openURL(INSTAGRAM_URL);
          }}
          style={styles.headerBtn}
        >
          <Ionicons name="open-outline" size={20} color={Colors.textSecondary} />
        </Pressable>
      </View>
      <WebView
        source={{ uri: INSTAGRAM_URL }}
        style={styles.webview}
        startInLoadingState
        javaScriptEnabled
        domStorageEnabled
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    height: 48,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  headerBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  webview: {
    flex: 1,
  },
});
