import { Ionicons } from "@/lib/icons";
import React, { useState } from "react";
import {
  StyleSheet, Text, View, ScrollView, Platform, Pressable, Alert,
  RefreshControl, ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { navGoBack, navNavigate } from "@/src/navigation/navigationRef";
import { useQuery, useMutation } from "@tanstack/react-query";
import Colors, { iosShadow } from "@/constants/colors";
import { getQueryFn, apiRequest, queryClient } from "@/lib/query-client";

const STATUS_LABELS: Record<string, string> = {
  draft: "임시저장",
  assigned: "배정됨",
  completed: "완료",
};

const STATUS_COLORS: Record<string, string> = {
  draft: Colors.textMuted,
  assigned: Colors.primaryLight,
  completed: Colors.success,
};

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "draft", label: "임시저장" },
  { value: "assigned", label: "배정됨" },
  { value: "completed", label: "완료" },
];

function itemsProgress(items: any[]): { done: number; total: number } {
  const list = Array.isArray(items) ? items : [];
  const done = list.filter((it: any) => it?.done).length;
  return { done, total: list.length };
}

export default function TrainerRecoverySchedulesScreen() {
  const insets = useSafeAreaInsets();
  const params = ((useRoute<any>().params ?? {}) as any);
  const memberId: string | undefined = params.memberId;
  const memberName: string | undefined = params.memberName;

  const [statusFilter, setStatusFilter] = useState<string>("all");

  const queryKey = memberId
    ? [`/api/trainer/recovery-schedules?memberId=${memberId}`]
    : ["/api/trainer/recovery-schedules"];

  const { data, isLoading, refetch, isRefetching } = useQuery<any>({
    queryKey,
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const schedules: any[] = Array.isArray(data?.schedules) ? data.schedules : [];

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/trainer/recovery-schedules/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: ["/api/trainer/recovery-schedules"] });
    },
  });

  const filtered = schedules.filter(
    (s: any) => statusFilter === "all" || s.status === statusFilter
  );

  const handleDelete = (id: string, title: string) => {
    Alert.alert("삭제", `"${title}" 회복 스케줄을 삭제할까요?`, [
      { text: "닫기", style: "cancel" },
      { text: "삭제", style: "destructive", onPress: () => deleteMutation.mutateAsync(id) },
    ]);
  };

  const openForm = (scheduleId?: string, sched?: any) => {
    navNavigate("TrainerRecoveryForm", {
      memberId: sched?.memberId || memberId,
      memberName: sched?.memberName || memberName,
      scheduleId,
    });
  };

  return (
    <View style={styles.flex}>
      <View style={[styles.header, {
        paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 + 8,
      }]}>
        <Pressable onPress={() => navGoBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {memberName ? `${memberName} 회복 스케줄` : "회복 스케줄"}
        </Text>
        {memberId ? (
          <Pressable style={styles.addHeaderBtn} onPress={() => openForm()} testID="add-recovery">
            <Ionicons name="add" size={20} color={Colors.white} />
          </Pressable>
        ) : (
          <View style={{ width: 36 }} />
        )}
      </View>

      <View style={styles.filterRow}>
        {STATUS_FILTERS.map((f) => (
          <Pressable
            key={f.value}
            style={[styles.filterChip, statusFilter === f.value && styles.filterChipActive]}
            onPress={() => setStatusFilter(f.value)}
          >
            <Text style={[styles.filterChipText, statusFilter === f.value && styles.filterChipTextActive]}>
              {f.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primaryLight} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 40 : insets.bottom + 40, paddingTop: 4 }}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={() => refetch()} tintColor={Colors.primaryLight} />
          }
        >
          {filtered.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="leaf-outline" size={32} color={Colors.textMuted} />
              <Text style={styles.emptyText}>회복 스케줄이 없어요</Text>
            </View>
          ) : (
            filtered.map((s: any) => {
              const { done, total } = itemsProgress(s.items);
              return (
                <Pressable
                  key={s.id}
                  style={styles.card}
                  onPress={() => openForm(s.id, s)}
                  onLongPress={() => handleDelete(s.id, s.title)}
                >
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle} numberOfLines={1}>{s.title}</Text>
                      <View style={styles.cardMetaRow}>
                        <Ionicons name="person-outline" size={13} color={Colors.textSecondary} />
                        <Text style={styles.cardMeta}>{s.memberName || "회원"}</Text>
                        <Ionicons name="calendar-outline" size={13} color={Colors.textSecondary} style={{ marginLeft: 8 }} />
                        <Text style={styles.cardMeta}>{s.scheduledDate}</Text>
                      </View>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: (STATUS_COLORS[s.status] || Colors.textMuted) + "22" }]}>
                      <Text style={[styles.statusBadgeText, { color: STATUS_COLORS[s.status] || Colors.textMuted }]}>
                        {STATUS_LABELS[s.status] || s.status}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardBottom}>
                    {s.aiGenerated ? (
                      <View style={styles.aiTag}>
                        <Ionicons name="sparkles-outline" size={12} color={Colors.accent} />
                        <Text style={styles.aiTagText}>AI 생성</Text>
                      </View>
                    ) : <View />}
                    <Text style={styles.progressText}>
                      완료 {done}/{total}
                    </Text>
                  </View>
                </Pressable>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 12, paddingBottom: 12,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  backBtn: { padding: 4, width: 36 },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 17, fontFamily: "Pretendard-Medium", color: Colors.text },
  addHeaderBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.primaryLight,
    alignItems: "center", justifyContent: "center",
  },
  filterRow: {
    flexDirection: "row", gap: 6, paddingHorizontal: 20, paddingVertical: 12,
  },
  filterChip: {
    paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20,
    backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.inputBorder,
  },
  filterChipActive: { backgroundColor: Colors.primaryLight, borderColor: Colors.primaryLight },
  filterChipText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  filterChipTextActive: { color: Colors.white },
  loadingContainer: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyCard: {
    backgroundColor: Colors.card, borderRadius: 14, padding: 32, alignItems: "center", gap: 8,
    marginHorizontal: 20, marginTop: 20, ...iosShadow,
  },
  emptyText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  card: {
    backgroundColor: Colors.card, borderRadius: 12, padding: 14,
    marginHorizontal: 20, marginBottom: 8, gap: 10, ...iosShadow,
  },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  cardTitle: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  cardMetaRow: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 4 },
  cardMeta: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusBadgeText: { fontSize: 11, fontFamily: "Pretendard-SemiBold" },
  cardBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  aiTag: { flexDirection: "row", alignItems: "center", gap: 3 },
  aiTagText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.accent },
  progressText: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary },
});
