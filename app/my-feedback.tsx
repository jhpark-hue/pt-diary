import { Ionicons, MaterialCommunityIcons } from "@/lib/icons";
import React from "react";
import {
  StyleSheet, Text, View, ScrollView, Pressable,
  Platform, ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navGoBack, navNavigate, navReplace, navCanGoBack } from "@/src/navigation/navigationRef";
import { useQuery } from "@tanstack/react-query";
import Colors, { iosShadow, iosShadowLight } from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import { getQueryFn, getApiUrl, getAuthToken } from "@/lib/query-client";
import type { FeedbackItem } from "@/types/auth";

function getScoreColor(score: number): string {
  if (score >= 80) return Colors.success;
  if (score >= 60) return Colors.info;
  if (score >= 40) return Colors.warning;
  return Colors.danger;
}

export default function MyFeedbackScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const { data: feedbacks = [], isLoading } = useQuery<FeedbackItem[]>({
    queryKey: ["/api/video-feedback/my-requests"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!user,
  });

  const handleAIReanalysis = async (feedbackId: string, exerciseName?: string, trainerFeedback?: string) => {
    try {
      const url = new URL("/api/posture-tracking/ai-reanalysis", getApiUrl());
      const res = await fetch(url.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAuthToken()}` },
        body: JSON.stringify({ feedbackId }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.frameBase64) {
        navNavigate("AiAnalysis", {
          mode: "posture-reanalysis",
          frameBase64: data.frameBase64,
          feedbackId,
          exerciseName: exerciseName || "",
          trainerFeedback: trainerFeedback || "",
        });
      }
    } catch {}
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{
        paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 + 12,
        paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 20,
      }}
    >
      <View style={styles.header}>
        <Pressable onPress={() => navGoBack()} style={styles.headerBack}>
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>자세 피드백 내역</Text>
        <Pressable style={styles.trackingBtn} onPress={() => navNavigate("PostureTracking")}>
          <Ionicons name="analytics-outline" size={16} color={Colors.info} />
          <Text style={styles.trackingBtnText}>추적</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.accent} />
        </View>
      ) : feedbacks.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="videocam-outline" size={32} color={Colors.textMuted} />
          <Text style={styles.emptyText}>아직 피드백 요청 내역이 없어요</Text>
          <Text style={styles.emptySubtext}>
            운동 중 영상을 촬영하면{"\n"}트레이너 또는 AI에게 자세 피드백을 받을 수 있어요
          </Text>
        </View>
      ) : (
        feedbacks.map((fb) => (
          <View key={fb.id} style={styles.feedbackCard}>
            <View style={styles.cardHeader}>
              <View style={styles.typeRow}>
                {fb.initiated_by === "trainer" ? (
                  <Ionicons name="camera" size={16} color="#D97706" />
                ) : (
                  <Ionicons
                    name={fb.feedback_type === "ai" ? "sparkles" : "person"}
                    size={16}
                    color={fb.feedback_type === "ai" ? "#D4AF37" : Colors.primaryLight}
                  />
                )}
                <Text style={styles.typeText}>
                  {fb.initiated_by === "trainer"
                    ? `${fb.trainer_name || "트레이너"} 촬영`
                    : fb.feedback_type === "ai" ? "AI 아테나" : fb.trainer_name || "트레이너"}
                </Text>
              </View>
              <View style={styles.cardHeaderRight}>
                {fb.posture_score && (
                  <View style={[styles.scoreBadge, { backgroundColor: getScoreColor(fb.posture_score) }]}>
                    <Text style={styles.scoreBadgeText}>{fb.posture_score}점</Text>
                  </View>
                )}
                <View style={[styles.statusPill, fb.status === "pending" ? styles.pendingPill : styles.reviewedPill]}>
                  <Text style={[styles.statusPillText, fb.status === "pending" ? styles.pendingText : styles.reviewedText]}>
                    {fb.status === "pending" ? "대기중" : "완료"}
                  </Text>
                </View>
              </View>
            </View>

            <Text style={styles.exerciseName}>{fb.exercise_name}</Text>
            <Text style={styles.dateText}>
              {new Date(fb.created_at).toLocaleDateString("ko-KR", { year: "numeric", month: "short", day: "numeric" })}
            </Text>

            {fb.status === "reviewed" && fb.trainer_feedback && (
              <View style={styles.feedbackBox}>
                <Ionicons name="chatbubble-ellipses" size={14} color={Colors.success} />
                <Text style={styles.feedbackText}>{fb.trainer_feedback}</Text>
              </View>
            )}

            {fb.status === "pending" && fb.feedback_type === "trainer" && (
              <View style={styles.pendingBox}>
                <Ionicons name="time-outline" size={14} color={Colors.textMuted} />
                <Text style={styles.pendingText2}>트레이너 피드백을 기다리고 있어요</Text>
              </View>
            )}

            {fb.status === "reviewed" && fb.feedback_type === "trainer" && (
              <Pressable style={styles.aiReanalysisBtn} onPress={() => handleAIReanalysis(fb.id, fb.exercise_name ?? undefined, fb.trainer_feedback ?? undefined)}>
                <MaterialCommunityIcons name="brain" size={16} color="#D4AF37" />
                <Text style={styles.aiReanalysisBtnText}>AI 트레이너 추가 분석</Text>
                <Ionicons name="chevron-forward" size={14} color="#D4AF37" />
              </Pressable>
            )}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row", alignItems: "center", paddingHorizontal: 20, marginBottom: 16, gap: 12,
  },
  headerBack: { padding: 4 },
  headerTitle: { fontSize: 20, fontFamily: "Pretendard-Medium", color: Colors.text, flex: 1 },
  trackingBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: Colors.info + "14",
  },
  trackingBtnText: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.info },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 60 },
  emptyCard: {
    margin: 20, padding: 40, borderRadius: 16, alignItems: "center", gap: 8,
    backgroundColor: Colors.card,
    ...iosShadow,
  },
  emptyText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.textMuted },
  emptySubtext: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, textAlign: "center", lineHeight: 18 },
  feedbackCard: {
    marginHorizontal: 16, marginBottom: 12, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card,
    ...iosShadow,
  },
  cardHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8,
  },
  cardHeaderRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  typeRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  typeText: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  scoreBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  scoreBadgeText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.white },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  pendingPill: { backgroundColor: Colors.accent + "18" },
  reviewedPill: { backgroundColor: Colors.success + "18" },
  statusPillText: { fontSize: 11, fontFamily: "Pretendard-SemiBold" },
  pendingText: { color: Colors.accent },
  reviewedText: { color: Colors.success },
  exerciseName: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  dateText: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 2, marginBottom: 8 },
  feedbackBox: {
    flexDirection: "row", alignItems: "flex-start", gap: 8,
    padding: 12, borderRadius: 12, backgroundColor: Colors.success + "10",
    ...(Platform.OS === "web" ? { boxShadow: "0px 1px 4px rgba(52,199,89,0.1)" } : { shadowColor: Colors.success, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 1 }),
  },
  feedbackText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1, lineHeight: 20 },
  pendingBox: {
    flexDirection: "row", alignItems: "center", gap: 6,
    padding: 10, borderRadius: 10, backgroundColor: Colors.inputBg,
  },
  pendingText2: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  aiReanalysisBtn: {
    flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10, paddingTop: 10,
    borderTopWidth: 1, borderTopColor: Colors.divider,
  },
  aiReanalysisBtnText: { flex: 1, fontSize: 13, fontFamily: "Pretendard-SemiBold", color: "#D4AF37" },
});
