import { Ionicons, MaterialCommunityIcons } from "@/lib/icons";
import React, { useState, useEffect } from "react";
import {
  StyleSheet, Text, View, ScrollView, Platform, Pressable, TextInput,
  Alert, KeyboardAvoidingView, Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navGoBack } from "@/src/navigation/navigationRef";
import { useQuery, useMutation } from "@tanstack/react-query";
import Colors from "@/constants/colors";
import { getQueryFn, apiRequest, queryClient } from "@/lib/query-client";

const EQUIPMENT_TYPES = [
  { key: "barbell", label: "바벨", icon: "barbell" as const },
  { key: "dumbbell", label: "덤벨", icon: "dumbbell" as const },
  { key: "cable", label: "케이블", icon: "connection" as const },
  { key: "machine", label: "머신", icon: "cog" as const },
  { key: "smith", label: "스미스", icon: "arrow-up-down" as const },
  { key: "bench", label: "벤치", icon: "bed" as const },
  { key: "pullup", label: "풀업바", icon: "arrow-up" as const },
  { key: "band", label: "밴드", icon: "link" as const },
  { key: "kettlebell", label: "케틀벨", icon: "bowling" as const },
  { key: "bodyweight", label: "맨몸", icon: "body" as const },
  { key: "cardio", label: "유산소", icon: "walk" as const },
  { key: "other", label: "기타", icon: "ellipsis-horizontal" as const },
];

function getEquipmentIcon(type: string): string {
  const found = EQUIPMENT_TYPES.find(e => e.key === type);
  return found?.icon || "barbell";
}

function getEquipmentLabel(type: string): string {
  const found = EQUIPMENT_TYPES.find(e => e.key === type);
  return found?.label || type;
}

export default function TrainerExerciseGuideScreen() {
  const insets = useSafeAreaInsets();
  const [modalVisible, setModalVisible] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [exerciseName, setExerciseName] = useState("");
  const [equipmentType, setEquipmentType] = useState("barbell");
  const [videoUrl, setVideoUrl] = useState("");
  const [description, setDescription] = useState("");
  const [targetMuscles, setTargetMuscles] = useState("");

  const { data: guides = [] } = useQuery<any[]>({
    queryKey: ["/api/trainer/exercise-guides"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const saveMutation = useMutation({
    mutationFn: async (data: any) => {
      if (editId) {
        await apiRequest("PUT", `/api/trainer/exercise-guides/${editId}`, data);
      } else {
        await apiRequest("POST", "/api/trainer/exercise-guides", data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trainer/exercise-guides"] });
      closeModal();
    },
    onError: () => Alert.alert("오류", "저장 중 오류가 발생했어요."),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/trainer/exercise-guides/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/exercise-guides"] }),
  });

  const openAdd = () => {
    setEditId(null);
    setExerciseName("");
    setEquipmentType("barbell");
    setVideoUrl("");
    setDescription("");
    setTargetMuscles("");
    setModalVisible(true);
  };

  const openEdit = (guide: any) => {
    setEditId(guide.id);
    setExerciseName(guide.exerciseName);
    setEquipmentType(guide.equipmentType);
    setVideoUrl(guide.videoUrl);
    setDescription(guide.description || "");
    setTargetMuscles(guide.targetMuscles || "");
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setEditId(null);
  };

  const handleSave = () => {
    if (!exerciseName.trim()) {
      Alert.alert("알림", "운동 이름을 입력해 주세요.");
      return;
    }
    if (!videoUrl.trim()) {
      Alert.alert("알림", "영상 URL을 입력해 주세요.");
      return;
    }
    saveMutation.mutate({
      exerciseName: exerciseName.trim(),
      equipmentType,
      videoUrl: videoUrl.trim(),
      description: description.trim() || null,
      targetMuscles: targetMuscles.trim() || null,
    });
  };

  const handleDelete = (id: string, name: string) => {
    Alert.alert("삭제", `"${name}" 가이드를 삭제할까요?`, [
      { text: "닫기", style: "cancel" },
      { text: "삭제", style: "destructive", onPress: () => deleteMutation.mutate(id) },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 }]}>
      <View style={styles.header}>
        <Pressable onPress={() => navGoBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.title}>운동기구 가이드</Text>
        <Pressable style={styles.addBtn} onPress={openAdd}>
          <Ionicons name="add" size={20} color={Colors.white} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.list}
        contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 20 : insets.bottom + 20 }}
      >
        {guides.length === 0 ? (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons name="dumbbell" size={36} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>등록된 운동기구 가이드가 없어요</Text>
            <Text style={styles.emptyDesc}>운동기구별 설명 영상을 등록하면{"\n"}루틴에서 자동으로 연결돼요</Text>
            <Pressable style={styles.emptyBtn} onPress={openAdd}>
              <Ionicons name="add" size={18} color={Colors.white} />
              <Text style={styles.emptyBtnText}>가이드 등록</Text>
            </Pressable>
          </View>
        ) : (
          guides.map((guide: any) => (
            <Pressable
              key={guide.id}
              style={styles.guideCard}
              onPress={() => openEdit(guide)}
              onLongPress={() => handleDelete(guide.id, guide.exerciseName)}
            >
              <View style={styles.guideIconBox}>
                <Ionicons name={getEquipmentIcon(guide.equipmentType) as any} size={24} color={Colors.primaryLight} />
              </View>
              <View style={styles.guideInfo}>
                <Text style={styles.guideName}>{guide.exerciseName}</Text>
                <View style={styles.guideMetaRow}>
                  <View style={styles.equipBadge}>
                    <Text style={styles.equipBadgeText}>{getEquipmentLabel(guide.equipmentType)}</Text>
                  </View>
                  {guide.targetMuscles && (
                    <Text style={styles.guideMuscles} numberOfLines={1}>{guide.targetMuscles}</Text>
                  )}
                </View>
                {guide.description && (
                  <Text style={styles.guideDesc} numberOfLines={2}>{guide.description}</Text>
                )}
              </View>
              <Ionicons name="videocam" size={18} color={Colors.success} />
            </Pressable>
          ))
        )}
      </ScrollView>

      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeModal}
      >
        <KeyboardAvoidingView
          style={styles.modalContainer}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={[styles.modalHeader, { paddingTop: Platform.OS === "web" ? 20 : insets.top + 8 }]}>
            <Pressable onPress={closeModal}>
              <Ionicons name="close" size={24} color={Colors.text} />
            </Pressable>
            <Text style={styles.modalTitle}>{editId ? "가이드 수정" : "가이드 등록"}</Text>
            <Pressable
              style={[styles.saveBtn, saveMutation.isPending && { opacity: 0.6 }]}
              onPress={handleSave}
              disabled={saveMutation.isPending}
            >
              <Text style={styles.saveBtnText}>{saveMutation.isPending ? "저장 중..." : "저장"}</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.modalBody}
            contentContainerStyle={{ paddingBottom: 40 }}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.fieldLabel}>운동 이름 *</Text>
            <TextInput
              style={styles.input}
              placeholder="예: 랫풀다운"
              placeholderTextColor={Colors.textMuted}
              value={exerciseName}
              onChangeText={setExerciseName}
            />

            <Text style={styles.fieldLabel}>기구 유형 *</Text>
            <View style={styles.equipGrid}>
              {EQUIPMENT_TYPES.map(({ key, label, icon }) => (
                <Pressable
                  key={key}
                  style={[styles.equipItem, equipmentType === key && styles.equipItemSelected]}
                  onPress={() => setEquipmentType(key)}
                >
                  <Ionicons name={icon as any} size={20} color={equipmentType === key ? Colors.white : Colors.text} />
                  <Text style={[styles.equipItemText, equipmentType === key && styles.equipItemTextSelected]}>{label}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>영상 URL * (YouTube)</Text>
            <TextInput
              style={styles.input}
              placeholder="https://www.youtube.com/watch?v=..."
              placeholderTextColor={Colors.textMuted}
              value={videoUrl}
              onChangeText={setVideoUrl}
              autoCapitalize="none"
              keyboardType="url"
            />

            <Text style={styles.fieldLabel}>타겟 근육</Text>
            <TextInput
              style={styles.input}
              placeholder="예: 광배근, 이두근"
              placeholderTextColor={Colors.textMuted}
              value={targetMuscles}
              onChangeText={setTargetMuscles}
            />

            <Text style={styles.fieldLabel}>운동 설명</Text>
            <TextInput
              style={[styles.input, styles.textarea]}
              placeholder="운동 방법에 대한 설명"
              placeholderTextColor={Colors.textMuted}
              value={description}
              onChangeText={setDescription}
              multiline
            />
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 12,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text },
  addBtn: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: Colors.primaryLight,
    alignItems: "center", justifyContent: "center",
  },
  list: { flex: 1, paddingHorizontal: 16 },

  emptyCard: {
    backgroundColor: Colors.card, borderRadius: 16, padding: 32,
    alignItems: "center", gap: 8, borderWidth: 1, borderColor: Colors.cardBorder, marginTop: 20,
  },
  emptyTitle: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text, marginTop: 8 },
  emptyDesc: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textMuted, textAlign: "center", lineHeight: 20 },
  emptyBtn: {
    flexDirection: "row", alignItems: "center", gap: 4, marginTop: 12,
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, backgroundColor: Colors.primaryLight,
  },
  emptyBtnText: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.white },

  guideCard: {
    backgroundColor: Colors.card, borderRadius: 14, padding: 14,
    flexDirection: "row", alignItems: "center", gap: 12,
    marginBottom: 8, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  guideIconBox: {
    width: 48, height: 48, borderRadius: 12, backgroundColor: "#EEF2FF",
    alignItems: "center", justifyContent: "center",
  },
  guideInfo: { flex: 1 },
  guideName: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  guideMetaRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  equipBadge: {
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6,
    backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.inputBorder,
  },
  equipBadgeText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  guideMuscles: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, flex: 1 },
  guideDesc: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 4 },

  modalContainer: { flex: 1, backgroundColor: Colors.background },
  modalHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  modalTitle: { fontSize: 17, fontFamily: "Pretendard-Medium", color: Colors.text },
  saveBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, backgroundColor: Colors.primaryLight },
  saveBtnText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.white },
  modalBody: { flex: 1, paddingHorizontal: 20, paddingTop: 16 },

  fieldLabel: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary, marginBottom: 6, marginTop: 14 },
  input: {
    backgroundColor: Colors.inputBg, borderRadius: 10, borderWidth: 1, borderColor: Colors.inputBorder,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text,
  },
  textarea: { minHeight: 80, textAlignVertical: "top" },

  equipGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  equipItem: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
    backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.inputBorder,
    flexDirection: "row", alignItems: "center", gap: 6,
  },
  equipItemSelected: { backgroundColor: Colors.primaryLight, borderColor: Colors.primaryLight },
  equipItemText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.text },
  equipItemTextSelected: { color: Colors.white },
});
