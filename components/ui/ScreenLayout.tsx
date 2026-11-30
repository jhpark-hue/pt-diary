import React, { ReactNode } from "react";
import { View, StyleSheet, ViewStyle, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Colors from "@/constants/colors";

interface ScreenLayoutProps {
  children: ReactNode;
  style?: ViewStyle;
  backgroundColor?: string;
  edges?: Array<"top" | "bottom" | "left" | "right">;
  testID?: string;
}

export function ScreenLayout({
  children,
  style,
  backgroundColor = Colors.background,
  edges = ["top", "bottom"],
  testID,
}: ScreenLayoutProps) {
  return (
    <View style={[styles.outer, { backgroundColor }]} testID={testID}>
      <SafeAreaView
        edges={edges}
        style={[styles.safe, style]}
      >
        {children}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
});
