import { Ionicons } from "@/lib/icons";
import React, { useState } from "react";
import {
  StyleSheet, Text, View, ScrollView, Platform, Pressable, TextInput,
  Alert, KeyboardAvoidingView, FlatList, Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation } from "@tanstack/react-query";
import Colors, { iosShadow, iosShadowLight } from "@/constants/colors";
import { AppHeader } from "@/components/AppHeader";
import { apiRequest, getQueryFn, queryClient } from "@/lib/query-client";
import type { Revenue } from "@/types/workout";

const CATEGORIES = [
  { key: "pt", label: "PT 수업", icon: "fitness" as const },
  { key: "group", label: "그룹 수업", icon: "people" as const },
  { key: "event", label: "이벤트", icon: "calendar" as const },
  { key: "other", label: "기타", icon: "ellipsis-horizontal" as const },
];

function formatCurrency(amount: number) {
  return amount.toLocaleString("ko-KR") + "원";
}

function getToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getMonthKey(dateStr: string) {
  return dateStr.substring(0, 7);
}

export default function RevenueScreen() {
  const insets = useSafeAreaInsets();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(getToday());
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("pt");
  const [memberName, setMemberName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(getMonthKey(getToday()));

  const { data: revenues = [], isLoading } = useQuery<Revenue[]>({
    queryKey: ["/api/trainer/revenues"],
    queryFn: getQueryFn({ on401: "throw" }),
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/trainer/revenues", data);
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/revenues"] }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await apiRequest("PUT", `/api/trainer/revenues/${id}`, data);
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/revenues"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/trainer/revenues/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/revenues"] }),
  });

  const resetForm = () => {
    setDate(getToday());
    setAmount("");
    setCategory("pt");
    setMemberName("");
    setDescription("");
    setEditingId(null);
  };

  const handleSubmit = async () => {
    if (!amount.trim() || isNaN(Number(amount))) {
      Alert.alert("알림", "금액을 올바르게 입력해 주세요.");
      return;
    }
    const payload = {
      date,
      amount: parseInt(amount),
      category,
      memberName: memberName.trim() || null,
      description: description.trim() || null,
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

  const handleEdit = (rev: Revenue) => {
    setEditingId(rev.id);
    setDate(rev.date);
    setAmount(String(rev.amount));
    setCategory(rev.category);
    setMemberName(rev.memberName || "");
    setDescription(rev.description || "");
    setShowForm(true);
  };

  const handleDelete = (id: string) => {
    if (Platform.OS === "web") {
      if (window.confirm("이 매출 기록을 삭제할까요?")) {
        deleteMutation.mutate(id);
      }
    } else {
      Alert.alert("삭제", "이 매출 기록을 삭제할까요?", [
        { text: "닫기", style: "cancel" },
        { text: "삭제", style: "destructive", onPress: () => deleteMutation.mutate(id) },
      ]);
    }
  };

  const months = Array.from(new Set(revenues.map((r) => getMonthKey(r.date)))).sort().reverse();
  if (!months.includes(selectedMonth)) {
    months.unshift(selectedMonth);
  }

  const filteredRevenues = revenues
    .filter((r) => getMonthKey(r.date) === selectedMonth)
    .sort((a, b) => b.date.localeCompare(a.date));

  const monthTotal = filteredRevenues.reduce((sum, r) => sum + r.amount, 0);
  const categoryTotals = CATEGORIES.map((cat) => ({
    ...cat,
    total: filteredRevenues.filter((r) => r.category === cat.key).reduce((sum, r) => sum + r.amount, 0),
  }));

  const getCategoryLabel = (key: string) =>
    CATEGORIES.find((c) => c.key === key)?.label || key;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <AppHeader
        standalone
        extraRight={
          <Pressable
            style={styles.addBtn}
            onPress={() => { resetForm(); setShowForm(true); }}
            testID="add-revenue"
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

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.monthScroll} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
          {months.map((m) => (
            <Pressable
              key={m}
              style={[styles.monthPill, selectedMonth === m && styles.monthPillActive]}
              onPress={() => setSelectedMonth(m)}
            >
              <Text style={[styles.monthPillText, selectedMonth === m && styles.monthPillTextActive]}>
                {m.replace("-", "년 ")}월
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>이번 달 총 매출</Text>
          <Text style={styles.summaryAmount}>{formatCurrency(monthTotal)}</Text>
          <View style={styles.categoryBreakdown}>
            {categoryTotals.map((cat) => (
              <View key={cat.key} style={styles.catItem}>
                <View style={styles.catIconBox}>
                  <Ionicons name={cat.icon} size={14} color={Colors.primaryLight} />
                </View>
                <Text style={styles.catLabel}>{cat.label}</Text>
                <Text style={styles.catAmount}>{formatCurrency(cat.total)}</Text>
              </View>
            ))}
          </View>
        </View>

        <Text style={styles.sectionTitle}>매출 내역</Text>
        {filteredRevenues.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={32} color={Colors.textMuted} />
            <Text style={styles.emptyText}>이 달의 매출 기록이 없어요</Text>
          </View>
        ) : (
          filteredRevenues.map((rev) => (
            <View key={rev.id} style={styles.revenueItem}>
              <View style={styles.revLeft}>
                <Text style={styles.revDate}>{rev.date}</Text>
                <Text style={styles.revCategory}>{getCategoryLabel(rev.category)}</Text>
                {rev.memberName && <Text style={styles.revMember}>{rev.memberName}</Text>}
                {rev.description && <Text style={styles.revDesc}>{rev.description}</Text>}
              </View>
              <View style={styles.revRight}>
                <Text style={styles.revAmount}>{formatCurrency(rev.amount)}</Text>
                <View style={styles.revActions}>
                  <Pressable onPress={() => handleEdit(rev)} hitSlop={8}>
                    <Ionicons name="create-outline" size={16} color={Colors.primaryLight} />
                  </Pressable>
                  <Pressable onPress={() => handleDelete(rev.id)} hitSlop={8}>
                    <Ionicons name="trash-outline" size={16} color={Colors.danger} />
                  </Pressable>
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Modal visible={showForm} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingId ? "매출 수정" : "매출 등록"}</Text>
              <Pressable onPress={() => { setShowForm(false); resetForm(); }}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </Pressable>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.formLabel}>날짜</Text>
              <TextInput
                style={styles.formInput}
                value={date}
                onChangeText={setDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={Colors.textMuted}
              />

              <Text style={styles.formLabel}>금액 (원)</Text>
              <TextInput
                style={styles.formInput}
                value={amount}
                onChangeText={setAmount}
                placeholder="예: 50000"
                placeholderTextColor={Colors.textMuted}
                keyboardType="numeric"
              />

              <Text style={styles.formLabel}>카테고리</Text>
              <View style={styles.catRow}>
                {CATEGORIES.map((cat) => (
                  <Pressable
                    key={cat.key}
                    style={[styles.catPill, category === cat.key && styles.catPillActive]}
                    onPress={() => setCategory(cat.key)}
                  >
                    <Ionicons name={cat.icon} size={14} color={category === cat.key ? Colors.white : Colors.textSecondary} />
                    <Text style={[styles.catPillText, category === cat.key && styles.catPillTextActive]}>{cat.label}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.formLabel}>회원명 (선택)</Text>
              <TextInput
                style={styles.formInput}
                value={memberName}
                onChangeText={setMemberName}
                placeholder="회원 이름"
                placeholderTextColor={Colors.textMuted}
              />

              <Text style={styles.formLabel}>메모 (선택)</Text>
              <TextInput
                style={[styles.formInput, { minHeight: 60, textAlignVertical: "top" }]}
                value={description}
                onChangeText={setDescription}
                placeholder="메모"
                placeholderTextColor={Colors.textMuted}
                multiline
              />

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
    </KeyboardAvoidingView>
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
  monthScroll: { marginBottom: 16 },
  monthPill: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  monthPillActive: { backgroundColor: Colors.primaryLight, borderColor: Colors.primaryLight },
  monthPillText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  monthPillTextActive: { color: Colors.white },
  summaryCard: {
    marginHorizontal: 20, padding: 20, borderRadius: 16,
    backgroundColor: Colors.primary, marginBottom: 20,
  },
  summaryLabel: { fontSize: 13, fontFamily: "Pretendard-Medium", color: "rgba(255,255,255,0.7)" },
  summaryAmount: { fontSize: 28, fontFamily: "Pretendard-Medium", color: Colors.white, marginTop: 4 },
  categoryBreakdown: {
    marginTop: 16, flexDirection: "row", flexWrap: "wrap", gap: 8,
  },
  catItem: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 6, minWidth: "45%",
  },
  catIconBox: {
    width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center", justifyContent: "center",
  },
  catLabel: { fontSize: 11, fontFamily: "Pretendard-Medium", color: "rgba(255,255,255,0.8)", flex: 1 },
  catAmount: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.white },
  sectionTitle: {
    fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text,
    paddingHorizontal: 20, marginBottom: 12,
  },
  emptyState: {
    alignItems: "center", paddingVertical: 40, gap: 8,
  },
  emptyText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  revenueItem: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start",
    marginHorizontal: 20, padding: 14, borderRadius: 12,
    backgroundColor: Colors.card,
    ...iosShadow,
    marginBottom: 8,
  },
  revLeft: { flex: 1 },
  revDate: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textMuted },
  revCategory: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text, marginTop: 2 },
  revMember: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 2 },
  revDesc: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 2 },
  revRight: { alignItems: "flex-end", gap: 8 },
  revAmount: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.accent },
  revActions: { flexDirection: "row", gap: 12 },
  modalOverlay: {
    flex: 1, backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: Colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, maxHeight: "85%",
  },
  modalHeader: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    marginBottom: 20,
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
  catRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  catPill: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
    backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.inputBorder,
  },
  catPillActive: { backgroundColor: Colors.primaryLight, borderColor: Colors.primaryLight },
  catPillText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  catPillTextActive: { color: Colors.white },
  submitBtn: {
    backgroundColor: Colors.accent, borderRadius: 12, height: 48,
    alignItems: "center", justifyContent: "center", marginTop: 20, marginBottom: 20,
  },
  submitBtnText: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.white },
});
