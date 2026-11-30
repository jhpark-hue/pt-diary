import { Ionicons } from "@/lib/icons";
import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Platform,
  ActivityIndicator,
  Alert,
  Animated,
  Modal,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
} from "react-native";
import { AppLogo } from "@/components/AppLogo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navGoBack, navNavigate, navReplace, navCanGoBack } from "@/src/navigation/navigationRef";
import Svg, { Path } from "react-native-svg";
import * as Location from "@/lib/location";
import Colors from "@/constants/colors";
import { apiRequest } from "@/lib/query-client";
import type { ElevationPoint, OutdoorPlan } from "@/types/workout";
import type { BodyAnalysisRecord } from "@/types/analysis";
import { setOutdoorResult } from "@/lib/outdoor-plan-store";
import { fetchElevationData } from "@/lib/elevation";
import LocationMapPicker, { type PickedCoords } from "@/components/LocationMapPicker";

const isWeb = Platform.OS === ("web" as string);
const TAB_BAR_HEIGHT = isWeb ? 84 : 60;

function IOSToggle({ value, onValueChange }: { value: boolean; onValueChange: (v: boolean) => void }) {
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(anim, { toValue: value ? 1 : 0, useNativeDriver: false, speed: 20, bounciness: 4 }).start();
  }, [value]);
  const trackBg = anim.interpolate({ inputRange: [0, 1], outputRange: ["#E0E3E8", "#FF6A33"] });
  const thumbLeft = anim.interpolate({ inputRange: [0, 1], outputRange: [7, 24] });
  const thumbSize = anim.interpolate({ inputRange: [0, 1], outputRange: [16, 24] });
  const thumbTop = anim.interpolate({ inputRange: [0, 1], outputRange: [8, 4] });
  const thumbRadius = anim.interpolate({ inputRange: [0, 1], outputRange: [8, 12] });
  return (
    <Pressable onPress={() => onValueChange(!value)} style={{ width: 51, height: 32 }}>
      <Animated.View style={{ width: 51, height: 32, borderRadius: 16, backgroundColor: trackBg }}>
        <Animated.View style={{
          position: "absolute", top: thumbTop, left: thumbLeft,
          width: thumbSize, height: thumbSize, borderRadius: thumbRadius, backgroundColor: "#fff",
          shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.2, shadowRadius: 2, elevation: 3,
        }} />
      </Animated.View>
    </Pressable>
  );
}

type RadiusOption = 1 | 2 | 3;

// ─── Nominatim search result ─────────────────────────────────────────────────

interface NominatimPlace {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    suburb?: string;
    quarter?: string;
    neighbourhood?: string;
    county?: string;
    city_district?: string;
    city?: string;
    town?: string;
    village?: string;
    state?: string;
  };
}

// ─── Location Picker Modal ───────────────────────────────────────────────────

function LocationPickerModal({
  visible,
  onClose,
  onSelect,
  initialCoords,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (lat: number, lng: number, name: string) => void;
  initialCoords?: { latitude: number; longitude: number } | null;
}) {
  const [mode, setMode] = useState<"search" | "map">("search");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NominatimPlace[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [mapCoords, setMapCoords] = useState<PickedCoords | null>(null);
  const [confirming, setConfirming] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reset state when modal opens
  useEffect(() => {
    if (visible) {
      setMode("search");
      setQuery("");
      setResults([]);
      setSearchError(null);
      setMapCoords(null);
      setConfirming(false);
    }
  }, [visible]);

  const handleConfirmMapPick = async () => {
    if (!mapCoords || confirming) return;
    setConfirming(true);
    try {
      const results = await Location.reverseGeocodeAsync({
        latitude: mapCoords.lat,
        longitude: mapCoords.lng,
      });
      const r = results?.[0];
      const name =
        r?.district ||
        r?.name ||
        r?.subregion ||
        r?.city ||
        r?.region ||
        "지도에서 선택한 위치";
      onSelect(mapCoords.lat, mapCoords.lng, name);
    } catch {
      onSelect(mapCoords.lat, mapCoords.lng, "지도에서 선택한 위치");
    } finally {
      setConfirming(false);
    }
  };

  const search = useCallback(async (text: string) => {
    if (text.trim().length < 2) {
      setResults([]);
      setSearchError(null);
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const resp = await apiRequest("GET", `/api/geocode/search?q=${encodeURIComponent(text)}`);
      const data: NominatimPlace[] = await resp.json();
      setResults(data);
      if (data.length === 0) setSearchError("검색 결과가 없어요.");
    } catch {
      setSearchError("검색 중 오류가 발생했어요.");
    } finally {
      setSearching(false);
    }
  }, []);

  const handleChangeText = (text: string) => {
    setQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(text), 600);
  };

  const handleSelect = (place: NominatimPlace) => {
    const lat = parseFloat(place.lat);
    const lng = parseFloat(place.lon);
    const addr = place.address ?? {};
    const name =
      addr.suburb ??
      addr.quarter ??
      addr.neighbourhood ??
      addr.city_district ??
      addr.county ??
      addr.city ??
      addr.town ??
      addr.village ??
      place.display_name.split(",")[0];
    onSelect(lat, lng, name);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={pickerStyles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={pickerStyles.backdrop} onPress={onClose} />
        <View style={pickerStyles.sheet}>
          {/* Handle */}
          <View style={pickerStyles.handle} />

          {/* Title row */}
          <View style={pickerStyles.titleRow}>
            <Text style={pickerStyles.title}>위치 선택</Text>
            <Pressable onPress={onClose} style={pickerStyles.closeBtn}>
              <Ionicons name="close" size={20} color="#8A929E" />
            </Pressable>
          </View>

          {/* Mode tabs */}
          <View style={pickerStyles.tabRow}>
            <Pressable
              style={[pickerStyles.tabItem, mode === "search" && pickerStyles.tabItemActive]}
              onPress={() => setMode("search")}
              testID="picker-tab-search"
            >
              <Ionicons name="search" size={14} color={mode === "search" ? Colors.accent : "#8A929E"} />
              <Text style={[pickerStyles.tabText, mode === "search" && pickerStyles.tabTextActive]}>검색</Text>
            </Pressable>
            <Pressable
              style={[pickerStyles.tabItem, mode === "map" && pickerStyles.tabItemActive]}
              onPress={() => setMode("map")}
              testID="picker-tab-map"
            >
              <Ionicons name="map-outline" size={14} color={mode === "map" ? Colors.accent : "#8A929E"} />
              <Text style={[pickerStyles.tabText, mode === "map" && pickerStyles.tabTextActive]}>지도에서 선택</Text>
            </Pressable>
          </View>

          {mode === "map" ? (
            <View style={pickerStyles.mapWrap}>
              <LocationMapPicker
                initialLat={initialCoords?.latitude ?? 37.5665}
                initialLng={initialCoords?.longitude ?? 126.978}
                onCoordsChange={setMapCoords}
              />
              <Text style={pickerStyles.mapHint}>
                지도를 탭하거나 핀을 드래그해 위치를 지정하세요
              </Text>
              <TouchableOpacity
                style={[pickerStyles.confirmBtn, (!mapCoords || confirming) && pickerStyles.confirmBtnDisabled]}
                onPress={handleConfirmMapPick}
                disabled={!mapCoords || confirming}
                activeOpacity={0.8}
                testID="map-pick-confirm"
              >
                {confirming ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={pickerStyles.confirmBtnText}>이 위치로 선택</Text>
                )}
              </TouchableOpacity>
            </View>
          ) : (
          <>
          {/* Search input */}
          <View style={pickerStyles.inputRow}>
            <Ionicons name="search" size={16} color="#B8C1CC" style={pickerStyles.searchIcon} />
            <TextInput
              style={pickerStyles.input}
              placeholder="주소 또는 장소 이름 검색"
              placeholderTextColor="#B8C1CC"
              value={query}
              onChangeText={handleChangeText}
              autoFocus
              returnKeyType="search"
              onSubmitEditing={() => {
                if (debounceRef.current) clearTimeout(debounceRef.current);
                search(query);
              }}
            />
            {searching && <ActivityIndicator size="small" color={Colors.accent} style={{ marginLeft: 8 }} />}
            {!searching && query.length > 0 && (
              <Pressable onPress={() => { setQuery(""); setResults([]); setSearchError(null); }}>
                <Ionicons name="close-circle" size={16} color="#B8C1CC" />
              </Pressable>
            )}
          </View>

          {/* Results */}
          {searchError ? (
            <View style={pickerStyles.emptyWrap}>
              <Text style={pickerStyles.emptyText}>{searchError}</Text>
            </View>
          ) : results.length === 0 && !searching && query.length < 2 ? (
            <View style={pickerStyles.emptyWrap}>
              <Ionicons name="location-outline" size={36} color="#DDE1E8" />
              <Text style={pickerStyles.emptyText}>지역명이나 주소를 입력해 주세요</Text>
            </View>
          ) : (
            <FlatList
              data={results}
              keyExtractor={(item) => String(item.place_id)}
              style={pickerStyles.list}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => {
                const parts = item.display_name.split(",");
                const primary = parts[0]?.trim() ?? item.display_name;
                const secondary = parts.slice(1, 3).join(",").trim();
                return (
                  <TouchableOpacity
                    style={pickerStyles.resultItem}
                    onPress={() => handleSelect(item)}
                    activeOpacity={0.7}
                  >
                    <View style={pickerStyles.resultIcon}>
                      <Ionicons name="location" size={16} color={Colors.accent} />
                    </View>
                    <View style={pickerStyles.resultText}>
                      <Text style={pickerStyles.resultPrimary} numberOfLines={1}>{primary}</Text>
                      {secondary ? (
                        <Text style={pickerStyles.resultSecondary} numberOfLines={1}>{secondary}</Text>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                );
              }}
              ItemSeparatorComponent={() => <View style={pickerStyles.separator} />}
            />
          )}
          </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const pickerStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingBottom: 32,
    maxHeight: "80%",
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#DDE1E8",
    alignSelf: "center",
    marginTop: 10,
    marginBottom: 4,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
  },
  title: {
    fontSize: 16,
    fontFamily: "Pretendard-SemiBold",
    color: "#1A1E27",
  },
  closeBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F4F5F7",
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Pretendard-Regular",
    color: "#1A1E27",
    height: 44,
  },
  emptyWrap: {
    alignItems: "center",
    paddingVertical: 40,
    gap: 10,
  },
  emptyText: {
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: "#B8C1CC",
  },
  list: {
    flexGrow: 0,
  },
  resultItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    gap: 10,
  },
  resultIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: Colors.accent + "15",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  resultText: {
    flex: 1,
    gap: 2,
  },
  resultPrimary: {
    fontSize: 14,
    fontFamily: "Pretendard-Medium",
    color: "#1A1E27",
  },
  resultSecondary: {
    fontSize: 12,
    fontFamily: "Pretendard-Regular",
    color: "#8A929E",
  },
  separator: {
    height: 1,
    backgroundColor: "#F0F2F5",
    marginLeft: 42,
  },
  tabRow: {
    flexDirection: "row",
    backgroundColor: "#F4F5F7",
    borderRadius: 12,
    padding: 4,
    marginBottom: 12,
  },
  tabItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    borderRadius: 9,
  },
  tabItemActive: {
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    fontSize: 13,
    fontFamily: "Pretendard-Medium",
    color: "#8A929E",
  },
  tabTextActive: {
    color: Colors.accent,
    fontFamily: "Pretendard-SemiBold",
  },
  mapWrap: {
    height: 380,
    gap: 10,
  },
  mapHint: {
    fontSize: 12,
    fontFamily: "Pretendard-Regular",
    color: "#8A929E",
    textAlign: "center",
  },
  confirmBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: Colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnDisabled: {
    opacity: 0.5,
  },
  confirmBtnText: {
    fontSize: 15,
    fontFamily: "Pretendard-SemiBold",
    color: "#fff",
  },
});

export default function OutdoorWorkoutScreen() {
  const insets = useSafeAreaInsets();
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [locationName, setLocationName] = useState<string>("내 위치");
  const [gpsUnavailable, setGpsUnavailable] = useState(false);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedRadius, setSelectedRadius] = useState<RadiusOption>(1);
  const [destination, setDestination] = useState<{ latitude: number; longitude: number } | null>(null);
  const [autoDestEnabled, setAutoDestEnabled] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [plan, setPlan] = useState<OutdoorPlan | null>(null);
  const [elevationPoints, setElevationPoints] = useState<ElevationPoint[]>([]);
  const [elevationUnavailable, setElevationUnavailable] = useState(false);
  const [workoutMode, setWorkoutMode] = useState<"walking" | "hiking">("walking");
  const [bodyAnalysis, setBodyAnalysis] = useState<BodyAnalysisRecord | null>(null);
  const [loadingBody, setLoadingBody] = useState(false);

  useEffect(() => {
    requestLocation();
    fetchBodyAnalysis();
  }, []);

  const fetchBodyAnalysis = async () => {
    setLoadingBody(true);
    try {
      const res = await apiRequest("GET", "/api/analysis-records?type=body");
      const data = await res.json();
      if (data.success && data.records && data.records.length > 0) {
        setBodyAnalysis(data.records[0]);
      }
    } catch (err) {
      console.error("Failed to fetch body analysis:", err);
    } finally {
      setLoadingBody(false);
    }
  };

  const reverseGeocode = async (lat: number, lng: number) => {
    try {
      const results = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      if (results && results.length > 0) {
        const r = results[0];
        const name = r.district || r.subregion || r.city || r.region || "내 위치";
        setLocationName(name);
        return;
      }
    } catch {}
    setLocationName("내 위치");
  };

  const requestLocation = async () => {
    setLoading(true);
    setGpsUnavailable(false);
    try {
      if (isWeb) {
        try {
          const position = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 10000,
            });
          });
          const loc = {
            coords: {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              altitude: position.coords.altitude,
              accuracy: position.coords.accuracy,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
            },
            timestamp: position.timestamp,
          } as Location.LocationObject;
          setLocation(loc);
          setGpsUnavailable(false);
          await reverseGeocode(loc.coords.latitude, loc.coords.longitude);
        } catch {
          // Web GPS unavailable — set fallback and let user pick manually
          const loc = {
            coords: { latitude: 37.5665, longitude: 126.978, altitude: 38, accuracy: 10, altitudeAccuracy: null, heading: null, speed: null },
            timestamp: Date.now(),
          } as Location.LocationObject;
          setLocation(loc);
          setLocationName("서울");
          setGpsUnavailable(true);
        }
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          // Permission denied — set Seoul fallback so the planner stays usable,
          // and mark GPS unavailable so the picker button is visible.
          const fallback: Location.LocationObject = {
            coords: {
              latitude: 37.5665,
              longitude: 126.978,
              altitude: 38,
              accuracy: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
            },
            timestamp: Date.now(),
          };
          setLocation(fallback);
          setLocationName("서울");
          setGpsUnavailable(true);
          setLoading(false);
          return;
        }
        try {
          const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
          setLocation(loc);
          setGpsUnavailable(false);
          await reverseGeocode(loc.coords.latitude, loc.coords.longitude);
        } catch {
          // GPS unavailable — set Seoul fallback but show picker so user can correct it.
          const fallback: Location.LocationObject = {
            coords: {
              latitude: 37.5665,
              longitude: 126.978,
              altitude: 38,
              accuracy: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
            },
            timestamp: Date.now(),
          };
          setLocation(fallback);
          setLocationName("서울");
          setGpsUnavailable(true);
        }
      }
    } catch {
      Alert.alert("오류", "위치 정보를 가져올 수 없어요.");
    }
    setLoading(false);
  };

  const handleLocationPicked = (lat: number, lng: number, name: string) => {
    const picked: Location.LocationObject = {
      coords: {
        latitude: lat,
        longitude: lng,
        altitude: null,
        accuracy: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
    };
    setLocation(picked);
    setLocationName(name);
    setGpsUnavailable(false);
    setShowLocationPicker(false);
  };

  const generateRoutePoints = (
    start: { latitude: number; longitude: number },
    end: { latitude: number; longitude: number },
    numPoints: number
  ) => {
    const points = [];
    for (let i = 0; i <= numPoints; i++) {
      const fraction = i / numPoints;
      points.push({
        latitude: start.latitude + (end.latitude - start.latitude) * fraction,
        longitude: start.longitude + (end.longitude - start.longitude) * fraction,
      });
    }
    return points;
  };

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const handleSetRandomDest = () => {
    if (!location) return;
    const radiusKm = selectedRadius;
    const angle = Math.random() * 2 * Math.PI;
    const dist = (0.3 + Math.random() * 0.7) * radiusKm;
    const dLat = (dist / 111.32) * Math.cos(angle);
    const dLng = (dist / (111.32 * Math.cos(location.coords.latitude * Math.PI / 180))) * Math.sin(angle);
    setDestination({
      latitude: location.coords.latitude + dLat,
      longitude: location.coords.longitude + dLng,
    });
    setPlan(null);
  };

  const analyzeRoute = async () => {
    if (!location) return;

    if (autoDestEnabled && !destination) {
      handleSetRandomDest();
    }

    const target = destination || {
      latitude: location.coords.latitude + (selectedRadius * 0.005),
      longitude: location.coords.longitude + (selectedRadius * 0.005),
    };

    setAnalyzing(true);
    setPlan(null);

    try {
      const routePoints = generateRoutePoints(
        { latitude: location.coords.latitude, longitude: location.coords.longitude },
        target,
        10
      );

      const { points: elevations, unavailable: elevUnavailable } = await fetchElevationData(routePoints);
      setElevationPoints(elevations);
      setElevationUnavailable(elevUnavailable);

      const distance = calculateDistance(
        location.coords.latitude,
        location.coords.longitude,
        target.latitude,
        target.longitude
      );

      // When the elevation fetch failed, send an empty array (not zeros) so the
      // server prompt explicitly states "고도 데이터 없음" instead of implying
      // a confirmed flat terrain.
      const elevationData = elevUnavailable
        ? []
        : elevations.map((e, i) => ({
            point: i,
            elevation: e.elevation,
            lat: e.latitude,
            lng: e.longitude,
          }));

      const payload: any = {
        startLat: location.coords.latitude,
        startLng: location.coords.longitude,
        endLat: target.latitude,
        endLng: target.longitude,
        distance: distance.toFixed(2),
        elevationData,
        elevationUnavailable: elevUnavailable,
        mode: workoutMode,
        radiusKm: selectedRadius,
      };
      if (bodyAnalysis) {
        payload.bodyAnalysis = {
          qualitativeData: bodyAnalysis.qualitativeData,
          quantitativeData: bodyAnalysis.quantitativeData,
          rawResult: bodyAnalysis.rawResult,
        };
      }
      const response = await apiRequest("POST", "/api/ai/outdoor-plan", payload);
      const data = await response.json();
      if (data.plan) {
        setPlan(data.plan);
        setOutdoorResult({
          plan: data.plan,
          elevationPoints: elevations,
          locationName: locationName,
          workoutMode,
          elevationUnavailable: elevUnavailable,
        });
        navNavigate("MemberTabs", { screen: "OutdoorWorkoutResult" });
      }
    } catch {
      Alert.alert("오류", "경로 분석에 실패했어요. 다시 시도해 주세요.");
    }

    setAnalyzing(false);
  };

  const clearDestination = () => {
    setDestination(null);
    setPlan(null);
    setElevationPoints([]);
    setElevationUnavailable(false);
  };

  const bodyType = bodyAnalysis?.qualitativeData?.bodyType;
  const bodyTypeDesc = bodyAnalysis?.qualitativeData?.bodyTypeDescription;

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={Colors.accent} />
        <Text style={styles.loadingText}>위치 정보를 가져오는 중...</Text>
      </View>
    );
  }

  if (!location) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center", paddingHorizontal: 32 }]}>
        <Ionicons name="location-outline" size={48} color="#B8C1CC" />
        <Text style={{ fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.textSecondary, marginTop: 12, textAlign: "center" }}>
          위치 정보를 사용할 수 없어요
        </Text>
        <Pressable
          style={{ marginTop: 16, backgroundColor: Colors.accent, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 }}
          onPress={requestLocation}
        >
          <Text style={{ fontSize: 14, fontFamily: "Pretendard-SemiBold", color: "#fff" }}>다시 시도</Text>
        </Pressable>
        <Pressable
          style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12, borderWidth: 1, borderColor: Colors.accent + "50", backgroundColor: Colors.accent + "10" }}
          onPress={() => setShowLocationPicker(true)}
          testID="change-location-btn-empty"
        >
          <Ionicons name="search" size={14} color={Colors.accent} />
          <Text style={{ fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.accent }}>위치 직접 선택</Text>
        </Pressable>
        <LocationPickerModal
          visible={showLocationPicker}
          onClose={() => setShowLocationPicker(false)}
          onSelect={handleLocationPicked}
          initialCoords={null}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: isWeb ? 67 : insets.top }]}>
        <Pressable style={styles.headerBack} onPress={() => navCanGoBack() ? navGoBack() : navReplace("MemberTabs")} testID="back-btn">
          <Ionicons name="chevron-back" size={22} color={Colors.text} />
        </Pressable>
        <View style={styles.headerLogoRow}>
          <AppLogo />
          <Text style={styles.headerLogoTitle}>PT Diary</Text>
        </View>
        <View style={styles.headerRight}>
          <Pressable style={styles.headerIconBtn}>
            <Ionicons name="heart-outline" size={22} color={Colors.text} />
          </Pressable>
          <Pressable style={styles.headerIconBtn}>
            <Ionicons name="ellipsis-horizontal" size={22} color={Colors.text} />
          </Pressable>
          <View style={styles.headerDivider} />
          <Pressable style={styles.headerIconBtn} onPress={() => navCanGoBack() ? navGoBack() : navReplace("MemberTabs")}>
            <Ionicons name="close" size={22} color={Colors.text} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: isWeb ? TAB_BAR_HEIGHT + 60 : insets.bottom + TAB_BAR_HEIGHT + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Page title */}
        <Text style={styles.pageTitle}>야외운동</Text>

        {/* Location row */}
        <View style={styles.locationRow}>
          <Svg width={20} height={20} viewBox="0 0 20 20" fill="none">
            <Path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M9.77386 10.7847C8.96585 10.7847 8.21921 10.3537 7.8152 9.6539C7.41119 8.95414 7.41119 8.092 7.8152 7.39223C8.21921 6.69247 8.96585 6.2614 9.77386 6.2614C11.0229 6.2614 12.0355 7.27398 12.0355 8.52307C12.0355 9.77215 11.0229 10.7847 9.77386 10.7847ZM8.00219 1.03057C4.44386 1.82473 1.94886 5.1739 2.08886 8.81723C2.19886 11.6789 3.95386 14.2389 9.17886 19.2614C9.50886 19.5781 10.038 19.5797 10.3672 19.2622C15.7714 14.0681 17.4639 11.5081 17.4639 8.52307C17.4639 3.69807 13.0205 -0.0894322 8.00219 1.0314"
              fill={gpsUnavailable ? "#B8C1CC" : "#FF6A33"}
            />
          </Svg>
          <Text style={[styles.locationName, gpsUnavailable && { color: Colors.textSecondary }]}>
            {locationName}
          </Text>
          {gpsUnavailable && (
            <View style={styles.gpsWarningBadge}>
              <Ionicons name="warning-outline" size={11} color="#F59E0B" />
              <Text style={styles.gpsWarningText}>GPS 불가</Text>
            </View>
          )}
          <Pressable style={styles.resetChip} onPress={requestLocation}>
            <Ionicons name="refresh" size={12} color={Colors.textSecondary} />
            <Text style={styles.resetChipText}>재설정</Text>
          </Pressable>
          <Pressable
            style={[styles.changeLocationChip, gpsUnavailable && styles.changeLocationChipHighlight]}
            onPress={() => setShowLocationPicker(true)}
            testID="change-location-btn"
          >
            <Ionicons name="search" size={12} color={gpsUnavailable ? "#fff" : Colors.accent} />
            <Text style={[styles.changeLocationChipText, gpsUnavailable && { color: "#fff" }]}>위치 변경</Text>
          </Pressable>
        </View>

        {/* Location picker modal */}
        <LocationPickerModal
          visible={showLocationPicker}
          onClose={() => setShowLocationPicker(false)}
          onSelect={handleLocationPicked}
          initialCoords={location ? { latitude: location.coords.latitude, longitude: location.coords.longitude } : null}
        />

        {/* Main control card */}
        <View style={styles.controlCard}>
          {/* 운동 선택 */}
          <Text style={styles.sectionLabel}>운동 선택</Text>
          <View style={styles.segmentedControl}>
            <Pressable
              style={[styles.segmentedItem, workoutMode === "walking" && styles.segmentedItemActive]}
              onPress={() => setWorkoutMode("walking")}
              testID="mode-walking"
            >
              <Text style={[styles.segmentedText, workoutMode === "walking" && styles.segmentedTextActive]}>
                걷기/러닝
              </Text>
            </Pressable>
            <Pressable
              style={[styles.segmentedItem, workoutMode === "hiking" && styles.segmentedItemActive]}
              onPress={() => setWorkoutMode("hiking")}
              testID="mode-hiking"
            >
              <Text style={[styles.segmentedText, workoutMode === "hiking" && styles.segmentedTextActive]}>
                등산
              </Text>
            </Pressable>
          </View>

          {/* 거리 선택 */}
          <Text style={[styles.sectionLabel, { marginTop: 16 }]}>거리 선택</Text>
          <View style={styles.radiusGroup}>
            {([1, 2, 3] as RadiusOption[]).map((r) => (
              <Pressable
                key={r}
                style={[styles.radiusItem, selectedRadius === r && styles.radiusItemActive]}
                onPress={() => setSelectedRadius(r)}
                testID={`radius-${r}`}
              >
                <Text style={[styles.radiusText, selectedRadius === r && styles.radiusTextActive]}>{r}km</Text>
              </Pressable>
            ))}
          </View>

          {/* 반경 내 목적지 자동 설정 toggle */}
          <View style={styles.toggleRow}>
            <IOSToggle
              value={autoDestEnabled}
              onValueChange={(val) => {
                setAutoDestEnabled(val);
                if (val) handleSetRandomDest();
                else clearDestination();
              }}
            />
            <View style={styles.toggleTextGroup}>
              <Text style={styles.toggleTitle}>반경 내 목적지 자동 설정</Text>
              {autoDestEnabled && destination && location ? (
                <Text style={[styles.toggleSubtitle, { color: Colors.accent }]}>
                  AI 추천 목적지 설정 완료({calculateDistance(
                    location.coords.latitude, location.coords.longitude,
                    destination.latitude, destination.longitude
                  ).toFixed(1)}km)
                </Text>
              ) : (
                <Text style={styles.toggleSubtitle}>AI가 반경 내 목적지를 설정해줘요.</Text>
              )}
            </View>
          </View>

          {/* CTA button */}
          <Pressable
            style={[styles.ctaBtn, { marginTop: 24 }, analyzing && { opacity: 0.7 }]}
            onPress={analyzeRoute}
            disabled={analyzing}
            testID="analyze-btn"
          >
            {analyzing ? (
              <>
                <ActivityIndicator size="small" color="#fff" />
                <Text style={styles.ctaBtnText}>코스 설계 중...</Text>
              </>
            ) : (
              <Text style={styles.ctaBtnText}>
                {autoDestEnabled ? "추천 코스 설계 시작" : `${selectedRadius}km 코스 설계 시작`}
              </Text>
            )}
          </Pressable>

          {/* Elevation unavailable warning */}
          {elevationUnavailable && (
            <View style={styles.elevationWarnRow} testID="elevation-warning">
              <Ionicons name="alert-circle-outline" size={14} color="#B58900" />
              <Text style={styles.elevationWarnText}>
                고도 데이터 없음 — 평지 기준으로 설계됩니다
              </Text>
            </View>
          )}

          {/* Divider */}
          <View style={styles.cardDivider} />

          {/* AI tip inline */}
          <View style={styles.aiTipRow}>
            <Svg width={14} height={14} viewBox="0 0 14 14" fill="none" style={styles.aiTipIconSvg}>
              <Path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M10.3 6.96667L8.96667 7.4C8.23333 7.63333 7.7 8.2 7.46667 8.9L6.96667 10.3C6.83333 10.6 6.46667 10.6 6.43333 10.3L6 8.96667C5.76667 8.23333 5.2 7.7 4.5 7.46667L3.03333 6.96667C2.73333 6.83333 2.73333 6.46667 3.03333 6.43333L4.36667 6C5.1 5.76667 5.63333 5.2 5.86667 4.5L6.36667 3.03333C6.5 2.73333 6.86667 2.73333 6.9 3.03333L7.33333 4.36667C7.56667 5.1 8.13333 5.63333 8.83333 5.86667L10.1667 6.3C10.6 6.5 10.6 6.83333 10.3 6.96667ZM6.66667 0C2.96667 0 0 2.96667 0 6.66667C0 10.3667 2.96667 13.3333 6.66667 13.3333C10.3667 13.3333 13.3333 10.3667 13.3333 6.66667C13.3333 2.96667 10.3667 0 6.66667 0Z"
                fill="#FB8800"
              />
            </Svg>
            {bodyAnalysis && bodyType ? (
              <Text style={styles.aiTipText}>
                {`AI 체형 분석 결과 ${bodyTypeDesc ? bodyTypeDesc.split(" ")[0] : ""}(${bodyType}) 체형에 가까워요. 코스 설계에 반영할게요.`}
              </Text>
            ) : (
              <View style={{ flex: 1, gap: 10 }}>
                <Text style={styles.aiTipText}>AI 체형 분석 시 내 체형에 맞춰 코스를 설계해요.</Text>
                <Pressable
                  style={styles.aiTipLink}
                  onPress={() => navNavigate("AiAnalysis")}
                >
                  <Text style={styles.aiTipLinkText}>내 체형 분석하기</Text>
                  <View style={{ justifyContent: "center", height: 16 }}>
                    <Ionicons name="chevron-forward" size={12} color={Colors.accent} />
                  </View>
                </Pressable>
              </View>
            )}
          </View>
        </View>

      </ScrollView>
    </View>
  );
}

const iosShadow =
  Platform.OS === "web"
    ? { boxShadow: "rgba(0,0,0,0.05) 0px 0px 1px" }
    : { shadowColor: "#000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.05, shadowRadius: 1, elevation: 1 };

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F4F5F7",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary,
  },

  /* Header */
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingBottom: 12,
    ...(Platform.OS === "web"
      ? { boxShadow: "rgba(0,0,0,0.05) 0px 0px 1px" }
      : { shadowColor: "#000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.05, shadowRadius: 1, elevation: 1 }),
  },
  headerBack: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  headerLogoRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerLogoTitle: {
    fontSize: 16,
    fontFamily: "Pretendard-Medium",
    color: Colors.text,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  headerDivider: {
    width: 1,
    height: 18,
    backgroundColor: "#E8E8E8",
    marginHorizontal: 2,
  },

  /* Scroll */
  scrollView: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 24,
    gap: 12,
  },

  /* Page title */
  pageTitle: {
    fontSize: 18,
    fontFamily: "Pretendard-Medium",
    color: Colors.text,
    marginBottom: 4,
  },

  /* Location row */
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  locationName: {
    fontSize: 14,
    fontFamily: "Pretendard-Medium",
    color: Colors.text,
  },
  resetChip: {
    marginLeft: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#E0E3E8",
    backgroundColor: "#fff",
  },
  resetChipText: {
    fontSize: 12,
    fontFamily: "Pretendard-Medium",
    color: Colors.textSecondary,
  },
  gpsWarningBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "#FEF3C7",
  },
  gpsWarningText: {
    fontSize: 11,
    fontFamily: "Pretendard-Medium",
    color: "#F59E0B",
  },
  changeLocationChip: {
    marginLeft: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.accent + "50",
    backgroundColor: Colors.accent + "10",
  },
  changeLocationChipHighlight: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  changeLocationChipText: {
    fontSize: 12,
    fontFamily: "Pretendard-Medium",
    color: Colors.accent,
  },

  /* Control card */
  controlCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 24,
    ...(Platform.OS === "web"
      ? { boxShadow: "rgba(0,0,0,0.05) 0px 0px 1px" }
      : { shadowColor: "#000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.05, shadowRadius: 1, elevation: 1 }),
  },
  sectionLabel: {
    fontSize: 13,
    fontFamily: "Pretendard-Medium",
    color: Colors.textSecondary,
    marginBottom: 8,
  },

  /* Segmented control */
  segmentedControl: {
    flexDirection: "row",
    backgroundColor: "#F0F2F5",
    borderRadius: 10,
    padding: 3,
    gap: 3,
    height: 44,
  },
  segmentedItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  segmentedItemActive: {
    backgroundColor: "#fff",
    ...(Platform.OS === "web"
      ? { boxShadow: "rgba(0,0,0,0.06) 0px 1px 3px" }
      : { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3, elevation: 1 }),
  },
  segmentedText: {
    fontSize: 14,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.textSecondary,
  },
  segmentedTextActive: {
    color: Colors.text,
  },

  /* Radius group */
  radiusGroup: {
    flexDirection: "row",
    backgroundColor: "#F0F2F5",
    borderRadius: 10,
    padding: 3,
    gap: 3,
    height: 44,
  },
  radiusItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  radiusItemActive: {
    backgroundColor: "#fff",
    ...(Platform.OS === "web"
      ? { boxShadow: "rgba(0,0,0,0.06) 0px 1px 3px" }
      : { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3, elevation: 1 }),
  },
  radiusText: {
    fontSize: 14,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.textSecondary,
  },
  radiusTextActive: {
    color: Colors.text,
  },

  /* Toggle row */
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 16,
    justifyContent: "center",
  },
  cardDivider: {
    height: 1,
    backgroundColor: "#F0F2F5",
    marginTop: 24,
    marginHorizontal: 8,
  },
  elevationWarnRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    marginTop: 10,
  },
  elevationWarnText: {
    fontSize: 12,
    fontFamily: "Pretendard-Regular",
    color: "#B58900",
  },
  aiTipRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingTop: 24,
  },
  toggleTextGroup: {
    gap: 4,
  },
  toggleTitle: {
    fontSize: 14,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
  },
  toggleSubtitle: {
    fontSize: 12,
    fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary,
  },

  /* CTA button */
  ctaBtn: {
    backgroundColor: Colors.accent,
    borderRadius: 14,
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  ctaBtnText: {
    fontSize: 16,
    fontFamily: "Pretendard-Medium",
    color: "#fff",
  },

  /* AI tip icon */
  aiTipIconSvg: {
    flexShrink: 0,
    alignSelf: "flex-start",
    marginTop: 3,
  },
  aiTipText: {
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  aiTipLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    alignSelf: "flex-start",
  },
  aiTipLinkText: {
    fontSize: 13,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.accent,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: "center",
  },

  /* Countdown */
  countdownCard: {
    backgroundColor: Colors.primary,
    borderRadius: 16,
    paddingVertical: 32,
    alignItems: "center",
    gap: 12,
  },
  countdownLabel: {
    fontSize: 16,
    fontFamily: "Pretendard-Medium",
    color: "rgba(255,255,255,0.7)",
  },
  countdownCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: Colors.accent,
  },
  countdownNumber: {
    fontSize: 48,
    fontFamily: "Pretendard-Medium",
    color: "#fff",
  },
  countdownReady: {
    fontSize: 16,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.accent,
  },
  countdownSkipBtn: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.15)",
  },
  countdownSkipText: {
    fontSize: 13,
    fontFamily: "Pretendard-Medium",
    color: "rgba(255,255,255,0.8)",
  },

  /* Active workout bar */
  activeBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#22C55E",
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  activeBarLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  activeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#fff",
  },
  activeBarLabel: {
    fontSize: 13,
    fontFamily: "Pretendard-SemiBold",
    color: "#fff",
  },
  activeTimer: {
    flex: 1,
    fontSize: 24,
    fontFamily: "Pretendard-Medium",
    color: "#fff",
    textAlign: "center",
  },
  stopBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#DC2626",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  stopBtnText: {
    fontSize: 13,
    fontFamily: "Pretendard-Medium",
    color: "#fff",
  },

  /* Result cards */
  resultCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    gap: 12,
    ...(Platform.OS === "web"
      ? { boxShadow: "rgba(0,0,0,0.05) 0px 0px 1px" }
      : { shadowColor: "#000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.05, shadowRadius: 1, elevation: 1 }),
  },
  resultCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  resultIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.accent + "15",
    alignItems: "center",
    justifyContent: "center",
  },
  resultCardTitle: {
    fontSize: 15,
    fontFamily: "Pretendard-Medium",
    color: Colors.text,
  },
  resultSummary: {
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary,
    lineHeight: 20,
  },

  /* Plan stats */
  planStats: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  planStat: {
    flex: 1,
    minWidth: "40%",
    alignItems: "center",
    backgroundColor: "#F4F5F7",
    borderRadius: 10,
    paddingVertical: 12,
    gap: 4,
  },
  planStatLabel: {
    fontSize: 11,
    fontFamily: "Pretendard-Medium",
    color: Colors.textSecondary,
  },
  planStatValue: {
    fontSize: 14,
    fontFamily: "Pretendard-Medium",
    color: Colors.text,
  },

  /* Elevation chart */
  elevationChart: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: 80,
    gap: 2,
  },
  elevBarWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    height: "100%",
  },
  elevBar: {
    width: "80%",
    borderRadius: 3,
    minHeight: 4,
  },

  /* Waypoints */
  waypointRow: {
    flexDirection: "row",
    minHeight: 52,
  },
  waypointTimeline: {
    width: 24,
    alignItems: "center",
  },
  waypointDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    zIndex: 1,
  },
  waypointLine: {
    width: 2,
    flex: 1,
    backgroundColor: Colors.accent + "30",
    marginTop: -2,
  },
  waypointContent: {
    flex: 1,
    paddingLeft: 10,
    paddingBottom: 12,
    gap: 4,
  },
  waypointLabel: {
    fontSize: 14,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
  },
  waypointDirRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.accent + "10",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: "flex-start",
  },
  waypointDirText: {
    fontSize: 12,
    fontFamily: "Pretendard-Medium",
    color: Colors.accent,
  },

  /* Tips */
  tipRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  tipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.success,
    marginTop: 7,
    flexShrink: 0,
  },
  tipText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary,
    lineHeight: 20,
  },

  /* Body exercises */
  exItem: {
    flexDirection: "row",
    gap: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2F5",
  },
  exNum: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.accent,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  exNumText: {
    fontSize: 12,
    fontFamily: "Pretendard-Medium",
    color: "#fff",
  },
  exName: {
    fontSize: 14,
    fontFamily: "Pretendard-Medium",
    color: Colors.text,
  },
  exMeta: {
    fontSize: 12,
    fontFamily: "Pretendard-Medium",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  exDesc: {
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary,
    lineHeight: 19,
    marginTop: 4,
  },
  exBenefitRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 4,
    marginTop: 4,
  },
  exBenefit: {
    flex: 1,
    fontSize: 12,
    fontFamily: "Pretendard-Medium",
    color: Colors.success,
    lineHeight: 18,
  },

  /* Personal note */
  personalNoteText: {
    fontSize: 14,
    fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary,
    lineHeight: 22,
  },

  /* Action row */
  actionRow: {
    flexDirection: "row",
    gap: 10,
  },
  saveBtnSmall: {
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    width: 70,
    backgroundColor: Colors.accent + "12",
    borderRadius: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Colors.accent + "30",
  },
  saveBtnSmallText: {
    fontSize: 12,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.accent,
  },
});
