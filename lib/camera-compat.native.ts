/**
 * lib/camera-compat.native.ts  (native version — loaded by Metro for iOS/Android)
 * Re-exports react-native-vision-camera so active-workout.tsx can use the
 * real Camera implementation without importing vision-camera directly on web.
 */
export {
  Camera,
  useCameraPermission,
  useCameraDevice,
} from "react-native-vision-camera";
