/**
 * Function-component wrappers around react-native-vector-icons class components.
 *
 * react-native-vector-icons exposes PureComponent-based classes. The React
 * Compiler (enabled for our source files) can mishandle class components that
 * come from outside the compiled module boundary, sometimes generating code
 * that violates the Rules of Hooks. Wrapping each icon family in a plain
 * function component prevents the compiler from trying to "optimize" the class
 * component render and keeps the integration stable on web.
 */

import React from "react";
import { type TextStyle } from "react-native";

import RNIonicons from "react-native-vector-icons/Ionicons";
import RNMaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import RNFeather from "react-native-vector-icons/Feather";

export type IconProps = {
  name: string;
  size?: number;
  color?: string;
  style?: TextStyle;
};

export function Ionicons({ name, size, color, style }: IconProps) {
  return <RNIonicons name={name} size={size} color={color} style={style} />;
}

export function MaterialCommunityIcons({ name, size, color, style }: IconProps) {
  return (
    <RNMaterialCommunityIcons
      name={name}
      size={size}
      color={color}
      style={style}
    />
  );
}

export function Feather({ name, size, color, style }: IconProps) {
  return <RNFeather name={name} size={size} color={color} style={style} />;
}
