/**
 * lib/fs.ts
 * Cross-platform file helper.
 * On web: uses fetch + FileReader.
 * On native: delegates to react-native-fs (lazy require).
 */
import { Platform } from "react-native";

/**
 * Read a local file URI and return its contents as a raw base64 string
 * (no data-URL prefix).
 */
export async function readFileAsBase64(uri: string): Promise<string> {
  if (Platform.OS === "web") {
    const resp = await fetch(uri);
    const blob = await resp.blob();
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve((reader.result as string).split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  const RNFS = require("react-native-fs");
  // RNFS.readFile accepts both "file:///..." and "/abs/path"
  const path = uri.startsWith("file://") ? uri.slice("file://".length) : uri;
  return RNFS.readFile(path, "base64");
}
