/**
 * lib/image-picker.ts
 * Drop-in shim matching expo-image-picker's interface.
 * On native: delegates to react-native-image-picker (lazy require).
 * On web: uses a hidden <input type="file"> element.
 */
import { Platform } from "react-native";

export interface ImagePickerAsset {
  uri: string;
  base64?: string | null;
  mimeType?: string;
  duration?: number;
  exif?: any;
}

export interface ImagePickerResult {
  canceled: boolean;
  assets: ImagePickerAsset[];
}

export interface ImagePickerOptions {
  /** "images", "videos", or legacy MediaTypeOptions string */
  mediaTypes?: string[] | string;
  quality?: number;
  base64?: boolean;
  allowsEditing?: boolean;
  aspect?: [number, number];
  exif?: boolean;
  videoMaxDuration?: number;
}

/** Backward-compat enum matching expo-image-picker.MediaTypeOptions */
export const MediaTypeOptions = {
  Images: "Images",
  Videos: "Videos",
  All: "All",
} as const;

// ─── helpers ────────────────────────────────────────────────────────────────

function normalizeMediaType(
  mediaTypes?: string[] | string
): "photo" | "video" | "mixed" {
  if (!mediaTypes) return "photo";
  if (Array.isArray(mediaTypes)) {
    const hasVideo = mediaTypes.includes("videos");
    const hasImage = mediaTypes.includes("images");
    if (hasVideo && hasImage) return "mixed";
    if (hasVideo) return "video";
    return "photo";
  }
  if (mediaTypes === MediaTypeOptions.Videos) return "video";
  if (mediaTypes === MediaTypeOptions.All) return "mixed";
  return "photo";
}

// ─── web implementation ──────────────────────────────────────────────────────

function webPickFile(
  mediaType: "photo" | "video" | "mixed",
  includeBase64: boolean
): Promise<ImagePickerResult> {
  return new Promise((resolve) => {
    if (typeof document === "undefined") {
      resolve({ canceled: true, assets: [] });
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    if (mediaType === "video") input.accept = "video/*";
    else if (mediaType === "mixed") input.accept = "image/*,video/*";
    else input.accept = "image/*";

    let settled = false;
    const settle = (result: ImagePickerResult) => {
      if (!settled) {
        settled = true;
        resolve(result);
      }
    };

    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        settle({ canceled: true, assets: [] });
        return;
      }
      const uri = URL.createObjectURL(file);
      let base64: string | undefined;
      if (includeBase64) {
        base64 = await new Promise<string>((res, rej) => {
          const reader = new FileReader();
          reader.onloadend = () =>
            res((reader.result as string).split(",")[1]);
          reader.onerror = rej;
          reader.readAsDataURL(file);
        });
      }
      settle({
        canceled: false,
        assets: [{ uri, base64, mimeType: file.type }],
      });
    };

    // Detect cancel via window focus returning with no file selected
    const onWindowFocus = () => {
      setTimeout(() => {
        if (!input.files?.length) settle({ canceled: true, assets: [] });
        window.removeEventListener("focus", onWindowFocus);
      }, 500);
    };
    window.addEventListener("focus", onWindowFocus);

    input.click();
  });
}

// ─── native implementation ───────────────────────────────────────────────────

function nativePick(
  launcher: "gallery" | "camera",
  options: ImagePickerOptions
): Promise<ImagePickerResult> {
  const mediaType = normalizeMediaType(options.mediaTypes);
  const rnipOptions: any = {
    mediaType,
    quality: options.quality ?? 0.7,
    includeBase64: options.base64 ?? false,
    includeExif: options.exif ?? false,
    saveToPhotos: false,
  };
  if (options.videoMaxDuration) {
    rnipOptions.durationLimit = options.videoMaxDuration;
  }

  return new Promise((resolve) => {
    const { launchImageLibrary, launchCamera } = require("react-native-image-picker");
    const fn = launcher === "camera" ? launchCamera : launchImageLibrary;
    fn(rnipOptions, (response: any) => {
      if (response.didCancel || response.errorCode) {
        resolve({ canceled: true, assets: [] });
        return;
      }
      const asset = response.assets?.[0];
      if (!asset) {
        resolve({ canceled: true, assets: [] });
        return;
      }
      resolve({
        canceled: false,
        assets: [
          {
            uri: asset.uri ?? "",
            base64: asset.base64,
            mimeType: asset.type,
            duration: asset.duration,
          },
        ],
      });
    });
  });
}

// ─── public API ─────────────────────────────────────────────────────────────

/** Always resolves to granted=true; actual permission is prompted by the picker itself. */
export async function requestCameraPermissionsAsync(): Promise<{
  granted: boolean;
  status: string;
}> {
  return { granted: true, status: "granted" };
}

/** Always resolves to granted=true; actual permission is prompted by the picker itself. */
export async function requestMediaLibraryPermissionsAsync(): Promise<{
  granted: boolean;
  status: string;
}> {
  return { granted: true, status: "granted" };
}

export async function launchImageLibraryAsync(
  options: ImagePickerOptions = {}
): Promise<ImagePickerResult> {
  if (Platform.OS === "web") {
    return webPickFile(
      normalizeMediaType(options.mediaTypes),
      options.base64 ?? false
    );
  }
  return nativePick("gallery", options);
}

export async function launchCameraAsync(
  options: ImagePickerOptions = {}
): Promise<ImagePickerResult> {
  if (Platform.OS === "web") {
    // Cameras not available via file-input on web; fall back to gallery
    return webPickFile(
      normalizeMediaType(options.mediaTypes),
      options.base64 ?? false
    );
  }
  return nativePick("camera", options);
}
