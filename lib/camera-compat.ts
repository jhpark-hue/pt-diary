/**
 * lib/camera-compat.ts  (web version — loaded by Metro for web builds)
 * Provides stub implementations so the web bundle builds cleanly without
 * pulling in any native-only react-native-vision-camera code.
 */
import { useState, useCallback } from "react";

export function useCameraPermission() {
  const [hasPermission] = useState(false);
  const requestPermission = useCallback(async () => false as boolean, []);
  return { hasPermission, requestPermission };
}

export function useCameraDevice(_position: string) {
  return undefined as any;
}

// Stub Camera component — never rendered on web (guarded by !isWeb)
export const Camera = null as any;
