import { Ionicons } from "@/lib/icons";
import React, { useState } from "react";
import {
  StyleSheet, Text, View, ScrollView, Pressable, TextInput, Alert, Image, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { navGoBack } from "@/src/navigation/navigationRef";
import { useQuery, useMutation } from "@tanstack/react-query";
import { launchCameraAsync, launchImageLibraryAsync } from "@/lib/image-picker";
import Colors, { iosShadow, iosShadowLight } from "@/constants/colors";
import { useTrainerAuth } from "@/lib/trainer-auth-context";
import { getQueryFn, apiRequest, queryClient, getApiUrl, getAuthToken } from "@/lib/query-client";

const EXERCISE_LIST = [
  "스쿼트", "데드리프트", "벤치프레스", "오버헤드프레스", "바벨로우",
  "랫풀다운", "레그프레스", "레그컬", "레그익스텐션", "숄더프레스",
  "덤벨컬", "트라이셉스 익스텐션", "플랭크", "런지", "힙쓰러스트",
  "풀업", "푸시업", "딥스", "케이블 크로스오버", "사이드 레터럴 레이즈",
];

export default function TrainerPostureCaptureScreen() {
  const insets = useSafeAreaInsets();
  const { trainer } = useTrainerAuth();
  const params = ((useRoute<any>().params ?? {}) as any);

  const [step, setStep] = useState<"select" | "camera" | "review" | "feedback">("select");
  const [selectedMember, setSelectedMember] = useState<{ id: string; name: string } | null>(
    params.memberId ? { id: params.memberId, name: params.memberName || "" } : null
  );
  const [selectedExercise, setSelectedExercise] = useState("");
  const [customExercise, setCustomExercise] = useState("");
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [postureScore, setPostureScore] = useState("");

  const { data: members = [] } = useQuery<any[]>({
    queryKey: ["/api/trainer/members"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const captureMutation = useMutation({
    mutationFn: async () => {
      const exerciseName = selectedExercise === "기타" ? customExercise : selectedExercise;
      const res = await fetch(new URL("/api/trainer/posture-capture", getApiUrl()).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAuthToken()}` },
        body: JSON.stringify({
          memberId: selectedMember?.id,
          exerciseName,
          frameBase64: capturedPhoto,
          trainerFeedback: feedback || null,
          postureScore: postureScore ? parseInt(postureScore) : null,
        }),
      });
      if (!res.ok) throw new Error("저장 실패");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trainer/video-feedback"] });
      Alert.alert("완료", "자세 촬영이 저장되었습니다.", [
        { text: "확인", onPress: () => navGoBack() },
      ]);
    },
    onError: () => Alert.alert("오류", "저장에 실패했어요."),
  });

  const handleLaunchCamera = async () => {
    try {
      const picker = Platform.OS === "web" ? launchImageLibraryAsync : launchCameraAsync;
      const result = await picker({ mediaTypes: ["images"], quality: 0.7, base64: true });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        let base64 = asset.base64 ?? null;
        // On web, base64 might not be included — fetch from blob URI
        if (!base64 && asset.uri) {
          const resp = await fetch(asset.uri);
          const blob = await resp.blob();
          base64 = await new Promise<string>((res, rej) => {
            const reader = new FileReader();
            reader.onloadend = () => res((reader.result as string).split(",")[1]);
            reader.onerror = rej;
            reader.readAsDataURL(blob);
          });
        }
        if (base64) {
          setCapturedPhoto(base64);
          setStep("review");
        } else {
          Alert.alert("오류", "사진을 처리할 수 없어요.");
        }
      }
    } catch (e) {
      Alert.alert("오류", "촬영에 실패했어요.");
    }
  };

  const exerciseName = selectedExercise === "기타" ? customExercise : selectedExercise;

  // "camera" step removed — the button now calls handleLaunchCamera() directly.

  if (step === "review" && capturedPhoto) {
    return (
      <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 }]}>
        <View style={styles.header}>
          <Pressable onPress={() => setStep("camera")} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>촬영 확인</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.photoPreview}>
            <Image source={{ uri: `data:image/jpeg;base64,${capturedPhoto}` }} style={styles.previewImage} />
          </View>
          <View style={styles.reviewActions}>
            <Pressable style={styles.retakeBtn} onPress={() => { setCapturedPhoto(null); setStep("camera"); }}>
              <Ionicons name="camera-outline" size={18} color={Colors.text} />
              <Text style={styles.retakeBtnText}>다시 촬영</Text>
            </Pressable>
            <Pressable style={styles.usePhotoBtn} onPress={() => setStep("feedback")}>
              <Text style={styles.usePhotoBtnText}>사용하기</Text>
              <Ionicons name="arrow-forward" size={18} color={Colors.white} />
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  if (step === "feedback") {
    return (
      <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 }]}>
        <View style={styles.header}>
          <Pressable onPress={() => setStep("review")} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>피드백 작성</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: Platform.OS === "web" ? 34 + 80 : insets.bottom + 80 }]}>
          <View style={styles.feedbackMemberInfo}>
            <View style={styles.feedbackAvatar}>
              <Text style={styles.feedbackAvatarText}>{selectedMember?.name?.charAt(0)}</Text>
            </View>
            <View>
              <Text style={styles.feedbackMemberName}>{selectedMember?.name}</Text>
              <Text style={styles.feedbackExercise}>{exerciseName}</Text>
            </View>
          </View>

          {capturedPhoto && (
            <Image source={{ uri: `data:image/jpeg;base64,${capturedPhoto}` }} style={styles.feedbackPhoto} />
          )}

          <View style={styles.scoreSection}>
            <Text style={styles.inputLabel}>자세 점수 (1~100)</Text>
            <View style={styles.scoreRow}>
              {[20, 40, 60, 80, 100].map((s) => (
                <Pressable
                  key={s}
                  style={[styles.scoreChip, postureScore === String(s) && styles.scoreChipActive]}
                  onPress={() => setPostureScore(String(s))}
                >
                  <Text style={[styles.scoreChipText, postureScore === String(s) && styles.scoreChipTextActive]}>{s}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              style={styles.scoreInput}
              value={postureScore}
              onChangeText={(t) => { const n = t.replace(/[^0-9]/g, ""); if (parseInt(n) <= 100 || n === "") setPostureScore(n); }}
              placeholder="직접 입력"
              keyboardType="number-pad"
              placeholderTextColor={Colors.textMuted}
            />
          </View>

          <View style={styles.feedbackSection}>
            <Text style={styles.inputLabel}>피드백 내용</Text>
            <TextInput
              style={styles.feedbackInput}
              value={feedback}
              onChangeText={setFeedback}
              placeholder="자세에 대한 피드백을 작성해 주세요... (예: 무릎이 안쪽으로 들어가고 있습니다. 발끝 방향으로 무릎을 밀어주세요.)"
              multiline
              numberOfLines={6}
              textAlignVertical="top"
              placeholderTextColor={Colors.textMuted}
            />
          </View>

          <Pressable
            style={[styles.submitBtn, captureMutation.isPending && styles.submitBtnDisabled]}
            onPress={() => captureMutation.mutate()}
            disabled={captureMutation.isPending}
          >
            {captureMutation.isPending ? (
              <Text style={styles.submitBtnText}>저장 중...</Text>
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={20} color={Colors.white} />
                <Text style={styles.submitBtnText}>{feedback ? "피드백과 함께 저장" : "사진만 저장"}</Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 }]}>
      <View style={styles.header}>
        <Pressable onPress={() => navGoBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>자세 촬영</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: Platform.OS === "web" ? 34 + 80 : insets.bottom + 80 }]}>
        <View style={styles.stepCard}>
          <View style={styles.stepNum}><Text style={styles.stepNumText}>1</Text></View>
          <Text style={styles.stepTitle}>회원 선택</Text>
        </View>
        {selectedMember ? (
          <View style={styles.selectedItem}>
            <View style={styles.selectedAvatar}>
              <Text style={styles.selectedAvatarText}>{selectedMember.name.charAt(0)}</Text>
            </View>
            <Text style={styles.selectedName}>{selectedMember.name}</Text>
            <Pressable onPress={() => setSelectedMember(null)}>
              <Ionicons name="close-circle" size={22} color={Colors.textMuted} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.memberList}>
            {(members || []).map((m: any) => (
              <Pressable key={m.id || m.memberId} style={styles.memberItem} onPress={() => setSelectedMember({ id: m.memberId || m.id, name: m.memberName || m.name })}>
                <View style={styles.memberItemAvatar}>
                  <Text style={styles.memberItemAvatarText}>{(m.memberName || m.name || "?").charAt(0)}</Text>
                </View>
                <Text style={styles.memberItemName}>{m.memberName || m.name}</Text>
              </Pressable>
            ))}
            {(members || []).length === 0 && (
              <Text style={styles.emptyText}>등록된 회원이 없어요</Text>
            )}
          </View>
        )}

        <View style={[styles.stepCard, { marginTop: 20 }]}>
          <View style={styles.stepNum}><Text style={styles.stepNumText}>2</Text></View>
          <Text style={styles.stepTitle}>운동 선택</Text>
        </View>
        <View style={styles.exerciseGrid}>
          {EXERCISE_LIST.map((ex) => (
            <Pressable
              key={ex}
              style={[styles.exerciseChip, selectedExercise === ex && styles.exerciseChipActive]}
              onPress={() => setSelectedExercise(ex)}
            >
              <Text style={[styles.exerciseChipText, selectedExercise === ex && styles.exerciseChipTextActive]}>{ex}</Text>
            </Pressable>
          ))}
          <Pressable
            style={[styles.exerciseChip, selectedExercise === "기타" && styles.exerciseChipActive]}
            onPress={() => setSelectedExercise("기타")}
          >
            <Text style={[styles.exerciseChipText, selectedExercise === "기타" && styles.exerciseChipTextActive]}>기타</Text>
          </Pressable>
        </View>
        {selectedExercise === "기타" && (
          <TextInput
            style={styles.customExInput}
            value={customExercise}
            onChangeText={setCustomExercise}
            placeholder="운동명을 입력하세요"
            placeholderTextColor={Colors.textMuted}
          />
        )}

        <Pressable
          style={[styles.startCameraBtn, (!selectedMember || !exerciseName) && styles.startCameraBtnDisabled]}
          disabled={!selectedMember || !exerciseName}
          onPress={handleLaunchCamera}
        >
          <Ionicons name="camera-outline" size={22} color={Colors.white} />
          <Text style={styles.startCameraBtnText}>촬영 시작</Text>
        </Pressable>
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
  stepCard: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  stepNum: { width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center" },
  stepNumText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.white },
  stepTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text },
  selectedItem: {
    flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: Colors.card, borderRadius: 14, padding: 14,
    ...iosShadow,
  },
  selectedAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center" },
  selectedAvatarText: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.white },
  selectedName: { flex: 1, fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  memberList: { gap: 8 },
  memberItem: {
    flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: Colors.card, borderRadius: 12, padding: 12,
    ...iosShadowLight,
  },
  memberItemAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.info, alignItems: "center", justifyContent: "center" },
  memberItemAvatarText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.white },
  memberItemName: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  emptyText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textMuted, textAlign: "center", paddingVertical: 16 },
  exerciseGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  exerciseChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: Colors.systemGray6 },
  exerciseChipActive: { backgroundColor: Colors.primary },
  exerciseChipText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  exerciseChipTextActive: { color: Colors.white },
  customExInput: {
    marginTop: 10, backgroundColor: Colors.card, borderRadius: 12, padding: 14, fontSize: 14,
    fontFamily: "Pretendard-Regular", color: Colors.text,
    ...iosShadowLight,
  },
  startCameraBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    marginTop: 24, backgroundColor: Colors.accent, borderRadius: 20, paddingVertical: 16,
    ...(Platform.OS === "web" ? { boxShadow: "0px 2px 6px rgba(255,107,53,0.3)" } : { shadowColor: Colors.accent, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 3 }),
  },
  startCameraBtnDisabled: { opacity: 0.4 },
  startCameraBtnText: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.white },
  cameraContainer: { flex: 1, backgroundColor: "#000" },
  cameraHeader: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: "rgba(0,0,0,0.5)", zIndex: 2 },
  cameraBackBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20, backgroundColor: "rgba(255,255,255,0.2)" },
  cameraTitle: { fontSize: 16, fontFamily: "Pretendard-SemiBold", color: Colors.white },
  camera: { flex: 1 },
  cameraOverlay: { flex: 1, alignItems: "center", justifyContent: "center" },
  cameraGuide: { width: "70%", aspectRatio: 0.55, position: "relative" },
  cameraCorner: { position: "absolute", width: 30, height: 30, borderColor: Colors.accent },
  cornerTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3 },
  cameraGuideText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: "rgba(255,255,255,0.7)", marginTop: 16 },
  cameraBottom: { alignItems: "center", paddingVertical: 20, backgroundColor: "rgba(0,0,0,0.5)" },
  captureBtn: { width: 72, height: 72, borderRadius: 36, borderWidth: 4, borderColor: Colors.white, alignItems: "center", justifyContent: "center" },
  captureBtnInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: Colors.white },
  photoPreview: { alignItems: "center", marginBottom: 20 },
  previewImage: { width: "100%", aspectRatio: 0.65, borderRadius: 16 },
  reviewActions: { flexDirection: "row", gap: 12 },
  retakeBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 14, borderRadius: 20, backgroundColor: Colors.systemGray6 },
  retakeBtnText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  usePhotoBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 14, borderRadius: 20, backgroundColor: Colors.accent },
  usePhotoBtnText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.white },
  feedbackMemberInfo: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  feedbackAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center" },
  feedbackAvatarText: { fontSize: 20, fontFamily: "Pretendard-Medium", color: Colors.white },
  feedbackMemberName: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text },
  feedbackExercise: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  feedbackPhoto: { width: "100%", aspectRatio: 0.65, borderRadius: 16, marginBottom: 20 },
  scoreSection: { marginBottom: 16 },
  inputLabel: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text, marginBottom: 8 },
  scoreRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  scoreChip: { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: Colors.systemGray6, alignItems: "center" },
  scoreChipActive: { backgroundColor: Colors.accent },
  scoreChipText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary },
  scoreChipTextActive: { color: Colors.white },
  scoreInput: {
    backgroundColor: Colors.card, borderRadius: 12, padding: 14, fontSize: 14,
    fontFamily: "Pretendard-Regular", color: Colors.text, textAlign: "center",
    ...iosShadowLight,
  },
  feedbackSection: { marginBottom: 20 },
  feedbackInput: {
    backgroundColor: Colors.card, borderRadius: 14, padding: 16, fontSize: 14,
    fontFamily: "Pretendard-Regular", color: Colors.text, minHeight: 120, lineHeight: 22,
    ...iosShadow,
  },
  submitBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: Colors.success, borderRadius: 20, paddingVertical: 16,
    ...(Platform.OS === "web" ? { boxShadow: "0px 2px 6px rgba(52,199,89,0.3)" } : { shadowColor: Colors.success, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 3 }),
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.white },
  permissionCard: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
  permissionText: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  permissionBtn: { backgroundColor: Colors.accent, borderRadius: 20, paddingHorizontal: 24, paddingVertical: 12 },
  permissionBtnText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.white },
});
