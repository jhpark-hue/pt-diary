import { Ionicons } from "@/lib/icons";
import React, { useState } from "react";
import {
  StyleSheet, Text, View, ScrollView, Platform, Pressable, TextInput,
  Alert, Modal, KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation } from "@tanstack/react-query";
import { navGoBack, navNavigate, navReplace, navCanGoBack } from "@/src/navigation/navigationRef";
import Colors, { iosShadow, iosShadowLight } from "@/constants/colors";
import { AppHeader } from "@/components/AppHeader";
import { getQueryFn, apiRequest, queryClient } from "@/lib/query-client";

const TIME_SLOTS = [
  "06:00", "07:00", "08:00", "09:00", "10:00", "11:00",
  "12:00", "13:00", "14:00", "15:00", "16:00", "17:00",
  "18:00", "19:00", "20:00", "21:00", "22:00",
];

const DAYS_KR = ["일", "월", "화", "수", "목", "금", "토"];

function getWeekDates(baseDate: Date) {
  const day = baseDate.getDay();
  const monday = new Date(baseDate);
  monday.setDate(baseDate.getDate() - ((day + 6) % 7));
  const dates = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    dates.push(d);
  }
  return dates;
}

function formatDate(d: Date) {
  return d.toISOString().split("T")[0];
}

export default function TrainerScheduleScreen() {
  const insets = useSafeAreaInsets();
  const [currentWeek, setCurrentWeek] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(formatDate(new Date()));
  const [showModal, setShowModal] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<any>(null);
  const [formMemberId, setFormMemberId] = useState("");
  const [formMemberName, setFormMemberName] = useState("");
  const [formTimeSlot, setFormTimeSlot] = useState("10:00");
  const [formDuration, setFormDuration] = useState("60");
  const [formNotes, setFormNotes] = useState("");

  const weekDates = getWeekDates(currentWeek);
  const today = formatDate(new Date());

  const { data: schedules = [] } = useQuery<any[]>({
    queryKey: ["/api/trainer/schedules"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const { data: members = [] } = useQuery<any[]>({
    queryKey: ["/api/trainer/members"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/trainer/schedules", data);
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/schedules"] }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: any) => {
      const res = await apiRequest("PUT", `/api/trainer/schedules/${id}`, data);
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/schedules"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/trainer/schedules/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/schedules"] }),
  });

  const daySchedules = (schedules || []).filter((s: any) => s.date === selectedDate)
    .sort((a: any, b: any) => a.timeSlot.localeCompare(b.timeSlot));

  const openCreate = () => {
    setEditingSchedule(null);
    setFormMemberId("");
    setFormMemberName("");
    setFormTimeSlot("10:00");
    setFormDuration("60");
    setFormNotes("");
    setShowModal(true);
  };

  const openEdit = (schedule: any) => {
    setEditingSchedule(schedule);
    setFormMemberId(schedule.memberId || "");
    setFormMemberName(schedule.memberName || "");
    setFormTimeSlot(schedule.timeSlot);
    setFormDuration(String(schedule.duration || 60));
    setFormNotes(schedule.notes || "");
    setShowModal(true);
  };

  const selectMember = (member: any) => {
    setFormMemberId(member.id);
    setFormMemberName(member.memberName);
  };

  const handleSave = async () => {
    if (!formTimeSlot) {
      Alert.alert("알림", "시간을 선택해 주세요.");
      return;
    }
    const data = {
      date: selectedDate,
      timeSlot: formTimeSlot,
      memberId: formMemberId || null,
      memberName: formMemberName || null,
      duration: parseInt(formDuration) || 60,
      notes: formNotes || null,
    };
    try {
      if (editingSchedule) {
        await updateMutation.mutateAsync({ id: editingSchedule.id, ...data });
      } else {
        await createMutation.mutateAsync(data);
      }
      setShowModal(false);
    } catch (err) {
      Alert.alert("오류", "저장 중 오류가 발생했어요.");
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert("삭제", "이 스케줄을 삭제할까요?", [
      { text: "닫기", style: "cancel" },
      { text: "삭제", style: "destructive", onPress: () => deleteMutation.mutateAsync(id) },
    ]);
  };

  const openPTLessonForm = (schedule: any) => {
    const memberId = schedule.memberId;
    if (!memberId) {
      const matched = (members || []).find((m: any) => m.memberName === schedule.memberName);
      if (matched) {
        navNavigate("TrainerPtLessonForm", { memberId: matched.id, memberName: schedule.memberName || "회원", scheduleId: schedule.id, scheduleDate: schedule.date, scheduleTime: schedule.timeSlot });
        return;
      }
      Alert.alert("알림", "등록된 회원을 선택한 스케줄에서만 수업일지를 작성할 수 있습니다.");
      return;
    }
    navNavigate("TrainerPtLessonForm", { memberId, memberName: schedule.memberName || "회원", scheduleId: schedule.id, scheduleDate: schedule.date, scheduleTime: schedule.timeSlot });
  };

  const prevWeek = () => {
    const d = new Date(currentWeek);
    d.setDate(d.getDate() - 7);
    setCurrentWeek(d);
  };

  const nextWeek = () => {
    const d = new Date(currentWeek);
    d.setDate(d.getDate() + 7);
    setCurrentWeek(d);
  };

  return (
    <View style={styles.container}>
      <AppHeader
        standalone
        extraRight={
          <Pressable style={styles.addBtn} onPress={openCreate} testID="add-schedule">
            <Ionicons name="add" size={22} color={Colors.white} />
          </Pressable>
        }
      />

      <View style={styles.weekNav}>
        <Pressable onPress={prevWeek} style={styles.navArrow}>
          <Ionicons name="chevron-back" size={20} color={Colors.text} />
        </Pressable>
        <Text style={styles.weekLabel}>
          {weekDates[0].getMonth() + 1}월 {weekDates[0].getDate()}일 - {weekDates[6].getMonth() + 1}월 {weekDates[6].getDate()}일
        </Text>
        <Pressable onPress={nextWeek} style={styles.navArrow}>
          <Ionicons name="chevron-forward" size={20} color={Colors.text} />
        </Pressable>
      </View>

      <View style={styles.weekRow}>
        {weekDates.map((d, i) => {
          const dateStr = formatDate(d);
          const isSelected = dateStr === selectedDate;
          const isToday = dateStr === today;
          const hasSchedule = (schedules || []).some((s: any) => s.date === dateStr);
          return (
            <Pressable key={i} style={[styles.dayCell, isSelected && styles.dayCellSelected]} onPress={() => setSelectedDate(dateStr)}>
              <Text style={[styles.dayLabel, isSelected && styles.dayLabelSelected]}>
                {DAYS_KR[(i + 1) % 7]}
              </Text>
              <Text style={[styles.dayNumber, isSelected && styles.dayNumberSelected, isToday && !isSelected && styles.dayNumberToday]}>
                {d.getDate()}
              </Text>
              {hasSchedule && <View style={[styles.dot, isSelected && styles.dotSelected]} />}
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        style={styles.scheduleList}
        contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 80 : insets.bottom + 80 }}
      >
        {daySchedules.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="calendar-outline" size={32} color={Colors.textMuted} />
            <Text style={styles.emptyText}>예정된 수업이 없어요</Text>
          </View>
        ) : (
          daySchedules.map((schedule: any) => (
            <View key={schedule.id} style={styles.scheduleCard}>
              <Pressable style={styles.scheduleMain} onPress={() => openEdit(schedule)} onLongPress={() => handleDelete(schedule.id)}>
                <View style={styles.scheduleTimeCol}>
                  <Text style={styles.scheduleTime}>{schedule.timeSlot}</Text>
                  <Text style={styles.scheduleDuration}>{schedule.duration || 60}분</Text>
                </View>
                <View style={styles.scheduleInfo}>
                  <Text style={styles.scheduleMember}>{schedule.memberName || "미지정 회원"}</Text>
                  {schedule.notes ? <Text style={styles.scheduleNote} numberOfLines={1}>{schedule.notes}</Text> : null}
                </View>
                <View style={[styles.statusBadge, schedule.status === "completed" && styles.statusCompleted, schedule.status === "cancelled" && styles.statusCancelled]}>
                  <Text style={[styles.statusText, schedule.status === "completed" && styles.statusTextCompleted, schedule.status === "cancelled" && styles.statusTextCancelled]}>
                    {schedule.status === "completed" ? "완료" : schedule.status === "cancelled" ? "취소" : "예정"}
                  </Text>
                </View>
              </Pressable>
              {schedule.status !== "cancelled" && (
                <Pressable
                  style={[styles.lessonBtn, schedule.status === "completed" && styles.lessonBtnCompleted]}
                  onPress={() => openPTLessonForm(schedule)}
                >
                  <Ionicons name={schedule.status === "completed" ? "document-text" : "create"} size={14} color={Colors.white} />
                  <Text style={styles.lessonBtnText}>
                    {schedule.status === "completed" ? "일지 보기" : "수업일지"}
                  </Text>
                </Pressable>
              )}
            </View>
          ))
        )}
      </ScrollView>

      <Modal visible={showModal} animationType="slide" transparent>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingSchedule ? "스케줄 수정" : "스케줄 추가"}</Text>
              <Pressable onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </Pressable>
            </View>

            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>날짜</Text>
              <Text style={styles.dateDisplay}>{selectedDate}</Text>

              <Text style={styles.fieldLabel}>회원 선택</Text>
              {(members || []).length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.memberSelectRow}>
                  {(members || []).map((m: any) => (
                    <Pressable
                      key={m.id}
                      style={[styles.memberChip, formMemberId === m.id && styles.memberChipActive]}
                      onPress={() => selectMember(m)}
                    >
                      <Text style={[styles.memberChipText, formMemberId === m.id && styles.memberChipTextActive]}>
                        {m.memberName}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              ) : (
                <Text style={styles.noMemberText}>등록된 회원이 없어요. 회원 탭에서 먼저 추가해 주세요.</Text>
              )}

              <Text style={styles.fieldLabel}>또는 직접 입력</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="회원 이름"
                placeholderTextColor={Colors.textMuted}
                value={formMemberName}
                onChangeText={(v) => { setFormMemberName(v); setFormMemberId(""); }}
              />

              <Text style={styles.fieldLabel}>시간</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.timeSlotRow}>
                {TIME_SLOTS.map(t => (
                  <Pressable key={t} style={[styles.timeChip, formTimeSlot === t && styles.timeChipSelected]} onPress={() => setFormTimeSlot(t)}>
                    <Text style={[styles.timeChipText, formTimeSlot === t && styles.timeChipTextSelected]}>{t}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              <Text style={styles.fieldLabel}>수업 시간 (분)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="60"
                placeholderTextColor={Colors.textMuted}
                value={formDuration}
                onChangeText={setFormDuration}
                keyboardType="number-pad"
              />

              <Text style={styles.fieldLabel}>메모</Text>
              <TextInput
                style={[styles.modalInput, styles.modalTextarea]}
                placeholder="메모"
                placeholderTextColor={Colors.textMuted}
                value={formNotes}
                onChangeText={setFormNotes}
                multiline
              />

              <Pressable style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>{editingSchedule ? "수정" : "추가"}</Text>
              </Pressable>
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
  weekNav: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 16, paddingVertical: 4 },
  navArrow: { padding: 6 },
  weekLabel: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  weekRow: { flexDirection: "row", paddingHorizontal: 12, paddingVertical: 8, gap: 4 },
  dayCell: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 10 },
  dayCellSelected: { backgroundColor: Colors.primaryLight },
  dayLabel: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.textSecondary, marginBottom: 4 },
  dayLabelSelected: { color: "#C7D2FE" },
  dayNumber: { fontSize: 16, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  dayNumberSelected: { color: Colors.white },
  dayNumberToday: { color: Colors.accent },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: Colors.accent, marginTop: 4 },
  dotSelected: { backgroundColor: Colors.white },
  scheduleList: { flex: 1, paddingHorizontal: 20, paddingTop: 8 },
  emptyCard: { backgroundColor: Colors.card, borderRadius: 14, padding: 32, alignItems: "center", gap: 8, ...iosShadow },
  emptyText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  scheduleCard: {
    backgroundColor: Colors.card, borderRadius: 12,
    marginBottom: 8, ...iosShadow, overflow: "hidden",
  },
  scheduleMain: {
    flexDirection: "row", alignItems: "center", gap: 12, padding: 14,
  },
  scheduleTimeCol: { alignItems: "center", minWidth: 50 },
  scheduleTime: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.primaryLight },
  scheduleDuration: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  scheduleInfo: { flex: 1 },
  scheduleMember: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  scheduleNote: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: "#EEF2FF" },
  statusCompleted: { backgroundColor: "#F0FDF4" },
  statusCancelled: { backgroundColor: "#FEF2F2" },
  statusText: { fontSize: 11, fontFamily: "Pretendard-SemiBold", color: Colors.primaryLight },
  statusTextCompleted: { color: Colors.success },
  statusTextCancelled: { color: Colors.danger },
  lessonBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    backgroundColor: Colors.accent, paddingVertical: 10, marginHorizontal: 14, marginBottom: 10, borderRadius: 8,
  },
  lessonBtnCompleted: { backgroundColor: Colors.info },
  lessonBtnText: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.white },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  modalContent: { backgroundColor: Colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "80%" },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  modalTitle: { fontSize: 17, fontFamily: "Pretendard-Medium", color: Colors.text },
  modalBody: { padding: 16 },
  fieldLabel: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary, marginBottom: 6, marginTop: 12 },
  dateDisplay: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text, padding: 10, backgroundColor: Colors.inputBg, borderRadius: 8 },
  memberSelectRow: { marginBottom: 4 },
  memberChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: Colors.inputBg, marginRight: 6, borderWidth: 1, borderColor: Colors.inputBorder },
  memberChipActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  memberChipText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.text },
  memberChipTextActive: { color: Colors.white },
  noMemberText: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, paddingVertical: 8 },
  modalInput: {
    backgroundColor: Colors.inputBg, borderRadius: 10, borderWidth: 1, borderColor: Colors.inputBorder,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text,
  },
  modalTextarea: { minHeight: 60, textAlignVertical: "top" },
  timeSlotRow: { marginBottom: 4 },
  timeChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: Colors.inputBg, marginRight: 6, borderWidth: 1, borderColor: Colors.inputBorder },
  timeChipSelected: { backgroundColor: Colors.primaryLight, borderColor: Colors.primaryLight },
  timeChipText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.text },
  timeChipTextSelected: { color: Colors.white },
  saveBtn: { backgroundColor: Colors.primaryLight, borderRadius: 12, height: 46, alignItems: "center", justifyContent: "center", marginTop: 20, marginBottom: 20 },
  saveBtnText: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.white },
});
