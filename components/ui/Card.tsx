import React, { ReactNode } from "react";
import { View, StyleSheet, ViewStyle } from "react-native";
import Colors, { iosShadow } from "@/constants/colors";

interface CardProps {
  children: ReactNode;
  style?: ViewStyle;
  noPadding?: boolean;
  testID?: string;
}

export function Card({ children, style, noPadding = false, testID }: CardProps) {
  return (
    <View
      testID={testID}
      style={[
        styles.card,
        iosShadow,
        noPadding ? undefined : styles.padding,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  padding: {
    padding: 16,
  },
});
