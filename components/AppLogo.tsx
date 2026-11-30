import { Image } from "react-native";

export function AppLogo() {
  return (
    <Image
      source={require("../assets/images/app-logo.png")}
      style={{ width: 18, height: 18 }}
      resizeMode="contain"
    />
  );
}
