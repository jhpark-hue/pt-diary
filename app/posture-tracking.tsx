import { Ionicons, MaterialCommunityIcons } from "@/lib/icons";
import React, { useState } from "react";
import {
  StyleSheet, Text, View, ScrollView, Pressable, Platform, Image, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navGoBack, navNavigate, navReplace, navCanGoBack } from "@/src/navigation/navigationRef";
import { useQuery, useMutation } from "@tanstack/react-query";
import Colors, { iosShadow, iosShadowLight } from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import { getQueryFn, apiRequest, getApiUrl, getAuthToken } from "@/lib/query-client";
import type { PostureRecord, ExerciseSummary } from "@/types/workout";

function getScoreColor(score: number): string {
  if (score >= 80) return Colors.success;
  if (score >= 60) return Colors.info;
  if (score >= 40) return Colors.warning;
  return Colors.danger;
}

function getScoreGrade(score: number): string {
  if (score >= 90) return "S";
  if (score >= 80) return "A";
  if (score >= 70) return "B";
  if (score >= 60) return "C";
  if (score >= 50) return "D";
  return "F";
}

export default function PostureTrackingScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [selectedExercise, setSelectedExercise] = useState<string | null>(null);

  const { data: trackingData, isLoading } = useQuery<{ records: PostureRecord[]; exercises: ExerciseSummary[] }>({
    queryKey: ["/api/posture-tracking", selectedExercise ? `?exerciseName=${encodeURIComponent(selectedExercise)}` : ""],
    queryFn: async () => {
      const url = selectedExercise
        ? new URL(`/api/posture-tracking?exerciseName=${encodeURIComponent(selectedExercise)}`, getApiUrl())
        : new URL("/api/posture-tracking", getApiUrl());
      const res = await fetch(url.toString(), { headers: { Authorization: `Bearer ${getAuthToken()}` } });
      if (!res.ok) throw new Error("failed");
      return res.json();
    },
    enabled: !!user,
  });

  const records = trackingData?.records || [];
  const exercises = trackingData?.exercises || [];

  const handleAIReanalysis = async (feedbackId: string, exerciseName?: string) => {
    try {
      const url = new URL("/api/posture-tracking/ai-reanalysis", getApiUrl());
      const res = await fetch(url.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAuthToken()}` },
        body: JSON.stringify({ feedbackId }),
      });
      if (!res.ok) throw new Error("failed");
      const data = await res.json();
      if (data.frameBase64) {
        navNavigate("AiAnalysis", {
          mode: "posture-reanalysis",
          frameBase64: data.frameBase64,
          feedbackId,
          exerciseName: exerciseName || "",
        });
      }
    } catch {
      Alert.alert("오류", "AI 재분석 요청에 실패했어요.");
    }
  };

  const filteredRecords = selectedExercise
    ? records
    : records;

  const scoreHistory = selectedExercise
    ? records.slice().reverse().map((r, i) => ({ score: r.posture_score, date: r.recorded_at, index: i }))
    : [];

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 }]}>
      <View style={styles.header}>
        <Pressable onPress={() => navGoBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>자세 추적 관리</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: Platform.OS === "web" ? 34 + 20 : insets.bottom + 20 }]}>
        {exercises.length === 0 && !isLoading && (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons name="human-handsup" size={48} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>자세 기록이 없어요</Text>
            <Text style={styles.emptyDesc}>트레이너가 PT 수업 중 촬영한 자세 기록이{"\n"}여기에 표시돼요</Text>
          </View>
        )}

        {exercises.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>운동별 자세 점수</Text>
            <View style={styles.exerciseCards}>
              <Pressable
                style={[styles.exerciseCard, !selectedExercise && styles.exerciseCardActive]}
                onPress={() => setSelectedExercise(null)}
              >
                <Text style={[styles.exerciseCardName, !selectedExercise && styles.exerciseCardNameActive]}>전체</Text>
                <Text style={[styles.exerciseCardCount, !selectedExercise && styles.exerciseCardCountActive]}>{exercises.reduce((a, e) => a + e.count, 0)}회</Text>
              </Pressable>
              {exercises.map((ex) => {
                const isSelected = selectedExercise === ex.exercise_name;
                const color = getScoreColor(ex.avg_score);
                return (
                  <Pressable
                    key={ex.exercise_name}
                    style={[styles.exerciseCard, isSelected && { ...styles.exerciseCardActive, borderLeftColor: color }]}
                    onPress={() => setSelectedExercise(isSelected ? null : ex.exercise_name)}
                  >
                    <View style={styles.exerciseCardTop}>
                      <Text style={[styles.exerciseCardName, isSelected && styles.exerciseCardNameActive]} numberOfLines={1}>{ex.exercise_name}</Text>
                      <View style={[styles.gradeBadge, { backgroundColor: color + "18" }]}>
                        <Text style={[styles.gradeText, { color }]}>{getScoreGrade(ex.avg_score)}</Text>
                      </View>
                    </View>
                    <View style={styles.exerciseCardStats}>
                      <Text style={[styles.exerciseCardScore, { color }]}>{ex.avg_score}점</Text>
                      <Text style={styles.exerciseCardCount}>{ex.count}회</Text>
                    </View>
                    {ex.count >= 2 && (
                      <View style={styles.trendRow}>
                        <Ionicons
                          name={ex.best_score > ex.first_score ? "trending-up" : ex.best_score < ex.first_score ? "trending-down" : "remove-outline"}
                          size={14}
                          color={ex.best_score > ex.first_score ? Colors.success : ex.best_score < ex.first_score ? Colors.danger : Colors.textMuted}
                        />
                        <Text style={[styles.trendText, { color: ex.best_score > ex.first_score ? Colors.success : Colors.textMuted }]}>
                          {ex.best_score > ex.first_score ? `+${ex.best_score - ex.first_score}점 향상` : "유지중"}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {selectedExercise && scoreHistory.length >= 2 && (
          <View style={styles.chartCard}>
            <Text style={styles.chartTitle}>{selectedExercise} 점수 추이</Text>
            <View style={styles.chartArea}>
              <View style={styles.chartYAxis}>
                <Text style={styles.chartYLabel}>100</Text>
                <Text style={styles.chartYLabel}>50</Text>
                <Text style={styles.chartYLabel}>0</Text>
              </View>
              <View style={styles.chartBars}>
                {scoreHistory.map((item, i) => {
                  const barH = (item.score / 100) * 100;
                  const color = getScoreColor(item.score);
                  return (
                    <View key={i} style={styles.chartBarCol}>
                      <View style={[styles.chartBar, { height: `${barH}%` as any, backgroundColor: color }]} />
                      <Text style={styles.chartBarLabel}>{item.score}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </View>
        )}

        {filteredRecords.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { marginTop: 20 }]}>
              {selectedExercise ? `${selectedExercise} 기록` : "전체 기록"}
            </Text>
            {filteredRecords.map((record) => (
              <View key={record.id} style={styles.recordCard}>
                <View style={styles.recordHeader}>
                  <View style={styles.recordHeaderLeft}>
                    <View style={[styles.recordScoreBadge, { backgroundColor: getScoreColor(record.posture_score) }]}>
                      <Text style={styles.recordScoreText}>{record.posture_score}</Text>
                    </View>
                    <View>
                      <Text style={styles.recordExercise}>{record.exercise_name}</Text>
                      <Text style={styles.recordDate}>
                        {new Date(record.recorded_at).toLocaleDateString("ko-KR")}
                        {record.trainer_name ? ` · ${record.trainer_name} 트레이너` : ""}
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.recordGrade, { backgroundColor: getScoreColor(record.posture_score) + "18" }]}>
                    <Text style={[styles.recordGradeText, { color: getScoreColor(record.posture_score) }]}>{getScoreGrade(record.posture_score)}</Text>
                  </View>
                </View>
                {record.notes && (
                  <View style={styles.recordNotes}>
                    <Ionicons name="chatbubble-outline" size={14} color={Colors.textSecondary} />
                    <Text style={styles.recordNotesText} numberOfLines={3}>{record.notes}</Text>
                  </View>
                )}
                {record.feedback_id && (
                  <Pressable style={styles.aiReanalysisBtn} onPress={() => handleAIReanalysis(record.feedback_id!, record.exercise_name)}>
                    <MaterialCommunityIcons name="brain" size={16} color="#D4AF37" />
                    <Text style={styles.aiReanalysisBtnText}>AI 트레이너 추가 분석</Text>
                    <Ionicons name="chevron-forward" size={14} color="#D4AF37" />
                  </Pressable>
                )}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20, backgroundColor: Colors.systemGray6 },
  headerTitle: { fontSize: 17, fontFamily: "Pretendard-Medium", color: Colors.text },
  scrollContent: { padding: 20 },
  emptyCard: {
    backgroundColor: Colors.card, borderRadius: 16, padding: 40, alignItems: "center", gap: 12,
    ...iosShadow,
  },
  emptyTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text },
  emptyDesc: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textMuted, textAlign: "center", lineHeight: 20 },
  sectionTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 12 },
  exerciseCards: { gap: 10, marginBottom: 4 },
  exerciseCard: {
    backgroundColor: Colors.card, borderRadius: 14, padding: 14,
    ...iosShadow,
    borderLeftWidth: 3, borderLeftColor: "transparent",
  },
  exerciseCardActive: { borderLeftColor: Colors.accent },
  exerciseCardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  exerciseCardName: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  exerciseCardNameActive: { color: Colors.accent },
  exerciseCardStats: { flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 4 },
  exerciseCardScore: { fontSize: 20, fontFamily: "Pretendard-Medium" },
  exerciseCardCount: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary },
  exerciseCardCountActive: { color: Colors.accent },
  gradeBadge: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  gradeText: { fontSize: 14, fontFamily: "Pretendard-Medium" },
  trendRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  trendText: { fontSize: 12, fontFamily: "Pretendard-Medium" },
  chartCard: {
    backgroundColor: Colors.card, borderRadius: 16, padding: 16, marginTop: 16,
    ...iosShadow,
  },
  chartTitle: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text, marginBottom: 12 },
  chartArea: { flexDirection: "row", height: 120 },
  chartYAxis: { justifyContent: "space-between", marginRight: 8, width: 28 },
  chartYLabel: { fontSize: 10, fontFamily: "Pretendard-Regular", color: Colors.textMuted, textAlign: "right" },
  chartBars: { flex: 1, flexDirection: "row", alignItems: "flex-end", gap: 4, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  chartBarCol: { flex: 1, alignItems: "center", maxWidth: 32 },
  chartBar: { width: "80%", borderRadius: 4, minHeight: 4 },
  chartBarLabel: { fontSize: 9, fontFamily: "Pretendard-Medium", color: Colors.textMuted, marginTop: 2 },
  recordCard: {
    backgroundColor: Colors.card, borderRadius: 14, padding: 14, marginBottom: 10,
    ...iosShadow,
  },
  recordHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  recordHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  recordScoreBadge: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  recordScoreText: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.white },
  recordExercise: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  recordDate: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 1 },
  recordGrade: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  recordGradeText: { fontSize: 14, fontFamily: "Pretendard-Medium" },
  recordNotes: { flexDirection: "row", gap: 8, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: Colors.divider },
  recordNotesText: { flex: 1, fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20 },
  aiReanalysisBtn: {
    flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10, paddingTop: 10,
    borderTopWidth: 1, borderTopColor: Colors.divider,
  },
  aiReanalysisBtnText: { flex: 1, fontSize: 13, fontFamily: "Pretendard-SemiBold", color: "#D4AF37" },
});
