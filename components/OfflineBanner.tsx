import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { fetch } from "expo/fetch";

import { getApiUrl, queryClient } from "@/lib/query-client";
import {
  getIsOffline,
  reportNetworkSuccess,
  subscribeNetworkStatus,
} from "@/lib/network-status";

const PING_INTERVAL_MS = 5000;

/**
 * Non-blocking banner shown whenever the API layer reports that the server
 * is unreachable. While visible, it pings the server every few seconds and
 * dismisses itself automatically once connectivity is restored.
 */
export function OfflineBanner() {
  const [offline, setOffline] = useState(getIsOffline());
  const pingTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const wasOffline = useRef(false);

  useEffect(() => {
    return subscribeNetworkStatus((nowOffline) => {
      setOffline(nowOffline);
      if (wasOffline.current && !nowOffline) {
        // Connectivity restored: refetch queries that failed while offline
        // (e.g. the startup login check) so the app recovers on its own.
        queryClient.invalidateQueries();
      }
      wasOffline.current = nowOffline;
    });
  }, []);

  useEffect(() => {
    if (!offline) {
      if (pingTimer.current) {
        clearInterval(pingTimer.current);
        pingTimer.current = null;
      }
      return;
    }

    let cancelled = false;
    const ping = async () => {
      try {
        const baseUrl = getApiUrl();
        const res = await fetch(baseUrl, { method: "HEAD" });
        // Any HTTP response (even an error status) means the network is back.
        if (!cancelled && res) {
          reportNetworkSuccess();
        }
      } catch {
        // Still offline — keep the banner up.
      }
    };

    ping();
    pingTimer.current = setInterval(ping, PING_INTERVAL_MS);
    return () => {
      cancelled = true;
      if (pingTimer.current) {
        clearInterval(pingTimer.current);
        pingTimer.current = null;
      }
    };
  }, [offline]);

  if (!offline) return null;

  return (
    <View style={styles.banner} pointerEvents="none" accessibilityRole="alert">
      <Text style={styles.text}>네트워크 연결을 확인해 주세요</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: "absolute",
    top: 60,
    left: 16,
    right: 16,
    alignItems: "center",
    backgroundColor: "rgba(30, 30, 30, 0.92)",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    zIndex: 1001,
    elevation: 6,
  },
  text: {
    color: "#FFFFFF",
    fontSize: 13,
  },
});
