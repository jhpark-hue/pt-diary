import { Ionicons } from "@/lib/icons";
import React, { useState } from "react";
import {
  StyleSheet, Text, View, ScrollView, Platform, Pressable, TextInput,
  Alert, Modal, KeyboardAvoidingView, Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation } from "@tanstack/react-query";
import Colors, { iosShadow, iosShadowLight } from "@/constants/colors";
import { AppHeader } from "@/components/AppHeader";
import { getQueryFn, apiRequest, queryClient } from "@/lib/query-client";

const VIDEO_CATEGORIES = [
  { id: "chest", label: "가슴" },
  { id: "back", label: "등" },
  { id: "shoulders", label: "어깨" },
  { id: "legs", label: "하체" },
  { id: "arms", label: "팔" },
  { id: "core", label: "코어" },
  { id: "stretching", label: "스트레칭" },
  { id: "full-body", label: "전신" },
  { id: "coaching", label: "코칭" },
  { id: "other", label: "기타" },
];

export default function TrainerVideosScreen() {
  const insets = useSafeAreaInsets();
  const [showModal, setShowModal] = useState(false);
  const [editingVideo, setEditingVideo] = useState<any>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formUrl, setFormUrl] = useState("");
  const [formCategory, setFormCategory] = useState("other");
  const [formTargetMember, setFormTargetMember] = useState("");
  const [filterCategory, setFilterCategory] = useState<string | null>(null);

  const { data: videos = [] } = useQuery<any[]>({
    queryKey: ["/api/trainer/videos"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const { data: members = [] } = useQuery<any[]>({
    queryKey: ["/api/trainer/members"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/trainer/videos", data);
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/videos"] }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: any) => {
      const res = await apiRequest("PUT", `/api/trainer/videos/${id}`, data);
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/videos"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/trainer/videos/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/videos"] }),
  });

  const filteredVideos = (videos || []).filter((v: any) =>
    !filterCategory || v.category === filterCategory
  );

  const openCreate = () => {
    setEditingVideo(null);
    setFormTitle("");
    setFormDescription("");
    setFormUrl("");
    setFormCategory("other");
    setFormTargetMember("");
    setShowModal(true);
  };

  const openEdit = (video: any) => {
    setEditingVideo(video);
    setFormTitle(video.title || "");
    setFormDescription(video.description || "");
    setFormUrl(video.videoUrl || "");
    setFormCategory(video.category || "other");
    setFormTargetMember(video.targetMember || "");
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!formTitle.trim() || !formUrl.trim()) {
      Alert.alert("알림", "제목과 영상 URL을 입력해 주세요.");
      return;
    }
    const data = {
      title: formTitle.trim(),
      description: formDescription.trim() || null,
      videoUrl: formUrl.trim(),
      category: formCategory,
      targetMember: formTargetMember || null,
    };
    try {
      if (editingVideo) {
        await updateMutation.mutateAsync({ id: editingVideo.id, ...data });
      } else {
        await createMutation.mutateAsync(data);
      }
      setShowModal(false);
    } catch (err) {
      Alert.alert("오류", "저장 중 오류가 발생했어요.");
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert("삭제", "이 영상을 삭제할까요?", [
      { text: "닫기", style: "cancel" },
      { text: "삭제", style: "destructive", onPress: () => deleteMutation.mutateAsync(id) },
    ]);
  };

  const getCategoryLabel = (cat: string) => VIDEO_CATEGORIES.find(c => c.id === cat)?.label || cat;

  const getYouTubeThumb = (url: string) => {
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]+)/);
    return match ? `https://img.youtube.com/vi/${match[1]}/mqdefault.jpg` : null;
  };

  return (
    <View style={styles.container}>
      <AppHeader
        standalone
        extraRight={
          <Pressable style={styles.addBtn} onPress={openCreate} testID="add-video">
            <Ionicons name="add" size={22} color={Colors.white} />
          </Pressable>
        }
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow} contentContainerStyle={styles.filterContent}>
        <Pressable style={[styles.filterChip, !filterCategory && styles.filterChipActive]} onPress={() => setFilterCategory(null)}>
          <Text style={[styles.filterChipText, !filterCategory && styles.filterChipTextActive]}>전체</Text>
        </Pressable>
        {VIDEO_CATEGORIES.map(cat => (
          <Pressable key={cat.id} style={[styles.filterChip, filterCategory === cat.id && styles.filterChipActive]} onPress={() => setFilterCategory(cat.id)}>
            <Text style={[styles.filterChipText, filterCategory === cat.id && styles.filterChipTextActive]}>{cat.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView
        contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 80 : insets.bottom + 80, paddingHorizontal: 20 }}
      >
        {filteredVideos.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="videocam-outline" size={32} color={Colors.textMuted} />
            <Text style={styles.emptyText}>등록된 영상이 없어요</Text>
          </View>
        ) : (
          filteredVideos.map((video: any) => (
            <Pressable key={video.id} style={styles.videoCard} onPress={() => openEdit(video)} onLongPress={() => handleDelete(video.id)}>
              <View style={styles.videoThumb}>
                <Ionicons name="play-circle" size={32} color={Colors.primaryLight} />
              </View>
              <View style={styles.videoInfo}>
                <Text style={styles.videoTitle} numberOfLines={1}>{video.title}</Text>
                <View style={styles.videoMeta}>
                  <View style={styles.catBadge}>
                    <Text style={styles.catBadgeText}>{getCategoryLabel(video.category || "other")}</Text>
                  </View>
                  {video.targetMember && (
                    <Text style={styles.targetText} numberOfLines={1}>
                      <Ionicons name="person-outline" size={11} /> {video.targetMember}
                    </Text>
                  )}
                </View>
              </View>
              <Pressable onPress={() => video.videoUrl && Linking.openURL(video.videoUrl)} style={styles.playBtn}>
                <Ionicons name="open-outline" size={18} color={Colors.primaryLight} />
              </Pressable>
            </Pressable>
          ))
        )}
      </ScrollView>

      <Modal visible={showModal} animationType="slide" transparent>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingVideo ? "영상 수정" : "영상 등록"}</Text>
              <Pressable onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </Pressable>
            </View>

            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>제목 *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="영상 제목"
                placeholderTextColor={Colors.textMuted}
                value={formTitle}
                onChangeText={setFormTitle}
              />

              <Text style={styles.fieldLabel}>영상 URL *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="https://youtube.com/..."
                placeholderTextColor={Colors.textMuted}
                value={formUrl}
                onChangeText={setFormUrl}
                autoCapitalize="none"
                keyboardType="url"
              />

              <Text style={styles.fieldLabel}>카테고리</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catRow}>
                {VIDEO_CATEGORIES.map(cat => (
                  <Pressable key={cat.id} style={[styles.catChip, formCategory === cat.id && styles.catChipSelected]} onPress={() => setFormCategory(cat.id)}>
                    <Text style={[styles.catChipText, formCategory === cat.id && styles.catChipTextSelected]}>{cat.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              <Text style={styles.fieldLabel}>대상 회원 (선택)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="특정 회원 이름 (비우면 전체)"
                placeholderTextColor={Colors.textMuted}
                value={formTargetMember}
                onChangeText={setFormTargetMember}
              />

              <Text style={styles.fieldLabel}>설명</Text>
              <TextInput
                style={[styles.modalInput, styles.modalTextarea]}
                placeholder="영상 설명"
                placeholderTextColor={Colors.textMuted}
                value={formDescription}
                onChangeText={setFormDescription}
                multiline
              />

              <Pressable style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>{editingVideo ? "수정" : "등록"}</Text>
              </Pressable>

              {editingVideo && (
                <Pressable style={styles.deleteBtn} onPress={() => { setShowModal(false); handleDelete(editingVideo.id); }}>
                  <Text style={styles.deleteBtnText}>영상 삭제</Text>
                </Pressable>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 12 },
  title: { fontSize: 22, fontFamily: "Pretendard-Medium", color: Colors.text },
  addBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center" },
  filterRow: { maxHeight: 40, marginBottom: 8 },
  filterContent: { paddingHorizontal: 20, gap: 6 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.inputBorder },
  filterChipActive: { backgroundColor: Colors.primaryLight, borderColor: Colors.primaryLight },
  filterChipText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  filterChipTextActive: { color: Colors.white },
  emptyCard: {
    backgroundColor: Colors.card, borderRadius: 14, padding: 32, alignItems: "center", gap: 8,
    ...iosShadow,
  },
  emptyText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  videoCard: {
    backgroundColor: Colors.card, borderRadius: 12, padding: 12,
    flexDirection: "row", alignItems: "center", gap: 12,
    marginBottom: 8, ...iosShadow,
  },
  videoThumb: {
    width: 52, height: 52, borderRadius: 10, backgroundColor: "#EEF2FF",
    alignItems: "center", justifyContent: "center",
  },
  videoInfo: { flex: 1 },
  videoTitle: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  videoMeta: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  catBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: "#EEF2FF" },
  catBadgeText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.primaryLight },
  targetText: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textSecondary },
  playBtn: { padding: 8 },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  modalContent: { backgroundColor: Colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "85%" },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  modalTitle: { fontSize: 17, fontFamily: "Pretendard-Medium", color: Colors.text },
  modalBody: { padding: 16 },
  fieldLabel: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary, marginBottom: 6, marginTop: 12 },
  modalInput: {
    backgroundColor: Colors.inputBg, borderRadius: 10, borderWidth: 1, borderColor: Colors.inputBorder,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text,
  },
  modalTextarea: { minHeight: 60, textAlignVertical: "top" },
  catRow: { marginBottom: 4 },
  catChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: Colors.inputBg, marginRight: 6, borderWidth: 1, borderColor: Colors.inputBorder },
  catChipSelected: { backgroundColor: Colors.primaryLight, borderColor: Colors.primaryLight },
  catChipText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.text },
  catChipTextSelected: { color: Colors.white },
  saveBtn: { backgroundColor: Colors.primaryLight, borderRadius: 12, height: 46, alignItems: "center", justifyContent: "center", marginTop: 20 },
  saveBtnText: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.white },
  deleteBtn: { alignItems: "center", paddingVertical: 12, marginBottom: 20 },
  deleteBtnText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.danger },
});
