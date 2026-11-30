import { Ionicons } from "@/lib/icons";
import React, { useState, useEffect } from "react";
import {
  StyleSheet, Text, View, ScrollView, Platform, Pressable, TextInput,
  Alert, KeyboardAvoidingView, ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { navGoBack } from "@/src/navigation/navigationRef";
import { useMutation } from "@tanstack/react-query";
import Colors, { iosShadow } from "@/constants/colors";
import { apiRequest, queryClient } from "@/lib/query-client";
import { getTodayString } from "@/lib/helpers";

interface RecoveryItem {
  name: string;
  detail: string;
  done: boolean;
  completedAt: string | null;
}

function emptyItem(): RecoveryItem {
  return { name: "", detail: "", done: false, completedAt: null };
}

export default function TrainerRecoveryFormScreen() {
  const insets = useSafeAreaInsets();
  const params = ((useRoute<any>().params ?? {}) as any);
  const memberId: string | undefined = params.memberId;
  const memberName: string | undefined = params.memberName;
  const scheduleId: string | undefined = params.scheduleId;
  const isEdit = !!scheduleId;
  // Tracks the persisted schedule id (route param, or the row created by AI draft)
  const [currentId, setCurrentId] = useState<string | undefined>(scheduleId);

  const [title, setTitle] = useState("");
  const [scheduledDate, setScheduledDate] = useState(getTodayString());
  const [items, setItems] = useState<RecoveryItem[]>([emptyItem()]);
  const [trainerNote, setTrainerNote] = useState("");
  const [status, setStatus] = useState<string>("draft");
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const isDraft = status === "draft";
  const isAssigned = status === "assigned";
  const isCompleted = status === "completed";

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/trainer/recovery-schedules"] });
    if (memberId) {
      queryClient.invalidateQueries({ queryKey: [`/api/trainer/recovery-schedules?memberId=${memberId}`] });
    }
  };

  const applySchedule = (s: any) => {
    if (!s) return;
    if (s.id) setCurrentId(s.id);
    setTitle(s.title || "");
    setScheduledDate(s.scheduledDate || getTodayString());
    setItems(
      Array.isArray(s.items) && s.items.length > 0
        ? s.items.map((it: any) => ({
            name: it.name || "",
            detail: it.detail || "",
            done: !!it.done,
            completedAt: it.completedAt || null,
          }))
        : [emptyItem()]
    );
    setTrainerNote(s.trainerNote || "");
    setStatus(s.status || "draft");
  };

  useEffect(() => {
    if (isEdit && memberId) {
      setLoading(true);
      apiRequest("GET", `/api/trainer/recovery-schedules?memberId=${memberId}`)
        .then((res) => res.json())
        .then((data: any) => {
          const list = Array.isArray(data?.schedules) ? data.schedules : [];
          const found = list.find((s: any) => s.id === scheduleId);
          if (found) applySchedule(found);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [scheduleId, memberId]);

  const addItem = () => setItems((prev) => [...prev, emptyItem()]);
  const removeItem = (idx: number) => setItems((prev) => prev.filter((_, i) => i !== idx));
  const updateItem = (idx: number, updates: Partial<RecoveryItem>) => {
    setItems((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...updates };
      return next;
    });
  };

  const aiDraftMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/trainer/recovery-schedules/ai-draft", { memberId });
      return res.json();
    },
  });

  const handleAiDraft = async () => {
    if (!memberId) {
      Alert.alert("알림", "회원 정보가 없어요.");
      return;
    }
    setAiLoading(true);
    try {
      const data = await aiDraftMutation.mutateAsync();
      if (data?.schedule) {
        applySchedule(data.schedule);
        invalidate();
        Alert.alert("완료", "AI 회복 스케줄 초안을 생성했어요. 검토 후 배정해 주세요.");
      }
    } catch (e: any) {
      Alert.alert("오류", e?.message || "AI 초안 생성에 실패했어요.");
    } finally {
      setAiLoading(false);
    }
  };

  const buildPayload = () => ({
    title: title.trim(),
    scheduledDate: scheduledDate.trim(),
    items: items
      .filter((it) => it.name.trim())
      .map((it) => ({
        name: it.name.trim(),
        detail: it.detail.trim(),
        done: it.done,
        completedAt: it.completedAt,
      })),
    trainerNote: trainerNote.trim() || null,
  });

  const validate = (): boolean => {
    if (!memberId) {
      Alert.alert("알림", "회원 정보가 없어요.");
      return false;
    }
    if (!title.trim()) {
      Alert.alert("알림", "제목을 입력해 주세요.");
      return false;
    }
    if (!scheduledDate.trim()) {
      Alert.alert("알림", "예정일을 입력해 주세요.");
      return false;
    }
    if (items.filter((it) => it.name.trim()).length === 0) {
      Alert.alert("알림", "최소 1개 이상의 회복 항목을 입력해 주세요.");
      return false;
    }
    return true;
  };

  const saveSchedule = async (): Promise<string | null> => {
    const payload = isAssigned ? { trainerNote: trainerNote.trim() || null } : buildPayload();
    if (currentId) {
      const res = await apiRequest("PUT", `/api/trainer/recovery-schedules/${currentId}`, payload);
      const data = await res.json();
      return data?.schedule?.id || currentId;
    } else {
      const res = await apiRequest("POST", "/api/trainer/recovery-schedules", {
        memberId,
        ...payload,
      });
      const data = await res.json();
      const newId = data?.schedule?.id || null;
      if (newId) setCurrentId(newId);
      return newId;
    }
  };

  const handleSave = async () => {
    if (isCompleted) return;
    if (isAssigned) {
      setSaving(true);
      try {
        await saveSchedule();
        invalidate();
        navGoBack();
      } catch (e: any) {
        Alert.alert("오류", e?.message || "저장 중 오류가 발생했어요.");
      } finally {
        setSaving(false);
      }
      return;
    }
    if (!validate()) return;
    setSaving(true);
    try {
      await saveSchedule();
      invalidate();
      navGoBack();
    } catch (e: any) {
      Alert.alert("오류", e?.message || "저장 중 오류가 발생했어요.");
    } finally {
      setSaving(false);
    }
  };

  const handleAssign = () => {
    if (!validate()) return;
    Alert.alert("배정", "이 회복 스케줄을 회원에게 배정할까요? 배정하면 회원 앱에 표시돼요.", [
      { text: "닫기", style: "cancel" },
      {
        text: "배정",
        onPress: async () => {
          setSaving(true);
          try {
            const id = await saveSchedule();
            if (!id) throw new Error("스케줄을 저장하지 못했어요.");
            await apiRequest("POST", `/api/trainer/recovery-schedules/${id}/assign`);
            invalidate();
            navGoBack();
          } catch (e: any) {
            Alert.alert("오류", e?.message || "배정 중 오류가 발생했어요.");
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.flex}>
        <View style={[styles.header, { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 + 8 }]}>
          <Pressable onPress={() => navGoBack()} style={styles.backBtn}>
            <Ionicons name="close" size={24} color={Colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>회복 스케줄</Text>
          <View style={{ width: 60 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primaryLight} />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View style={[styles.header, { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 + 8 }]}>
        <Pressable onPress={() => navGoBack()} style={styles.backBtn}>
          <Ionicons name="close" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {isEdit ? "회복 스케줄 수정" : "회복 스케줄 만들기"}
        </Text>
        {isCompleted ? (
          <View style={{ width: 60 }} />
        ) : (
          <Pressable style={[styles.saveHeaderBtn, saving && { opacity: 0.6 }]} onPress={handleSave} disabled={saving}>
            <Text style={styles.saveHeaderBtnText}>{saving ? "저장 중..." : "저장"}</Text>
          </Pressable>
        )}
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 20 : insets.bottom + 20 }}
        keyboardShouldPersistTaps="handled"
      >
        {memberName ? (
          <View style={styles.memberBar}>
            <Ionicons name="person-outline" size={16} color={Colors.primaryLight} />
            <Text style={styles.memberBarText}>{memberName}</Text>
            {status !== "draft" && (
              <View style={styles.statusInline}>
                <Text style={styles.statusInlineText}>{status === "assigned" ? "배정됨" : "완료"}</Text>
              </View>
            )}
          </View>
        ) : null}

        {isDraft && (
          <>
            <Pressable
              style={[styles.aiBtn, (aiLoading || saving) && { opacity: 0.6 }]}
              onPress={handleAiDraft}
              disabled={aiLoading || saving}
            >
              {aiLoading ? (
                <ActivityIndicator size="small" color={Colors.white} />
              ) : (
                <Ionicons name="sparkles" size={18} color={Colors.white} />
              )}
              <Text style={styles.aiBtnText}>{aiLoading ? "AI 초안 생성 중..." : "AI로 회복 스케줄 초안 만들기"}</Text>
            </Pressable>
            <Text style={styles.aiHint}>최근 PT 수업과 운동 기록을 바탕으로 회복 스케줄을 제안해요.</Text>
          </>
        )}

        <View style={styles.section}>
          <Text style={styles.fieldLabel}>제목 *</Text>
          <TextInput
            style={styles.input}
            placeholder="예: 하체 회복 스트레칭"
            placeholderTextColor={Colors.textMuted}
            value={title}
            onChangeText={setTitle}
            editable={isDraft}
          />

          <Text style={styles.fieldLabel}>예정일 *</Text>
          <TextInput
            style={styles.input}
            placeholder="2025-01-01"
            placeholderTextColor={Colors.textMuted}
            value={scheduledDate}
            onChangeText={setScheduledDate}
            editable={isDraft}
          />
        </View>

        <View style={styles.itemHeader}>
          <Text style={styles.sectionTitle}>회복 항목 ({items.length})</Text>
          {isDraft && (
            <Pressable style={styles.addItemBtn} onPress={addItem} testID="add-item">
              <Ionicons name="add" size={18} color={Colors.white} />
              <Text style={styles.addItemBtnText}>추가</Text>
            </Pressable>
          )}
        </View>

        {items.map((it, idx) => (
          <View key={idx} style={styles.itemCard}>
            <View style={styles.itemTopRow}>
              <View style={styles.itemNumRow}>
                <Text style={styles.itemNum}>#{idx + 1}</Text>
                {it.done && (
                  <View style={styles.doneChip}>
                    <Ionicons name="checkmark-circle" size={13} color={Colors.success} />
                    <Text style={styles.doneChipText}>완료</Text>
                  </View>
                )}
              </View>
              {isDraft && (
                <Pressable onPress={() => removeItem(idx)} style={styles.removeBtn}>
                  <Ionicons name="trash-outline" size={16} color={Colors.danger} />
                </Pressable>
              )}
            </View>

            <TextInput
              style={styles.input}
              placeholder="항목 이름 (예: 폼롤러 마사지)"
              placeholderTextColor={Colors.textMuted}
              value={it.name}
              onChangeText={(t) => updateItem(idx, { name: t })}
              editable={isDraft}
            />
            <TextInput
              style={[styles.input, styles.textarea]}
              placeholder="상세 설명 (예: 허벅지 앞·뒤 각 1분)"
              placeholderTextColor={Colors.textMuted}
              value={it.detail}
              onChangeText={(t) => updateItem(idx, { detail: t })}
              multiline
              editable={isDraft}
            />
          </View>
        ))}

        <View style={styles.section}>
          <Text style={styles.fieldLabel}>트레이너 메모</Text>
          <TextInput
            style={[styles.input, styles.textarea]}
            placeholder="회원에게 전달할 메모"
            placeholderTextColor={Colors.textMuted}
            value={trainerNote}
            onChangeText={setTrainerNote}
            multiline
            editable={!isCompleted}
          />
        </View>

        {isDraft && (
          <Pressable
            style={[styles.assignBtn, saving && { opacity: 0.6 }]}
            onPress={handleAssign}
            disabled={saving}
          >
            <Ionicons name="send-outline" size={18} color={Colors.white} />
            <Text style={styles.assignBtnText}>회원에게 배정하기</Text>
          </Pressable>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  backBtn: { padding: 4 },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 17, fontFamily: "Pretendard-Medium", color: Colors.text },
  saveHeaderBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, backgroundColor: Colors.primaryLight },
  saveHeaderBtnText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.white },
  container: { flex: 1, paddingHorizontal: 20 },
  loadingContainer: { flex: 1, alignItems: "center", justifyContent: "center" },
  memberBar: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "#EEF2FF", padding: 12, borderRadius: 10, marginTop: 16,
  },
  memberBarText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.primaryLight },
  statusInline: {
    marginLeft: "auto", backgroundColor: Colors.white, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12,
  },
  statusInlineText: { fontSize: 11, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary },
  aiBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: Colors.accent, borderRadius: 12, height: 48, marginTop: 16,
  },
  aiBtnText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.white },
  aiHint: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 6, textAlign: "center" },
  section: { marginTop: 16 },
  fieldLabel: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary, marginBottom: 6, marginTop: 12 },
  input: {
    backgroundColor: Colors.inputBg, borderRadius: 10, borderWidth: 1, borderColor: Colors.inputBorder,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text,
  },
  textarea: { minHeight: 60, textAlignVertical: "top", marginTop: 8 },
  itemHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    marginTop: 24, marginBottom: 12,
  },
  sectionTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text },
  addItemBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: Colors.primaryLight,
  },
  addItemBtnText: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.white },
  itemCard: {
    backgroundColor: Colors.card, borderRadius: 14, padding: 14,
    marginBottom: 10, borderWidth: 1, borderColor: Colors.cardBorder, gap: 8,
  },
  itemTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  itemNumRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  itemNum: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.primaryLight },
  doneChip: { flexDirection: "row", alignItems: "center", gap: 3 },
  doneChipText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.success },
  removeBtn: { padding: 6 },
  assignBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: Colors.success, borderRadius: 12, height: 48, marginTop: 24,
  },
  assignBtnText: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.white },
});
