import { Ionicons } from "@/lib/icons";
import React, { useState } from "react";
import {
  StyleSheet, Text, View, ScrollView, Pressable, TextInput,
  Platform, Alert, ActivityIndicator, Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navGoBack } from "@/src/navigation/navigationRef";
import { useQuery, useMutation } from "@tanstack/react-query";
import { localizeMemberMessage } from "@/lib/report-text";
import Colors, { iosShadow, iosShadowLight } from "@/constants/colors";
import { useTrainerAuth } from "@/lib/trainer-auth-context";
import { getQueryFn, apiRequest, queryClient } from "@/lib/query-client";
import type { FeedbackRequest } from "@/types/auth";

export default function TrainerVideoFeedbackScreen() {
  const insets = useSafeAreaInsets();
  const { trainer } = useTrainerAuth();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [feedbackText, setFeedbackText] = useState("");
  const [postureScore, setPostureScore] = useState("");

  const { data: requests = [], isLoading } = useQuery<FeedbackRequest[]>({
    queryKey: ["/api/trainer/video-feedback"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!trainer,
  });

  const { data: selectedDetail } = useQuery<FeedbackRequest & { frame_base64?: string }>({
    queryKey: ["/api/trainer/video-feedback", selectedId],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!selectedId,
  });

  const submitMutation = useMutation({
    mutationFn: async ({ id, feedback, score }: { id: string; feedback: string; score?: string }) => {
      await apiRequest("PUT", `/api/trainer/video-feedback/${id}`, {
        trainerFeedback: feedback,
        postureScore: score || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trainer/video-feedback"] });
      setSelectedId(null);
      setFeedbackText("");
      setPostureScore("");
      Alert.alert("완료", "피드백이 전송되었습니다.");
    },
    onError: () => Alert.alert("오류", "피드백 전송에 실패했어요."),
  });

  const pendingCount = requests.filter((r) => r.status === "pending").length;

  if (selectedId && selectedDetail) {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={{
          paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 + 12,
          paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 20,
        }}
      >
        <Pressable style={styles.backRow} onPress={() => { setSelectedId(null); setFeedbackText(""); }}>
          <Ionicons name="arrow-back" size={20} color={Colors.text} />
          <Text style={styles.backText}>목록으로</Text>
        </Pressable>

        <View style={styles.detailCard}>
          <View style={styles.detailHeader}>
            <View style={[styles.statusBadge, selectedDetail.status === "pending" ? styles.pendingBadge : styles.reviewedBadge]}>
              <Text style={styles.statusBadgeText}>
                {selectedDetail.status === "pending" ? "대기중" : "완료"}
              </Text>
            </View>
            <Text style={styles.detailDate}>
              {new Date(selectedDetail.created_at).toLocaleDateString("ko-KR")}
            </Text>
          </View>

          <Text style={styles.detailMember}>{selectedDetail.member_name} 회원</Text>
          <Text style={styles.detailExercise}>{selectedDetail.exercise_name}</Text>

          {selectedDetail.member_message && (
            <View style={styles.messageBox}>
              <Text style={styles.messageLabel}>회원 메시지</Text>
              <Text style={styles.messageText}>{localizeMemberMessage(selectedDetail.member_message)}</Text>
            </View>
          )}

          {selectedDetail.frame_base64 && (
            <View style={styles.frameContainer}>
              <Text style={styles.messageLabel}>촬영 프레임</Text>
              <Image
                source={{ uri: `data:image/jpeg;base64,${selectedDetail.frame_base64}` }}
                style={styles.frameImage}
                resizeMode="contain"
              />
            </View>
          )}

          {selectedDetail.status === "pending" ? (
            <View style={styles.feedbackInputArea}>
              <Text style={styles.feedbackInputLabel}>자세 점수 (1~100)</Text>
              <View style={styles.scoreQuickRow}>
                {[20, 40, 60, 80, 100].map((s) => (
                  <Pressable
                    key={s}
                    style={[styles.scoreQuickChip, postureScore === String(s) && styles.scoreQuickChipActive]}
                    onPress={() => setPostureScore(String(s))}
                  >
                    <Text style={[styles.scoreQuickText, postureScore === String(s) && styles.scoreQuickTextActive]}>{s}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                style={styles.scoreDirectInput}
                value={postureScore}
                onChangeText={(t) => { const n = t.replace(/[^0-9]/g, ""); if (parseInt(n) <= 100 || n === "") setPostureScore(n); }}
                placeholder="직접 입력"
                keyboardType="number-pad"
                placeholderTextColor={Colors.textMuted}
              />
              <Text style={[styles.feedbackInputLabel, { marginTop: 16 }]}>피드백 작성</Text>
              <TextInput
                style={styles.feedbackInput}
                value={feedbackText}
                onChangeText={setFeedbackText}
                placeholder="자세 교정 피드백을 작성해 주세요..."
                placeholderTextColor={Colors.textMuted}
                multiline
                textAlignVertical="top"
              />
              <Pressable
                style={[styles.submitBtn, (!feedbackText.trim() || submitMutation.isPending) && styles.submitBtnDisabled]}
                disabled={!feedbackText.trim() || submitMutation.isPending}
                onPress={() => submitMutation.mutateAsync({ id: selectedDetail.id, feedback: feedbackText, score: postureScore })}
              >
                {submitMutation.isPending ? (
                  <ActivityIndicator size="small" color={Colors.white} />
                ) : (
                  <Ionicons name="send" size={16} color={Colors.white} />
                )}
                <Text style={styles.submitBtnText}>
                  {submitMutation.isPending ? "전송 중..." : "피드백 전송"}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.feedbackResult}>
              <Text style={styles.feedbackResultLabel}>내 피드백</Text>
              <Text style={styles.feedbackResultText}>{selectedDetail.trainer_feedback}</Text>
              <Text style={styles.feedbackResultDate}>
                {selectedDetail.reviewed_at ? new Date(selectedDetail.reviewed_at).toLocaleDateString("ko-KR") : ""}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    );
  }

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
        <Text style={styles.headerTitle}>자세 피드백 요청</Text>
        {pendingCount > 0 && (
          <View style={styles.pendingCountBadge}>
            <Text style={styles.pendingCountText}>{pendingCount}</Text>
          </View>
        )}
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.accent} />
        </View>
      ) : requests.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="videocam-outline" size={32} color={Colors.textMuted} />
          <Text style={styles.emptyText}>아직 피드백 요청이 없어요</Text>
        </View>
      ) : (
        requests.map((req) => (
          <Pressable
            key={req.id}
            style={styles.requestCard}
            onPress={() => setSelectedId(req.id)}
          >
            <View style={styles.requestLeft}>
              <View style={[styles.requestIcon, req.status === "pending" ? styles.pendingIcon : styles.reviewedIcon]}>
                <Ionicons
                  name={req.status === "pending" ? "time" : "checkmark-circle"}
                  size={20}
                  color={req.status === "pending" ? Colors.accent : Colors.success}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.requestMember}>{req.member_name}</Text>
                <Text style={styles.requestExercise}>{req.exercise_name}</Text>
                <Text style={styles.requestDate}>
                  {new Date(req.created_at).toLocaleDateString("ko-KR")}
                </Text>
              </View>
            </View>
            <View style={[styles.statusPill, req.status === "pending" ? styles.pendingPill : styles.reviewedPill]}>
              <Text style={[styles.statusPillText, req.status === "pending" ? styles.pendingPillText : styles.reviewedPillText]}>
                {req.status === "pending" ? "대기중" : "완료"}
              </Text>
            </View>
          </Pressable>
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
  pendingCountBadge: {
    backgroundColor: Colors.accent, borderRadius: 12,
    paddingHorizontal: 10, paddingVertical: 3,
  },
  pendingCountText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.white },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 60 },
  emptyCard: {
    margin: 20, padding: 40, borderRadius: 16, alignItems: "center", gap: 8,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  emptyText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  requestCard: {
    marginHorizontal: 16, marginBottom: 10, padding: 14, borderRadius: 14,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
  },
  requestLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  requestIcon: {
    width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center",
  },
  pendingIcon: { backgroundColor: Colors.accent + "18" },
  reviewedIcon: { backgroundColor: Colors.success + "18" },
  requestMember: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  requestExercise: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary },
  requestDate: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 2 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  pendingPill: { backgroundColor: Colors.accent + "18" },
  reviewedPill: { backgroundColor: Colors.success + "18" },
  statusPillText: { fontSize: 11, fontFamily: "Pretendard-SemiBold" },
  pendingPillText: { color: Colors.accent },
  reviewedPillText: { color: Colors.success },
  backRow: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 20, marginBottom: 16,
  },
  backText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text },
  detailCard: {
    marginHorizontal: 16, padding: 20, borderRadius: 16,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  detailHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12,
  },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  pendingBadge: { backgroundColor: Colors.accent + "18" },
  reviewedBadge: { backgroundColor: Colors.success + "18" },
  statusBadgeText: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  detailDate: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  detailMember: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text },
  detailExercise: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.accent, marginTop: 4, marginBottom: 16 },
  messageBox: {
    padding: 12, borderRadius: 12, backgroundColor: Colors.inputBg,
    borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: 16,
  },
  messageLabel: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary, marginBottom: 6 },
  messageText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.text, lineHeight: 20 },
  frameContainer: { marginBottom: 16 },
  frameImage: { width: "100%", height: 240, borderRadius: 12, backgroundColor: Colors.inputBg, marginTop: 6 },
  feedbackInputArea: { gap: 10 },
  feedbackInputLabel: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  scoreQuickRow: { flexDirection: "row", gap: 6 },
  scoreQuickChip: {
    flex: 1, paddingVertical: 8, borderRadius: 10, backgroundColor: Colors.systemGray6, alignItems: "center",
  },
  scoreQuickChipActive: { backgroundColor: Colors.accent },
  scoreQuickText: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary },
  scoreQuickTextActive: { color: Colors.white },
  scoreDirectInput: {
    backgroundColor: Colors.card, borderRadius: 10, padding: 12, fontSize: 14,
    fontFamily: "Pretendard-Regular", color: Colors.text, textAlign: "center",
    ...(Platform.OS === "web" ? { boxShadow: "0px 1px 4px rgba(0,0,0,0.06)" } : { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 1 }),
  },
  feedbackInput: {
    minHeight: 120, padding: 14, borderRadius: 12,
    backgroundColor: Colors.card, fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text,
    ...iosShadowLight,
  },
  submitBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    paddingVertical: 14, borderRadius: 20, backgroundColor: Colors.accent,
    ...(Platform.OS === "web" ? { boxShadow: "0px 2px 6px rgba(255,107,53,0.3)" } : { shadowColor: Colors.accent, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 3 }),
  },
  submitBtnDisabled: { opacity: 0.5 },
  submitBtnText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.white },
  feedbackResult: {
    padding: 14, borderRadius: 12, backgroundColor: Colors.success + "10",
    ...(Platform.OS === "web" ? { boxShadow: "0px 1px 4px rgba(52,199,89,0.1)" } : { shadowColor: Colors.success, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 1 }),
  },
  feedbackResultLabel: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.success, marginBottom: 6 },
  feedbackResultText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.text, lineHeight: 20 },
  feedbackResultDate: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 8, textAlign: "right" },
});
