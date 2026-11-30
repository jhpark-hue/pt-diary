/**
 * Location shim — replaces expo-location.
 *
 * Native: react-native-geolocation-service (Geolocation API) +
 *         Nominatim reverse-geocoding (free, no key required).
 * Web:    navigator.geolocation + Nominatim.
 *
 * All pure geocoding/cache logic lives in lib/geocache.ts so it can be
 * unit-tested in a plain Node.js environment without native-module mocking.
 */

import { Platform } from "react-native";

// ─── Types ──────────────────────────────────────────────────────────────────

export interface LocationCoords {
  latitude: number;
  longitude: number;
  altitude: number | null;
  accuracy: number | null;
  altitudeAccuracy: number | null;
  heading: number | null;
  speed: number | null;
}

export interface LocationObject {
  coords: LocationCoords;
  timestamp: number;
}

// Re-export shared types and pure geocoding functions from geocache.
export type { ReverseGeocodeResult } from "./geocache";
export {
  haversineDistanceM,
  reverseGeocodeAsync,
  _resetForTesting,
} from "./geocache";

export enum Accuracy {
  Lowest = 1,
  Low = 2,
  Balanced = 3,
  High = 4,
  Highest = 5,
  BestForNavigation = 6,
}

// ─── Permission ──────────────────────────────────────────────────────────────

export async function requestForegroundPermissionsAsync(): Promise<{ status: "granted" | "denied" | "undetermined" }> {
  if (Platform.OS === "web") {
    // Permissions are requested implicitly by the browser on first use.
    return { status: "granted" };
  }

  // On native, react-native-geolocation-service requires the permission to be
  // declared in the native project (Info.plist / AndroidManifest.xml).
  // Runtime request is handled by the OS automatically for iOS 12+/Android 6+.
  // We use the react-native PermissionsAndroid API on Android.
  if (Platform.OS === "android") {
    try {
      const { PermissionsAndroid } = await import("react-native");
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: "위치 권한 요청",
          message: "야외 운동 경로 생성에 현재 위치가 필요합니다.",
          buttonNeutral: "나중에",
          buttonNegative: "거부",
          buttonPositive: "허용",
        }
      );
      return { status: granted === PermissionsAndroid.RESULTS.GRANTED ? "granted" : "denied" };
    } catch {
      return { status: "denied" };
    }
  }

  // iOS: permission is requested by the OS on first getCurrentPosition call.
  return { status: "granted" };
}

// ─── Get position ────────────────────────────────────────────────────────────

export async function getCurrentPositionAsync(
  _options?: { accuracy?: Accuracy }
): Promise<LocationObject> {
  if (Platform.OS === "web") {
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            coords: {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              altitude: pos.coords.altitude,
              accuracy: pos.coords.accuracy,
              altitudeAccuracy: pos.coords.altitudeAccuracy,
              heading: pos.coords.heading,
              speed: pos.coords.speed,
            },
            timestamp: pos.timestamp,
          }),
        reject,
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
      );
    });
  }

  // Native
  const Geolocation = (await import("react-native-geolocation-service")).default;
  return new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          coords: {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            altitude: pos.coords.altitude ?? null,
            accuracy: pos.coords.accuracy ?? null,
            altitudeAccuracy: pos.coords.altitudeAccuracy ?? null,
            heading: pos.coords.heading ?? null,
            speed: pos.coords.speed ?? null,
          },
          timestamp: pos.timestamp,
        }),
      (err) => reject(new Error(err.message)),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
    );
  });
}
