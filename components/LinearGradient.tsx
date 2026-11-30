/**
 * Cross-platform LinearGradient shim.
 *
 * • Native  → delegates to react-native-linear-gradient (hardware-accelerated).
 * • Web     → renders a <View> whose backgroundImage is a CSS linear-gradient.
 *
 * Props are the same as react-native-linear-gradient so call sites need no changes.
 */
import React from "react";
import { Platform, View } from "react-native";
import type { ViewStyle, StyleProp } from "react-native";

// Only import the native module on non-web platforms to avoid the
// "requireNativeComponent is not a function" crash on web.
let NativeLinearGradient: React.ComponentType<any> | null = null;
if (Platform.OS !== "web") {
  // Lazy require so Metro doesn't evaluate on web
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  NativeLinearGradient = require("react-native-linear-gradient").default;
}

export interface LinearGradientPoint {
  x: number;
  y: number;
}

export interface LinearGradientProps {
  colors: string[];
  start?: LinearGradientPoint;
  end?: LinearGradientPoint;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

export default function LinearGradient({
  colors,
  start = { x: 0, y: 0 },
  end = { x: 1, y: 0 },
  style,
  children,
}: LinearGradientProps) {
  if (Platform.OS === "web") {
    // Convert start/end vectors → CSS angle
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const angle = Math.round(Math.atan2(dy, dx) * (180 / Math.PI) + 90);
    const colorStops = colors.join(", ");
    const backgroundImage = `linear-gradient(${angle}deg, ${colorStops})`;

    return (
      <View style={[style, { backgroundImage } as any]}>
        {children}
      </View>
    );
  }

  if (NativeLinearGradient) {
    return (
      <NativeLinearGradient colors={colors} start={start} end={end} style={style}>
        {children}
      </NativeLinearGradient>
    );
  }

  // Fallback: render first color as solid background
  return (
    <View style={[style, { backgroundColor: colors[0] ?? "transparent" }]}>
      {children}
    </View>
  );
}
