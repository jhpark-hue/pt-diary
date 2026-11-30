import { Ionicons } from "@/lib/icons";
import React, { useState } from "react";
import {
  StyleSheet, Text, View, Pressable, Image, Alert, Modal,
  ScrollView, Platform, ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "@/lib/image-picker";
import Colors from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/query-client";

interface Props {
  visible: boolean;
  onClose: () => void;
}

export default function ProfilePhotoManager({ visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { user, updateProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const [predicting, setPredicting] = useState(false);
  const [prediction, setPrediction] = useState<any>(null);

  const pickImage = async (type: "profile" | "body") => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.6,
      base64: true,
      allowsEditing: true,
      aspect: type === "profile" ? [1, 1] : [3, 4],
    });

    if (result.canceled || !result.assets[0]?.base64) return;

    const base64Data = `data:image/jpeg;base64,${result.assets[0].base64}`;

    setSaving(true);
    try {
      if (type === "profile") {
        await updateProfile({ profileImage: base64Data } as any);
      } else {
        await updateProfile({ bodyImage: base64Data } as any);
      }
    } catch (err) {
      Alert.alert("오류", "사진 저장 중 오류가 발생했습니다.");
    }
    setSaving(false);
  };

  const takePhoto = async (type: "profile" | "body") => {
    if (Platform.OS === "web") {
      return pickImage(type);
    }
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("권한 필요", "카메라 권한을 허용해 주세요.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.6,
      base64: true,
      allowsEditing: true,
      aspect: type === "profile" ? [1, 1] : [3, 4],
    });
    if (result.canceled || !result.assets[0]?.base64) return;

    const base64Data = `data:image/jpeg;base64,${result.assets[0].base64}`;
    setSaving(true);
    try {
      if (type === "profile") {
        await updateProfile({ profileImage: base64Data } as any);
      } else {
        await updateProfile({ bodyImage: base64Data } as any);
      }
    } catch (err) {
      Alert.alert("오류", "사진 저장 중 오류가 발생했습니다.");
    }
    setSaving(false);
  };

  const showImageOptions = (type: "profile" | "body") => {
    if (Platform.OS === "web") {
      pickImage(type);
      return;
    }
    Alert.alert(
      type === "profile" ? "얼굴 사진" : "전신 사진",
      "사진을 선택하세요",
      [
        { text: "카메라", onPress: () => takePhoto(type) },
        { text: "갤러리", onPress: () => pickImage(type) },
        { text: "취소", style: "cancel" },
      ],
    );
  };

  const predictBody = async () => {
    if (!user?.bodyImage) {
      Alert.alert("알림", "먼저 전신 사진을 등록해 주세요.");
      return;
    }

    setPredicting(true);
    setPrediction(null);
    try {
      const res = await apiRequest("POST", "/api/ai/predict-body", {
        bodyImage: user.bodyImage,
        months: 3,
      });
      const data = await res.json();
      if (data.success) {
        setPrediction(data.prediction);
      } else {
        Alert.alert("오류", data.message || "예측에 실패했습니다.");
      }
    } catch (err) {
      Alert.alert("오류", "AI 예측 중 오류가 발생했습니다.");
    }
    setPredicting(false);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "fullScreen"}
      onRequestClose={onClose}
    >
      <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 20 : insets.top + 8 }]}>
        <View style={styles.header}>
          <Pressable onPress={onClose}>
            <Ionicons name="close" size={24} color={Colors.text} />
          </Pressable>
          <Text style={styles.title}>프로필 사진 관리</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView
          style={styles.body}
          contentContainerStyle={{ paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          {saving && (
            <View style={styles.loadingBanner}>
              <ActivityIndicator size="small" color={Colors.accent} />
              <Text style={styles.loadingText}>저장 중...</Text>
            </View>
          )}

          <View style={styles.photoSection}>
            <Text style={styles.sectionLabel}>얼굴 사진 (프로필)</Text>
            <View style={styles.photoRow}>
              <Pressable
                style={styles.photoBox}
                onPress={() => showImageOptions("profile")}
              >
                {user?.profileImage ? (
                  <Image source={{ uri: user.profileImage }} style={styles.profilePhoto} />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Ionicons name="person" size={36} color={Colors.textMuted} />
                    <Text style={styles.photoPlaceholderText}>탭하여 추가</Text>
                  </View>
                )}
              </Pressable>
              <View style={styles.photoInfo}>
                <Text style={styles.photoInfoTitle}>얼굴 사진</Text>
                <Text style={styles.photoInfoDesc}>계정 프로필 사진으로 사용됩니다. 정면에서 촬영한 사진을 권장합니다.</Text>
                {user?.profileImage && (
                  <Pressable
                    style={styles.changeBtn}
                    onPress={() => showImageOptions("profile")}
                  >
                    <Ionicons name="camera" size={14} color={Colors.accent} />
                    <Text style={styles.changeBtnText}>변경</Text>
                  </Pressable>
                )}
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.photoSection}>
            <Text style={styles.sectionLabel}>전신 사진</Text>
            <View style={styles.photoRow}>
              <Pressable
                style={[styles.photoBox, styles.bodyPhotoBox]}
                onPress={() => showImageOptions("body")}
              >
                {user?.bodyImage ? (
                  <Image source={{ uri: user.bodyImage }} style={styles.bodyPhoto} />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Ionicons name="body" size={36} color={Colors.textMuted} />
                    <Text style={styles.photoPlaceholderText}>탭하여 추가</Text>
                  </View>
                )}
              </Pressable>
              <View style={styles.photoInfo}>
                <Text style={styles.photoInfoTitle}>전신 사진</Text>
                <Text style={styles.photoInfoDesc}>앱 배경으로 사용되며, AI가 운동에 따른 체형 변화를 예측합니다.</Text>
                {user?.bodyImage && (
                  <Pressable
                    style={styles.changeBtn}
                    onPress={() => showImageOptions("body")}
                  >
                    <Ionicons name="camera" size={14} color={Colors.accent} />
                    <Text style={styles.changeBtnText}>변경</Text>
                  </Pressable>
                )}
              </View>
            </View>
          </View>

          {user?.bodyImage && (
            <>
              <View style={styles.divider} />
              <View style={styles.aiSection}>
                <View style={styles.aiHeader}>
                  <Ionicons name="sparkles" size={20} color={Colors.accent} />
                  <Text style={styles.aiTitle}>AI 체형 변화 예측</Text>
                </View>
                <Text style={styles.aiDesc}>
                  현재 전신 사진과 운동 기록을 기반으로 3개월 후 체형 변화를 AI가 예측합니다.
                </Text>
                <Pressable
                  style={[styles.predictBtn, predicting && { opacity: 0.6 }]}
                  onPress={predictBody}
                  disabled={predicting}
                >
                  {predicting ? (
                    <>
                      <ActivityIndicator size="small" color={Colors.white} />
                      <Text style={styles.predictBtnText}>분석 중...</Text>
                    </>
                  ) : (
                    <>
                      <Ionicons name="sparkles" size={16} color={Colors.white} />
                      <Text style={styles.predictBtnText}>체형 변화 예측하기</Text>
                    </>
                  )}
                </Pressable>

                {prediction && (
                  <View style={styles.predictionResult}>
                    <View style={styles.predictionCard}>
                      <Text style={styles.predictionLabel}>현재 상태</Text>
                      <Text style={styles.predictionText}>{prediction.currentAssessment}</Text>
                    </View>

                    {prediction.predictedChanges && (
                      <>
                        <View style={styles.predictionCard}>
                          <Text style={styles.predictionLabel}>상체 변화</Text>
                          <Text style={styles.predictionText}>{prediction.predictedChanges.upperBody}</Text>
                        </View>
                        <View style={styles.predictionCard}>
                          <Text style={styles.predictionLabel}>코어 변화</Text>
                          <Text style={styles.predictionText}>{prediction.predictedChanges.core}</Text>
                        </View>
                        <View style={styles.predictionCard}>
                          <Text style={styles.predictionLabel}>하체 변화</Text>
                          <Text style={styles.predictionText}>{prediction.predictedChanges.lowerBody}</Text>
                        </View>
                        <View style={styles.predictionCard}>
                          <Text style={styles.predictionLabel}>전체 변화</Text>
                          <Text style={styles.predictionText}>{prediction.predictedChanges.overall}</Text>
                        </View>
                      </>
                    )}

                    {prediction.muscleGrowthAreas && (
                      <View style={styles.predictionCard}>
                        <Text style={styles.predictionLabel}>근육 발달 예상 부위</Text>
                        <View style={styles.chipRow}>
                          {prediction.muscleGrowthAreas.map((area: string, i: number) => (
                            <View key={i} style={styles.chipGreen}>
                              <Text style={styles.chipGreenText}>{area}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}

                    {prediction.recommendations && (
                      <View style={styles.predictionCard}>
                        <Text style={styles.predictionLabel}>추천 사항</Text>
                        {prediction.recommendations.map((rec: string, i: number) => (
                          <View key={i} style={styles.recRow}>
                            <Ionicons name="checkmark-circle" size={14} color={Colors.success} />
                            <Text style={styles.recText}>{rec}</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    <View style={styles.confidenceRow}>
                      <Text style={styles.confidenceLabel}>예측 신뢰도</Text>
                      <View style={styles.confidenceBar}>
                        <View style={[styles.confidenceFill, { width: `${prediction.confidenceScore || 70}%` }]} />
                      </View>
                      <Text style={styles.confidenceValue}>{prediction.confidenceScore || 70}%</Text>
                    </View>
                  </View>
                )}
              </View>
            </>
          )}

          {(user?.predictedBodyImage || user?.bodyImage) && (
            <>
              <View style={styles.divider} />
              <View style={styles.bgPreviewSection}>
                <Text style={styles.sectionLabel}>배경 미리보기</Text>
                <View style={styles.bgPreview}>
                  <Image
                    source={{ uri: user?.predictedBodyImage || user?.bodyImage || "" }}
                    style={styles.bgPreviewImage}
                    blurRadius={Platform.OS === "ios" ? 8 : 3}
                  />
                  <View style={styles.bgPreviewOverlay} />
                  <Text style={styles.bgPreviewText}>휴대폰 움직임에 따라{"\n"}배경이 살짝 움직입니다</Text>
                </View>
              </View>
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  title: { fontSize: 17, fontFamily: "Pretendard-Medium", color: Colors.text },
  body: { flex: 1, paddingHorizontal: 20 },
  loadingBanner: {
    flexDirection: "row", alignItems: "center", gap: 8,
    padding: 12, borderRadius: 10, backgroundColor: Colors.accent + "14", marginTop: 12,
  },
  loadingText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.accent },

  photoSection: { marginTop: 20 },
  sectionLabel: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 12 },
  photoRow: { flexDirection: "row", gap: 16, alignItems: "flex-start" },
  photoBox: {
    width: 100, height: 100, borderRadius: 50, overflow: "hidden",
    backgroundColor: Colors.inputBg, borderWidth: 2, borderColor: Colors.cardBorder,
    ...(Platform.OS === "web" ? { cursor: "pointer" as any } : {}),
  },
  bodyPhotoBox: { width: 90, height: 120, borderRadius: 16 },
  profilePhoto: { width: "100%", height: "100%" },
  bodyPhoto: { width: "100%", height: "100%" },
  photoPlaceholder: {
    flex: 1, alignItems: "center", justifyContent: "center", gap: 4,
  },
  photoPlaceholderText: { fontSize: 10, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  photoInfo: { flex: 1, gap: 4 },
  photoInfoTitle: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  photoInfoDesc: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20 },
  changeBtn: {
    flexDirection: "row", alignItems: "center", gap: 4, marginTop: 8,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8,
    backgroundColor: Colors.accent + "14", alignSelf: "flex-start",
  },
  changeBtnText: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.accent },

  divider: { height: 1, backgroundColor: Colors.divider, marginVertical: 20 },

  aiSection: { gap: 10 },
  aiHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  aiTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text },
  aiDesc: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20 },
  predictBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: 12, borderRadius: 12, backgroundColor: Colors.accent, marginTop: 4,
  },
  predictBtnText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.white },

  predictionResult: { gap: 10, marginTop: 12 },
  predictionCard: {
    backgroundColor: Colors.card, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: Colors.cardBorder, gap: 6,
  },
  predictionLabel: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.accent },
  predictionText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.text, lineHeight: 20 },

  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chipGreen: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8,
    backgroundColor: Colors.success + "18",
  },
  chipGreenText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.success },

  recRow: { flexDirection: "row", alignItems: "flex-start", gap: 6, marginTop: 2 },
  recText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1, lineHeight: 20 },

  confidenceRow: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: Colors.card, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: Colors.cardBorder,
  },
  confidenceLabel: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary },
  confidenceBar: {
    flex: 1, height: 8, borderRadius: 4, backgroundColor: Colors.inputBg, overflow: "hidden",
  },
  confidenceFill: { height: "100%", borderRadius: 4, backgroundColor: Colors.accent },
  confidenceValue: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.accent, width: 36, textAlign: "right" },

  bgPreviewSection: { gap: 10 },
  bgPreview: {
    height: 180, borderRadius: 16, overflow: "hidden",
    alignItems: "center", justifyContent: "center",
  },
  bgPreviewImage: {
    ...StyleSheet.absoluteFillObject, width: "100%", height: "100%",
  },
  bgPreviewOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(245, 246, 250, 0.82)",
  },
  bgPreviewText: {
    fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.textSecondary,
    textAlign: "center", lineHeight: 20,
  },
});
