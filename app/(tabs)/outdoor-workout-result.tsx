import { Ionicons } from "@/lib/icons";
import React, { useState, useEffect, useRef } from "react";
import {
  StyleSheet, Text, View, ScrollView, Pressable, Platform,
  ActivityIndicator, Alert, Animated, Dimensions, Image,
} from "react-native";
import LinearGradient from "@/components/LinearGradient";
import { AppLogo } from "@/components/AppLogo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navGoBack, navNavigate, navReplace, navCanGoBack } from "@/src/navigation/navigationRef";
import Colors from "@/constants/colors";
import { getOutdoorResult, clearOutdoorResult } from "@/lib/outdoor-plan-store";
import { apiRequest } from "@/lib/query-client";
import { savePersonalExercise } from "@/lib/storage";
import { generateId, getTodayString, getDayOfWeek } from "@/lib/helpers";
import type { PersonalExercise } from "@/lib/types";
import type { RouteSegment, BodyTypeExercise } from "@/types/workout";
import { t } from "@/lib/i18n";

const isWeb = Platform.OS === ("web" as string);
const TAB_BAR_HEIGHT = isWeb ? 84 : 60;
const ICONS = {
  soundOn:  require("../../assets/icons/sound_on.png") as number,
  soundOff: require("../../assets/icons/sound_off.png") as number,
  pause:    require("../../assets/icons/pause.png") as number,
  stop:     require("../../assets/icons/stop.png") as number,
  play:     require("../../assets/icons/play.png") as number,
};

const SEGMENT_COLORS = ["#22C55E", "#FFA500", "#3B82F6"];
const SEGMENT_GRADIENTS: [string, string][] = [
  ["#15C47E", "#76E4B8"],
  ["#FE9800", "#FFBD51"],
  ["#3182F6", "#64A8FF"],
];

function DifficultyChip({ label }: { label: string }) {
  const isEasy = label.includes("쉬움") || label.includes("완만");
  const isMid = label.includes("보통") || label.includes("중간");
  const bg = isEasy ? "#D0F1E4" : isMid ? "#FFF3E0" : "#FFE5E5";
  const color = isEasy ? "#16BB76" : isMid ? "#FF9500" : "#FF3B30";
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      <Text style={[styles.chipText, { color }]}>{label}</Text>
    </View>
  );
}

function StatValue({ value, fallbackUnit }: { value: string; fallbackUnit?: string }) {
  if (!value || value === "-") return <Text style={styles.statValue}>-</Text>;
  const match = value.match(/^(약\s*)?([+\-]?[\d.]+)\s*(.+)?$/);
  const prefix = match?.[1] || "";
  const num = match?.[2] || value;
  const rawUnit = (match?.[3] || "").trim();
  const unit = rawUnit || fallbackUnit || "";
  if (!match) return <Text style={styles.statValue}>{value}</Text>;
  return (
    <Text style={styles.statValue}>
      {prefix ? <Text style={styles.statUnit}>{prefix}</Text> : null}
      {num}
      {unit ? <Text style={styles.statUnit}>{unit}</Text> : null}
    </Text>
  );
}

function formatElapsed(secs: number) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function OutdoorWorkoutResultScreen() {
  const insets = useSafeAreaInsets();
  const data = getOutdoorResult();
  const plan = data?.plan ?? null;
  const elevationPoints = Array.isArray(data?.elevationPoints) ? data!.elevationPoints : [];
  const workoutMode = data?.workoutMode ?? "walking";
  const elevationUnavailable = data?.elevationUnavailable ?? false;

  // AI output can be partial: guard every array with a safe fallback so
  // missing/null fields never crash the screen.
  const planSegments: RouteSegment[] = Array.isArray(plan?.segments) ? plan!.segments : [];
  const planGeneralTips: string[] = Array.isArray(plan?.generalTips) ? plan!.generalTips : [];
  const planBodyTypeExercises: BodyTypeExercise[] = Array.isArray(plan?.bodyTypeExercises) ? plan!.bodyTypeExercises : [];

  const [workoutActive, setWorkoutActive] = useState(false);
  const [workoutStartTime, setWorkoutStartTime] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [workoutPaused, setWorkoutPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pausedElapsedRef = useRef(0);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (countdownRef.current) clearTimeout(countdownRef.current);
    };
  }, []);

  useEffect(() => {
    if (workoutActive) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.15, duration: 700, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
    }
  }, [workoutActive]);

  const handleStartWorkout = () => {
    setCountdown(3);
    let c = 3;
    const tick = () => {
      c -= 1;
      if (c <= 0) {
        setCountdown(null);
        setWorkoutActive(true);
        const now = Date.now();
        setWorkoutStartTime(now);
        timerRef.current = setInterval(() => {
          setElapsed(Math.floor((Date.now() - now) / 1000));
        }, 1000);
      } else {
        setCountdown(c);
        countdownRef.current = setTimeout(tick, 1000);
      }
    };
    countdownRef.current = setTimeout(tick, 1000);
  };

  const handleStopWorkout = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setWorkoutActive(false);
    setWorkoutPaused(false);
    Alert.alert("운동 종료", `운동 시간: ${formatElapsed(elapsed)}`, [{ text: "확인" }]);
  };

  const handlePauseResume = () => {
    if (workoutPaused) {
      const base = Date.now() - pausedElapsedRef.current * 1000;
      timerRef.current = setInterval(() => {
        setElapsed(Math.floor((Date.now() - base) / 1000));
      }, 1000);
      setWorkoutPaused(false);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      pausedElapsedRef.current = elapsed;
      setWorkoutPaused(true);
    }
  };

  const handleSave = async () => {
    if (!plan) return;
    const today = getTodayString();
    const modeLabels: Record<string, string> = { walking: "걷기", running: "러닝", hiking: "등산" };
    const modeLabel = modeLabels[workoutMode] || workoutMode;
    const timeMatch = plan.estimatedTime?.match(/(\d+)/);
    const estimatedMinutes = timeMatch ? parseInt(timeMatch[1], 10) : 30;
    const stepsEstimate = workoutMode === "walking" ? estimatedMinutes * 100 : estimatedMinutes * 80;
    const bodyTypeExercises = planBodyTypeExercises.map((ex: BodyTypeExercise) => ({
      name: ex.name,
      sets: [{ weight: 0, reps: parseInt(ex.duration?.match(/(\d+)/)?.[1] || "10", 10) }],
      restTime: "", rir: "", volume: 0, lbWeight: 0, estimated1RM: 0, maxWeight: 0,
    }));
    const record: PersonalExercise = {
      id: generateId(),
      date: today,
      dayOfWeek: getDayOfWeek(today),
      cardio: { steps: stepsEstimate, treadmill: 0, cycle: 0, stairClimber: 0 },
      exerciseTime: plan.estimatedTime || `${estimatedMinutes}분`,
      sleep: "", condition: "",
      activityLevel: `야외 ${modeLabel}`,
      bodyComp: { morningWeight: 0, eveningWeight: 0, skeletalMuscle: 0, bodyFat: 0, bodyFatPercent: 0 },
      meals: ["", "", "", ""],
      exercises: bodyTypeExercises,
      dailyReport: t("workout.report.outdoorSummary", {
        mode: t(`workout.report.outdoorMode.${workoutMode}`, { defaultValue: modeLabel }),
        distance: plan.totalDistance || "",
        time: plan.estimatedTime || "",
        calories: plan.estimatedCalories || "",
      }),
      createdAt: Date.now(),
    };
    await savePersonalExercise(record);
    setSaved(true);
    try {
      await apiRequest("POST", "/api/routine-usage", {
        routineId: `outdoor-${workoutMode}`,
        routineType: "outdoor",
        routineName: `야외 ${modeLabel}`,
        duration: plan.estimatedTime || `${estimatedMinutes}분`,
      });
    } catch {}
    Alert.alert("저장 완료", `야외 ${modeLabel} 기록이 저장되었습니다.`, [{ text: "확인" }]);
  };

  useEffect(() => {
    if (!plan) {
      navCanGoBack() ? navGoBack() : navReplace("MemberTabs");
    }
  }, []);

  if (!plan) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={Colors.accent} />
      </View>
    );
  }

  const minElev = elevationPoints.length > 0 ? Math.min(...elevationPoints.map((e) => e.elevation)) : 0;
  const maxElev = elevationPoints.length > 0 ? Math.max(...elevationPoints.map((e) => e.elevation)) : 1;
  const elevRange = maxElev - minElev || 1;

  const getBarColor = (index: number, total: number) => {
    const ratio = index / total;
    if (ratio < 0.25) return SEGMENT_COLORS[0];
    if (ratio < 0.8) return SEGMENT_COLORS[1];
    return SEGMENT_COLORS[2];
  };

  const getBarGradient = (index: number, total: number): [string, string] => {
    const ratio = index / total;
    if (ratio < 0.25) return SEGMENT_GRADIENTS[0];
    if (ratio < 0.8) return SEGMENT_GRADIENTS[1];
    return SEGMENT_GRADIENTS[2];
  };

  const getSegmentColor = (index: number) => SEGMENT_COLORS[index % SEGMENT_COLORS.length];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: isWeb ? 67 : insets.top }]}>
        <Pressable
          style={styles.headerBack}
          onPress={() => navCanGoBack() ? navGoBack() : navNavigate("MemberTabs", { screen: "OutdoorWorkout" })}
          testID="back-btn"
        >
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
          <Pressable
            style={styles.headerIconBtn}
            onPress={() => navCanGoBack() ? navGoBack() : navReplace("MemberTabs")}
          >
            <Ionicons name="close" size={22} color={Colors.text} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: isWeb ? TAB_BAR_HEIGHT + 100 : insets.bottom + TAB_BAR_HEIGHT + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Page title */}
        <Text style={styles.pageTitle}>야외운동</Text>

        {/* Card 1: 코스 요약 */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle}>코스 요약</Text>
            {plan.difficulty && <DifficultyChip label={plan.difficulty} />}
          </View>
          {plan.summary ? (
            <Text style={styles.summaryText}>{plan.summary}</Text>
          ) : null}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>거리</Text>
              <StatValue value={plan.totalDistance || "-"} fallbackUnit="km" />
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>소요시간</Text>
              <StatValue value={plan.estimatedTime || "-"} fallbackUnit="분" />
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>칼로리</Text>
              <StatValue value={plan.estimatedCalories || "-"} fallbackUnit="kcal" />
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>고도차</Text>
              <StatValue value={plan.elevationGain || "-"} fallbackUnit="m" />
            </View>
          </View>
        </View>

        {/* Elevation unavailable warning */}
        {elevationUnavailable && (
          <View style={styles.elevationWarnRow} testID="elevation-warning">
            <Ionicons name="alert-circle-outline" size={14} color="#B58900" />
            <Text style={styles.elevationWarnText}>
              고도 데이터 없음 — 평지 기준으로 설계됩니다
            </Text>
          </View>
        )}

        {/* Card 2: 코스 고도 그래프 */}
        {elevationPoints.length > 0 && maxElev > minElev && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>코스 고도 그래프</Text>
            {/* Bar chart */}
            <View style={styles.barChart}>
              {elevationPoints.slice(0, 10).map((pt, i) => {
                const heightPx = Math.round(((pt.elevation - minElev) / elevRange) * 0.65 * 150 + 0.35 * 150);
                const color = getBarColor(i, elevationPoints.length);
                const gradient = getBarGradient(i, elevationPoints.length);
                return (
                  <View key={i} style={styles.barWrap}>
                    <Text style={[styles.barLabel, { color }]}>{Math.round(pt.elevation)}m</Text>
                    <LinearGradient
                      colors={gradient}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 0, y: 1 }}
                      style={[styles.bar, { height: heightPx }]}
                    />
                  </View>
                );
              })}
            </View>

            {/* Segment legend */}
            {planSegments.length > 0 && (
              <View style={styles.segmentList}>
                {planSegments.map((seg: RouteSegment, i: number) => (
                  <React.Fragment key={i}>
                    {i > 0 && <View style={styles.segmentDivider} />}
                    <View style={[styles.segmentItem, i === 0 && { paddingTop: 0 }]}>
                      <View style={styles.segmentContent}>
                        <View style={styles.segmentTitleRow}>
                          <View style={[styles.segmentDot, { backgroundColor: getSegmentColor(i) }]} />
                          <Text style={styles.segmentName}>{seg.name || `구간 ${i + 1}`}</Text>
                          {seg.difficulty && <DifficultyChip label={seg.difficulty} />}
                        </View>
                        <Text style={styles.segmentMeta}>
                          {[seg.distance ? `${seg.distance}km` : null, seg.terrainType, seg.slopeInfo].filter(Boolean).join(" · ")}
                        </Text>
                      </View>
                    </View>
                  </React.Fragment>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Card 3: 맞춤 조언 */}
        {(plan.personalizedNote || planGeneralTips.length > 0) && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>맞춤 조언</Text>
            {plan.personalizedNote ? (
              <Text style={styles.adviceText}>{plan.personalizedNote}</Text>
            ) : (
              planGeneralTips.map((tip: string, i: number) => (
                <Text key={i} style={styles.adviceText}>{tip}</Text>
              ))
            )}
          </View>
        )}

      </ScrollView>

      {/* Fixed bottom button */}
      {!workoutActive && countdown === null && (
        <View style={[styles.bottomBar, { bottom: TAB_BAR_HEIGHT + (isWeb ? 0 : insets.bottom) }]}>
          {saved ? (
            <View style={[styles.startBtn, { backgroundColor: "#22C55E" }]}>
              <Ionicons name="checkmark-circle" size={20} color="#fff" />
              <Text style={styles.startBtnText}>기록 저장 완료</Text>
            </View>
          ) : (
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Pressable style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>기록 저장</Text>
              </Pressable>
              <Pressable style={[styles.startBtn, { flex: 1 }]} onPress={handleStartWorkout}>
                <Ionicons name="play" size={16} color="#fff" />
                <Text style={styles.startBtnText}>운동시작</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}

      {/* Countdown overlay */}
      {countdown !== null && (
        <View style={[styles.workoutOverlay, { bottom: TAB_BAR_HEIGHT + insets.bottom + 10, left: 10, right: 10 }]}>
          <View style={styles.countdownCircle}>
            <Text style={styles.countdownNumber}>{countdown}</Text>
          </View>
        </View>
      )}

      {/* Active workout overlay */}
      {workoutActive && (
        <View style={[styles.workoutOverlay, { bottom: TAB_BAR_HEIGHT + insets.bottom + 10, left: 10, right: 10 }]}>
          <Text style={styles.activeTimerLarge}>{formatElapsed(elapsed)}</Text>
          <View style={styles.workoutControlRow}>
            <Pressable style={styles.workoutControlBtn} onPress={() => setVoiceEnabled(v => !v)}>
              <Image source={voiceEnabled ? ICONS.soundOn : ICONS.soundOff} style={styles.workoutIcon} />
              <Text style={styles.workoutControlText}>음성안내 {voiceEnabled ? "ON" : "OFF"}</Text>
            </Pressable>
            <Pressable style={styles.workoutControlBtn} onPress={handlePauseResume}>
              <Image source={workoutPaused ? ICONS.play : ICONS.pause} style={styles.workoutIcon} />
              <Text style={styles.workoutControlText}>{workoutPaused ? "다시 시작" : "일시정지"}</Text>
            </Pressable>
            <Pressable style={styles.workoutControlBtn} onPress={handleStopWorkout}>
              <Image source={ICONS.stop} style={styles.workoutIcon} />
              <Text style={styles.workoutControlText}>종료</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F5F7" },

  /* Header */
  header: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#fff", paddingHorizontal: 16, paddingBottom: 12,
    ...(Platform.OS === "web"
      ? { boxShadow: "rgba(0,0,0,0.05) 0px 0px 1px" } as any
      : { shadowColor: "#000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.05, shadowRadius: 1, elevation: 1 }),
  },
  headerBack: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  headerLogoRow: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  headerLogoTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 2 },
  headerIconBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  headerDivider: { width: 1, height: 18, backgroundColor: "#E0E3E8", marginHorizontal: 4 },

  /* Scroll */
  scrollView: { flex: 1 },
  scrollContent: { padding: 16, gap: 12 },

  /* Page title */
  pageTitle: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 4 },

  /* Card */
  card: {
    backgroundColor: "#fff", borderRadius: 16, paddingVertical: 20, paddingHorizontal: 24,
    ...(Platform.OS === "web"
      ? { boxShadow: "rgba(0,0,0,0.05) 0px 0px 1px" } as any
      : { shadowColor: "#000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.05, shadowRadius: 1, elevation: 1 }),
  },
  cardTitleRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  cardTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text },

  /* Chip */
  chip: { borderRadius: 9, height: 21, paddingHorizontal: 8, alignItems: "center", justifyContent: "center" },
  chipText: { fontSize: 10, fontFamily: "Pretendard-SemiBold", lineHeight: 14 },

  /* Summary */
  summaryText: {
    fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary,
    lineHeight: 20, marginBottom: 16,
  },

  /* Stats row */
  statsRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 },
  statItem: { alignItems: "flex-start", gap: 4 },
  statDivider: { width: 1, height: 32, backgroundColor: "#F0F2F5" },
  statLabel: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textSecondary },
  statValue: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text },
  statUnit: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.text },

  elevationWarnRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    marginBottom: 12,
  },
  elevationWarnText: {
    fontSize: 12,
    fontFamily: "Pretendard-Regular",
    color: "#B58900",
  },
  /* Bar chart */
  barChart: {
    flexDirection: "row", alignItems: "flex-end",
    height: 150, gap: 6, marginTop: 32, marginBottom: 0,
  },
  barWrap: { flex: 1, alignItems: "center", justifyContent: "flex-end" },
  barLabel: { fontSize: 11, fontFamily: "Pretendard-Medium", marginBottom: 5 },
  bar: {
    width: "100%", minHeight: 10,
    borderRadius: 5,
    overflow: "hidden",
  },

  /* Segment legend */
  segmentList: { gap: 0, marginTop: 20 },
  segmentItem: { flexDirection: "row", paddingVertical: 12 },
  segmentDivider: { height: 1, backgroundColor: "#F0F2F5" },
  segmentDot: { width: 10, height: 10, borderRadius: 5, flexShrink: 0 },
  segmentContent: { flex: 1, gap: 3 },
  segmentTitleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  segmentName: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  segmentMeta: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary },

  /* Advice */
  adviceText: {
    fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary,
    lineHeight: 22, marginTop: 8,
  },

  /* Workout overlay (카운트다운 + 운동 중 공통) */
  workoutOverlay: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    height: 170,
    backgroundColor: "rgba(0,0,0,0.8)",
    borderRadius: 20,
    alignItems: "center", justifyContent: "center",
    zIndex: 100, gap: 20,
  },
  countdownCircle: {
    width: 90, height: 90, borderRadius: 45,
    borderWidth: 3, borderColor: "#fff",
    backgroundColor: "transparent",
    alignItems: "center", justifyContent: "center",
  },
  countdownNumber: { fontSize: 42, fontFamily: "Pretendard-Medium", color: "#fff" },
  activeTimerLarge: { fontSize: 52, fontFamily: "Pretendard-Medium", color: "#fff", letterSpacing: 2 },
  workoutControlRow: { flexDirection: "row", gap: 36 },
  workoutControlBtn: { alignItems: "center", gap: 6 },
  workoutIcon: { width: 36, height: 36, resizeMode: "contain" },
  workoutControlText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: "#8E8E8E" },

  /* Bottom bar */
  bottomBar: {
    position: "absolute", left: 0, right: 0,
    backgroundColor: "#F4F5F7", paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12,
  },
  startBtn: {
    backgroundColor: Colors.accent, borderRadius: 14, height: 56,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
  },
  startBtnText: { fontSize: 16, fontFamily: "Pretendard-Medium", color: "#fff" },
  saveBtn: {
    flex: 1, height: 56, borderRadius: 14, backgroundColor: "#ECEEF2",
    alignItems: "center", justifyContent: "center",
  },
  saveBtnText: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: "#4B5563" },
});
