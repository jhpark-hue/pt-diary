import { Ionicons } from "@/lib/icons";
import React, { useState } from "react";
import {
  StyleSheet, Text, View, ScrollView, Platform, Pressable, TextInput,
  Alert, KeyboardAvoidingView, Modal, Switch, Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation } from "@tanstack/react-query";
import * as ImagePicker from "@/lib/image-picker";
import Colors, { iosShadow, iosShadowLight } from "@/constants/colors";
import { AppHeader } from "@/components/AppHeader";
import { apiRequest, getQueryFn, queryClient } from "@/lib/query-client";
import type { TrainerEventType as TrainerEvent, Registration } from "@/types/workout";

function getToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function EventsScreen() {
  const insets = useSafeAreaInsets();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [eventType, setEventType] = useState<"offline" | "online">("offline");
  const [location, setLocation] = useState("");
  const [onlineUrl, setOnlineUrl] = useState("");
  const [date, setDate] = useState(getToday());
  const [timeSlot, setTimeSlot] = useState("10:00");
  const [duration, setDuration] = useState("60");
  const [maxParticipants, setMaxParticipants] = useState("10");
  const [price, setPrice] = useState("0");
  const [category, setCategory] = useState("");
  const [showRegistrations, setShowRegistrations] = useState<string | null>(null);

  const pickPosterImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets[0]?.base64) {
      const mime = result.assets[0].mimeType || "image/jpeg";
      setImageUrl(`data:${mime};base64,${result.assets[0].base64}`);
    }
  };

  const { data: events = [] } = useQuery<TrainerEvent[]>({
    queryKey: ["/api/trainer/events"],
    queryFn: getQueryFn({ on401: "throw" }),
  });

  const { data: registrations = [] } = useQuery<Registration[]>({
    queryKey: ["/api/trainer/events", showRegistrations, "registrations"],
    queryFn: getQueryFn({ on401: "throw" }),
    enabled: !!showRegistrations,
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/trainer/events", data);
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/events"] }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await apiRequest("PUT", `/api/trainer/events/${id}`, data);
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/events"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/trainer/events/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/events"] }),
  });

  const resetForm = () => {
    setTitle(""); setDescription(""); setImageUrl(""); setEventType("offline");
    setLocation(""); setOnlineUrl(""); setDate(getToday());
    setTimeSlot("10:00"); setDuration("60"); setMaxParticipants("10");
    setPrice("0"); setCategory(""); setEditingId(null);
  };

  const handleSubmit = async () => {
    if (!title.trim() || !date || !timeSlot) {
      Alert.alert("알림", "제목, 날짜, 시간을 입력해 주세요.");
      return;
    }
    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      imageUrl: imageUrl || null,
      eventType,
      location: eventType === "offline" ? location.trim() || null : null,
      onlineUrl: eventType === "online" ? onlineUrl.trim() || null : null,
      date,
      timeSlot,
      duration: parseInt(duration) || 60,
      maxParticipants: parseInt(maxParticipants) || 10,
      price: parseInt(price) || 0,
      category: category.trim() || null,
    };
    try {
      if (editingId) {
        await updateMutation.mutateAsync({ id: editingId, data: payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      resetForm();
      setShowForm(false);
    } catch {
      Alert.alert("오류", "저장 중 오류가 발생했어요.");
    }
  };

  const handleEdit = (ev: TrainerEvent) => {
    setEditingId(ev.id);
    setTitle(ev.title);
    setDescription(ev.description || "");
    setImageUrl(ev.imageUrl || "");
    setEventType(ev.eventType as "offline" | "online");
    setLocation(ev.location || "");
    setOnlineUrl(ev.onlineUrl || "");
    setDate(ev.date);
    setTimeSlot(ev.timeSlot);
    setDuration(String(ev.duration));
    setMaxParticipants(String(ev.maxParticipants));
    setPrice(String(ev.price));
    setCategory(ev.category || "");
    setShowForm(true);
  };

  const handleDelete = (id: string) => {
    if (Platform.OS === "web") {
      if (window.confirm("이 이벤트를 삭제할까요?")) deleteMutation.mutate(id);
    } else {
      Alert.alert("삭제", "이 이벤트를 삭제할까요?", [
        { text: "닫기", style: "cancel" },
        { text: "삭제", style: "destructive", onPress: () => deleteMutation.mutate(id) },
      ]);
    }
  };

  const toggleActive = async (ev: TrainerEvent) => {
    try {
      await updateMutation.mutateAsync({ id: ev.id, data: { isActive: !ev.isActive } });
    } catch {
      Alert.alert("오류", "상태 변경 실패");
    }
  };

  const activeEvents = events.filter((e) => e.isActive).sort((a, b) => a.date.localeCompare(b.date));
  const pastEvents = events.filter((e) => !e.isActive).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <AppHeader
        standalone
        extraRight={
          <Pressable
            style={styles.addBtn}
            onPress={() => { resetForm(); setShowForm(true); }}
            testID="add-event"
          >
            <Ionicons name="add" size={20} color={Colors.white} />
          </Pressable>
        }
      />
      <ScrollView
        style={styles.container}
        contentContainerStyle={{
          paddingBottom: Platform.OS === "web" ? 34 + 80 : insets.bottom + 80,
        }}
      >

        {activeEvents.length === 0 && pastEvents.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={40} color={Colors.textMuted} />
            <Text style={styles.emptyText}>등록된 이벤트가 없어요</Text>
            <Text style={styles.emptySubText}>+ 버튼을 눌러 새 이벤트를 만들어 보세요</Text>
          </View>
        ) : (
          <>
            {activeEvents.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>진행 중인 이벤트</Text>
                {activeEvents.map((ev) => (
                  <EventCard
                    key={ev.id}
                    event={ev}
                    onEdit={() => handleEdit(ev)}
                    onDelete={() => handleDelete(ev.id)}
                    onToggle={() => toggleActive(ev)}
                    onViewRegistrations={() => setShowRegistrations(ev.id)}
                  />
                ))}
              </>
            )}
            {pastEvents.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>종료된 이벤트</Text>
                {pastEvents.map((ev) => (
                  <EventCard
                    key={ev.id}
                    event={ev}
                    onEdit={() => handleEdit(ev)}
                    onDelete={() => handleDelete(ev.id)}
                    onToggle={() => toggleActive(ev)}
                    onViewRegistrations={() => setShowRegistrations(ev.id)}
                  />
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>

      <Modal visible={showForm} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingId ? "이벤트 수정" : "이벤트 등록"}</Text>
              <Pressable onPress={() => { setShowForm(false); resetForm(); }}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </Pressable>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.formLabel}>제목 *</Text>
              <TextInput style={styles.formInput} value={title} onChangeText={setTitle} placeholder="이벤트 제목" placeholderTextColor={Colors.textMuted} />

              <Text style={styles.formLabel}>포스터 이미지</Text>
              {imageUrl ? (
                <View style={styles.posterPreviewWrap}>
                  <Image source={{ uri: imageUrl }} style={styles.posterPreview} />
                  <View style={styles.posterActions}>
                    <Pressable style={styles.posterChangeBtn} onPress={pickPosterImage}>
                      <Ionicons name="image-outline" size={14} color={Colors.white} />
                      <Text style={styles.posterChangeBtnText}>변경</Text>
                    </Pressable>
                    <Pressable style={styles.posterRemoveBtn} onPress={() => setImageUrl("")}>
                      <Ionicons name="trash-outline" size={14} color={Colors.danger} />
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable style={styles.posterPickerBtn} onPress={pickPosterImage}>
                  <Ionicons name="image-outline" size={28} color={Colors.textMuted} />
                  <Text style={styles.posterPickerText}>포스터 이미지 추가</Text>
                  <Text style={styles.posterPickerHint}>16:9 비율 권장</Text>
                </Pressable>
              )}

              <Text style={styles.formLabel}>설명</Text>
              <TextInput style={[styles.formInput, { minHeight: 60, textAlignVertical: "top" }]} value={description} onChangeText={setDescription} placeholder="이벤트 설명" placeholderTextColor={Colors.textMuted} multiline />

              <Text style={styles.formLabel}>유형</Text>
              <View style={styles.typeRow}>
                <Pressable style={[styles.typePill, eventType === "offline" && styles.typePillActive]} onPress={() => setEventType("offline")}>
                  <Ionicons name="location" size={14} color={eventType === "offline" ? Colors.white : Colors.textSecondary} />
                  <Text style={[styles.typePillText, eventType === "offline" && styles.typePillTextActive]}>오프라인</Text>
                </Pressable>
                <Pressable style={[styles.typePill, eventType === "online" && styles.typePillActive]} onPress={() => setEventType("online")}>
                  <Ionicons name="videocam" size={14} color={eventType === "online" ? Colors.white : Colors.textSecondary} />
                  <Text style={[styles.typePillText, eventType === "online" && styles.typePillTextActive]}>온라인</Text>
                </Pressable>
              </View>

              {eventType === "offline" ? (
                <>
                  <Text style={styles.formLabel}>장소</Text>
                  <TextInput style={styles.formInput} value={location} onChangeText={setLocation} placeholder="장소 입력" placeholderTextColor={Colors.textMuted} />
                </>
              ) : (
                <>
                  <Text style={styles.formLabel}>접속 URL</Text>
                  <TextInput style={styles.formInput} value={onlineUrl} onChangeText={setOnlineUrl} placeholder="https://zoom.us/..." placeholderTextColor={Colors.textMuted} keyboardType="url" />
                </>
              )}

              <View style={styles.rowInputs}>
                <View style={styles.halfInput}>
                  <Text style={styles.formLabel}>날짜 *</Text>
                  <TextInput style={styles.formInput} value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" placeholderTextColor={Colors.textMuted} />
                </View>
                <View style={styles.halfInput}>
                  <Text style={styles.formLabel}>시간 *</Text>
                  <TextInput style={styles.formInput} value={timeSlot} onChangeText={setTimeSlot} placeholder="10:00" placeholderTextColor={Colors.textMuted} />
                </View>
              </View>

              <View style={styles.rowInputs}>
                <View style={styles.halfInput}>
                  <Text style={styles.formLabel}>소요 시간(분)</Text>
                  <TextInput style={styles.formInput} value={duration} onChangeText={setDuration} placeholder="60" placeholderTextColor={Colors.textMuted} keyboardType="numeric" />
                </View>
                <View style={styles.halfInput}>
                  <Text style={styles.formLabel}>최대 인원</Text>
                  <TextInput style={styles.formInput} value={maxParticipants} onChangeText={setMaxParticipants} placeholder="10" placeholderTextColor={Colors.textMuted} keyboardType="numeric" />
                </View>
              </View>

              <View style={styles.rowInputs}>
                <View style={styles.halfInput}>
                  <Text style={styles.formLabel}>가격 (원)</Text>
                  <TextInput style={styles.formInput} value={price} onChangeText={setPrice} placeholder="0" placeholderTextColor={Colors.textMuted} keyboardType="numeric" />
                </View>
                <View style={styles.halfInput}>
                  <Text style={styles.formLabel}>카테고리</Text>
                  <TextInput style={styles.formInput} value={category} onChangeText={setCategory} placeholder="예: 요가, PT" placeholderTextColor={Colors.textMuted} />
                </View>
              </View>

              <Pressable
                style={[styles.submitBtn, (createMutation.isPending || updateMutation.isPending) && { opacity: 0.6 }]}
                onPress={handleSubmit}
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                <Text style={styles.submitBtnText}>
                  {createMutation.isPending || updateMutation.isPending ? "저장 중..." : "저장"}
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={!!showRegistrations} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>참가자 목록</Text>
              <Pressable onPress={() => setShowRegistrations(null)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </Pressable>
            </View>
            {registrations.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="people-outline" size={32} color={Colors.textMuted} />
                <Text style={styles.emptyText}>아직 참가자가 없어요</Text>
              </View>
            ) : (
              registrations.map((reg) => (
                <View key={reg.id} style={styles.regItem}>
                  <View style={styles.regAvatar}>
                    <Ionicons name="person" size={16} color={Colors.primaryLight} />
                  </View>
                  <View style={styles.regInfo}>
                    <Text style={styles.regName}>{reg.userName}</Text>
                    <Text style={styles.regStatus}>{reg.status === "registered" ? "등록 완료" : reg.status}</Text>
                  </View>
                  <Text style={styles.regDate}>{new Date(reg.createdAt).toLocaleDateString("ko-KR")}</Text>
                </View>
              ))
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function EventCard({ event, onEdit, onDelete, onToggle, onViewRegistrations }: {
  event: TrainerEvent;
  onEdit: () => void;
  onDelete: () => void;
  onToggle: () => void;
  onViewRegistrations: () => void;
}) {
  return (
    <View style={[styles.eventCard, !event.isActive && styles.eventCardInactive]}>
      {event.imageUrl ? (
        <Image source={{ uri: event.imageUrl }} style={styles.eventPosterImg} />
      ) : null}
      <View style={styles.eventCardBody}>
      <View style={styles.eventTop}>
        <View style={styles.eventTypeBadge}>
          <Ionicons name={event.eventType === "online" ? "videocam" : "location"} size={12} color={Colors.white} />
          <Text style={styles.eventTypeBadgeText}>{event.eventType === "online" ? "온라인" : "오프라인"}</Text>
        </View>
        <View style={styles.eventActions}>
          <Pressable onPress={onEdit} hitSlop={8}>
            <Ionicons name="create-outline" size={16} color={Colors.primaryLight} />
          </Pressable>
          <Pressable onPress={onDelete} hitSlop={8}>
            <Ionicons name="trash-outline" size={16} color={Colors.danger} />
          </Pressable>
        </View>
      </View>

      <Text style={styles.eventTitle}>{event.title}</Text>
      {event.description && <Text style={styles.eventDesc}>{event.description}</Text>}

      <View style={styles.eventMeta}>
        <View style={styles.eventMetaItem}>
          <Ionicons name="calendar-outline" size={13} color={Colors.textSecondary} />
          <Text style={styles.eventMetaText}>{event.date} {event.timeSlot}</Text>
        </View>
        <View style={styles.eventMetaItem}>
          <Ionicons name="time-outline" size={13} color={Colors.textSecondary} />
          <Text style={styles.eventMetaText}>{event.duration}분</Text>
        </View>
        {event.location && (
          <View style={styles.eventMetaItem}>
            <Ionicons name="location-outline" size={13} color={Colors.textSecondary} />
            <Text style={styles.eventMetaText}>{event.location}</Text>
          </View>
        )}
      </View>

      <View style={styles.eventBottom}>
        <Pressable style={styles.participantsBtn} onPress={onViewRegistrations}>
          <Ionicons name="people-outline" size={14} color={Colors.primaryLight} />
          <Text style={styles.participantsText}>
            {event.currentParticipants}/{event.maxParticipants}명
          </Text>
        </Pressable>
        {event.price > 0 && (
          <Text style={styles.eventPrice}>{event.price.toLocaleString("ko-KR")}원</Text>
        )}
        <View style={styles.activeToggle}>
          <Text style={styles.activeLabel}>{event.isActive ? "진행 중" : "종료"}</Text>
          <Switch
            value={event.isActive}
            onValueChange={onToggle}
            trackColor={{ false: "#ddd", true: Colors.accent + "60" }}
            thumbColor={event.isActive ? Colors.accent : "#ccc"}
          />
        </View>
      </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1 },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 20, marginBottom: 12,
  },
  title: { fontSize: 22, fontFamily: "Pretendard-Medium", color: Colors.text },
  addBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.accent,
    alignItems: "center", justifyContent: "center",
  },
  sectionTitle: {
    fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text,
    paddingHorizontal: 20, marginTop: 8, marginBottom: 12,
  },
  emptyState: { alignItems: "center", paddingVertical: 60, gap: 8 },
  emptyText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.textMuted },
  emptySubText: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  eventCard: {
    marginHorizontal: 20, marginBottom: 12, borderRadius: 14,
    backgroundColor: Colors.card,
    ...iosShadow,
    overflow: "hidden",
  },
  eventPosterImg: {
    width: "100%" as any, height: 160,
  },
  eventCardBody: { padding: 16 },
  eventCardInactive: { opacity: 0.6 },
  eventTop: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    marginBottom: 8,
  },
  eventTypeBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: Colors.primaryLight, borderRadius: 12,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  eventTypeBadgeText: { fontSize: 11, fontFamily: "Pretendard-SemiBold", color: Colors.white },
  eventActions: { flexDirection: "row", gap: 12 },
  eventTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text },
  eventDesc: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 4 },
  eventMeta: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 10 },
  eventMetaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  eventMetaText: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary },
  eventBottom: {
    flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12,
    paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.divider,
  },
  participantsBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8,
    backgroundColor: Colors.primaryLight + "14",
  },
  participantsText: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.primaryLight },
  eventPrice: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.accent },
  activeToggle: { flexDirection: "row", alignItems: "center", gap: 6, marginLeft: "auto" },
  activeLabel: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalContent: {
    backgroundColor: Colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, maxHeight: "90%",
  },
  modalHeader: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text },
  formLabel: {
    fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary,
    marginTop: 12, marginBottom: 6,
  },
  formInput: {
    backgroundColor: Colors.inputBg, borderRadius: 10, borderWidth: 1, borderColor: Colors.inputBorder,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text,
  },
  typeRow: { flexDirection: "row", gap: 8 },
  typePill: {
    flexDirection: "row", alignItems: "center", gap: 4, flex: 1,
    paddingVertical: 10, borderRadius: 10, justifyContent: "center",
    backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.inputBorder,
  },
  typePillActive: { backgroundColor: Colors.primaryLight, borderColor: Colors.primaryLight },
  typePillText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  typePillTextActive: { color: Colors.white },
  rowInputs: { flexDirection: "row", gap: 12 },
  halfInput: { flex: 1 },
  submitBtn: {
    backgroundColor: Colors.accent, borderRadius: 12, height: 48,
    alignItems: "center", justifyContent: "center", marginTop: 20, marginBottom: 20,
  },
  submitBtnText: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.white },
  regItem: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  regAvatar: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.primaryLight + "14",
    alignItems: "center", justifyContent: "center",
  },
  regInfo: { flex: 1 },
  regName: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  regStatus: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.success },
  regDate: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  posterPreviewWrap: { borderRadius: 10, overflow: "hidden", position: "relative" },
  posterPreview: { width: "100%", height: 140, borderRadius: 10, resizeMode: "cover" },
  posterActions: {
    position: "absolute", bottom: 8, right: 8,
    flexDirection: "row", gap: 6,
  },
  posterChangeBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "rgba(0,0,0,0.6)", borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 6,
  },
  posterChangeBtnText: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.white },
  posterRemoveBtn: {
    backgroundColor: "rgba(0,0,0,0.6)", borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 6,
  },
  posterPickerBtn: {
    height: 120, borderRadius: 10, borderWidth: 1.5, borderStyle: "dashed",
    borderColor: Colors.inputBorder, backgroundColor: Colors.inputBg,
    alignItems: "center", justifyContent: "center", gap: 4,
  },
  posterPickerText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.textMuted },
  posterPickerHint: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
});
