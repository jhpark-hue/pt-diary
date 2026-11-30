/**
 * lib/video-thumbnails.ts
 * Drop-in shim matching expo-video-thumbnails.getThumbnailAsync.
 * On native: delegates to react-native-create-thumbnail (lazy require).
 * On web: not supported – returns the video URI itself as a stub.
 */
import { Platform } from "react-native";

export interface ThumbnailResult {
  uri: string;
}

/**
 * Extract a video frame at the given time offset (milliseconds).
 */
export async function getThumbnailAsync(
  uri: string,
  options: { time: number; quality?: number }
): Promise<ThumbnailResult> {
  if (Platform.OS === "web") {
    // Thumbnail extraction is not available on web; return the video URI as fallback.
    return { uri };
  }

  const { createThumbnail } = require("react-native-create-thumbnail");

  // Normalize the URI for react-native-create-thumbnail:
  //   - content:// (Android gallery)  → pass through unchanged
  //   - file://... already prefixed    → pass through unchanged
  //   - /absolute/path (no scheme)     → add file:// prefix
  // Never rewrite content:// to file://, which would produce an invalid URI.
  let url: string;
  if (uri.startsWith("content://") || uri.startsWith("file://") || uri.startsWith("http")) {
    url = uri;
  } else {
    // bare absolute path — add file:// scheme
    url = `file://${uri}`;
  }

  const result = await createThumbnail({
    url,
    timeStamp: options.time,
    quality: options.quality ?? 0.7,
  });

  // createThumbnail returns { path, ... }; map to { uri }
  return { uri: result.path };
}
