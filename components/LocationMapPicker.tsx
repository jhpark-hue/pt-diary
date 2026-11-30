/**
 * LocationMapPicker — an OpenStreetMap (Leaflet) map that lets the user tap
 * to place a draggable pin and reports the picked coordinates.
 *
 * Web:    rendered inside an <iframe srcDoc> (react-native-webview does not
 *         support web); communicates via window.postMessage.
 * Native: rendered inside react-native-webview; communicates via
 *         window.ReactNativeWebView.postMessage.
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Platform, View, Text, StyleSheet, ActivityIndicator, Pressable } from "react-native";

export interface PickedCoords {
  lat: number;
  lng: number;
}

interface Props {
  initialLat: number;
  initialLng: number;
  onCoordsChange: (coords: PickedCoords) => void;
}

const MSG_PREFIX = "a2t-map-pick:";
const STATUS_PREFIX = "a2t-map-status:";

function buildHtml(lat: number, lng: number): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  html, body, #map { margin: 0; padding: 0; height: 100%; width: 100%; }
  .leaflet-control-attribution { font-size: 9px; }
</style>
</head>
<body>
<div id="map"></div>
<script>
  function sendStatus(status) {
    var msg = '${STATUS_PREFIX}' + status;
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(msg);
    } else if (window.parent && window.parent !== window) {
      window.parent.postMessage(msg, '*');
    }
  }
</script>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" onerror="sendStatus('error')"></script>
<script>
  if (typeof L === 'undefined') {
    sendStatus('error');
  } else {
  var map = L.map('map', { zoomControl: true }).setView([${lat}, ${lng}], 15);
  var tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap'
  }).addTo(map);

  var loadedOnce = false;
  tiles.on('load', function () {
    if (!loadedOnce) { loadedOnce = true; sendStatus('loaded'); }
  });
  tiles.on('tileerror', function () {
    if (!loadedOnce) sendStatus('error');
  });

  var marker = L.marker([${lat}, ${lng}], { draggable: true }).addTo(map);

  function send(latlng) {
    var msg = '${MSG_PREFIX}' + JSON.stringify({ lat: latlng.lat, lng: latlng.lng });
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(msg);
    } else if (window.parent && window.parent !== window) {
      window.parent.postMessage(msg, '*');
    }
  }

  map.on('click', function (e) {
    marker.setLatLng(e.latlng);
    send(e.latlng);
  });
  marker.on('dragend', function () {
    send(marker.getLatLng());
  });

  // Defer the initial send by one tick so the ReactNativeWebView bridge
  // is guaranteed to be injected before the message fires (Android).
  setTimeout(function () { send(marker.getLatLng()); }, 0);
  }
</script>
</body>
</html>`;
}

function parseStatus(data: unknown): "loaded" | "error" | null {
  if (typeof data !== "string" || !data.startsWith(STATUS_PREFIX)) return null;
  const status = data.slice(STATUS_PREFIX.length);
  return status === "loaded" || status === "error" ? status : null;
}

function parseMessage(data: unknown): PickedCoords | null {
  if (typeof data !== "string" || !data.startsWith(MSG_PREFIX)) return null;
  try {
    const parsed = JSON.parse(data.slice(MSG_PREFIX.length));
    if (typeof parsed.lat === "number" && typeof parsed.lng === "number") {
      return { lat: parsed.lat, lng: parsed.lng };
    }
  } catch {}
  return null;
}

const TILE_LOAD_TIMEOUT_MS = 8000;

function WebMapPicker({ initialLat, initialLng, onCoordsChange }: Props) {
  const html = useMemo(() => buildHtml(initialLat, initialLng), [initialLat, initialLng]);
  const cbRef = useRef(onCoordsChange);
  cbRef.current = onCoordsChange;
  // "loading" → waiting for tiles; "ready" → tiles rendered; "error" → tile
  // load failed or timed out (no network).
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  // Bumping the key fully re-mounts the iframe so retry re-fetches everything.
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const mapStatus = parseStatus(event.data);
      if (mapStatus === "loaded") setStatus((s) => (s === "error" ? s : "ready"));
      else if (mapStatus === "error") setStatus((s) => (s === "ready" ? s : "error"));
      const coords = parseMessage(event.data);
      if (coords) cbRef.current(coords);
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, []);

  useEffect(() => {
    if (status !== "loading") return;
    const timeout = setTimeout(() => setStatus("error"), TILE_LOAD_TIMEOUT_MS);
    return () => clearTimeout(timeout);
  }, [status, reloadKey]);

  return (
    <View style={styles.container}>
      <iframe
        key={reloadKey}
        srcDoc={html}
        style={{ border: "none", width: "100%", height: "100%" }}
        title="지도에서 위치 선택"
        sandbox="allow-scripts"
      />
      {status === "loading" && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#FF6A33" />
        </View>
      )}
      {status === "error" && (
        <View style={styles.loadingOverlay}>
          <Text style={styles.errorText}>
            지도를 불러올 수 없어요.{"\n"}네트워크를 확인해 주세요.
          </Text>
          <Pressable
            style={styles.retryBtn}
            onPress={() => {
              setStatus("loading");
              setReloadKey((k) => k + 1);
            }}
            testID="map-retry"
          >
            <Text style={styles.retryBtnText}>다시 시도</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function NativeMapPicker({ initialLat, initialLng, onCoordsChange }: Props) {
  const html = useMemo(() => buildHtml(initialLat, initialLng), [initialLat, initialLng]);
  // "loading" → waiting for tiles; "ready" → tiles rendered; "error" → tile
  // load failed or timed out (no network).
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  // Bumping the key fully re-mounts the WebView so retry re-fetches everything.
  const [reloadKey, setReloadKey] = useState(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (status !== "loading") return;
    timeoutRef.current = setTimeout(() => setStatus("error"), TILE_LOAD_TIMEOUT_MS);
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [status, reloadKey]);

  // Lazy require so web bundles never touch the native module.
  const WebView = require("react-native-webview").WebView;
  return (
    <View style={styles.container}>
      <WebView
        key={reloadKey}
        originWhitelist={["*"]}
        source={{ html }}
        onMessage={(event: { nativeEvent: { data: string } }) => {
          const data = event.nativeEvent.data;
          const mapStatus = parseStatus(data);
          if (mapStatus === "loaded") setStatus((s) => (s === "error" ? s : "ready"));
          else if (mapStatus === "error") setStatus((s) => (s === "ready" ? s : "error"));
          const coords = parseMessage(data);
          if (coords) onCoordsChange(coords);
        }}
        onError={() => setStatus("error")}
        javaScriptEnabled
        domStorageEnabled
        // Prevent iOS link-preview popup on long-press
        allowsLinkPreview={false}
        // Required on Android for the WebView itself to respect border-radius;
        // overflow:hidden on the parent View does not clip WebView on Android.
        style={styles.webView}
      />
      {status === "loading" && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#FF6A33" />
        </View>
      )}
      {status === "error" && (
        <View style={styles.loadingOverlay}>
          <Text style={styles.errorText}>
            지도를 불러올 수 없어요.{"\n"}네트워크를 확인해 주세요.
          </Text>
          <Pressable
            style={styles.retryBtn}
            onPress={() => {
              setStatus("loading");
              setReloadKey((k) => k + 1);
            }}
            testID="map-retry"
          >
            <Text style={styles.retryBtnText}>다시 시도</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export default function LocationMapPicker(props: Props) {
  return Platform.OS === "web" ? <WebMapPicker {...props} /> : <NativeMapPicker {...props} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#EEF1F5",
  },
  // On Android, overflow:hidden on the parent View doesn't clip the WebView.
  // Setting borderRadius + overflow on the WebView style itself ensures correct clipping.
  webView: {
    flex: 1,
    borderRadius: 12,
    overflow: "hidden" as "hidden",
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EEF1F5",
    borderRadius: 12,
    gap: 14,
  },
  errorText: {
    fontSize: 14,
    fontFamily: "Pretendard-Medium",
    color: "#5A6472",
    textAlign: "center",
    lineHeight: 21,
  },
  retryBtn: {
    paddingHorizontal: 22,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FF6A33",
    alignItems: "center",
    justifyContent: "center",
  },
  retryBtnText: {
    fontSize: 14,
    fontFamily: "Pretendard-SemiBold",
    color: "#fff",
  },
});
