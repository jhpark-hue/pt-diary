import { Ionicons } from "@/lib/icons";
import React, { useState } from "react";
import {
  StyleSheet, Text, View, ScrollView, Pressable,
  Platform, ActivityIndicator, RefreshControl, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navGoBack } from "@/src/navigation/navigationRef";
import { useQuery, useMutation } from "@tanstack/react-query";
import Colors, { iosShadow } from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import { getQueryFn, apiRequest, queryClient } from "@/lib/query-client";
import { t, locale } from "@/lib/i18n";

type RecoveryItem = {
  name: string;
  detail?: string;
  done: boolean;
  completedAt?: string | null;
};

type RecoverySchedule = {
  id: string;
  trainerId: string;
  memberId: string;
  ptLessonId?: string | null;
  title: string;
  scheduledDate: string;
  items: RecoveryItem[];
  status: "draft" | "assigned" | "completed";
  aiGenerated?: boolean;
  trainerNote?: string | null;
  trainerName?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(locale === "en" ? "en-US" : "ko-KR", {
    year: "numeric", month: "short", day: "numeric",
  });
}

export default function RecoveryScheduleScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data, isLoading, refetch } = useQuery<{ schedules: RecoverySchedule[] } | null>({
    queryKey: ["/api/recovery-schedules"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!user,
  });

  const schedules = data?.schedules ?? [];

  const toggleMutation = useMutation({
    mutationFn: async ({ scheduleId, index, done }: { scheduleId: string; index: number; done: boolean }) => {
      const res = await apiRequest(
        "PUT",
        `/api/recovery-schedules/${scheduleId}/items/${index}`,
        { done },
      );
      return (await res.json()) as { schedule: RecoverySchedule };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recovery-schedules"] });
    },
    onError: () => {
      Alert.alert(t("recovery.error.toggle"));
    },
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{
        paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 + 12,
        paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 20,
      }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />
      }
    >
      <View style={styles.header}>
        <Pressable onPress={() => navGoBack()} style={styles.headerBack} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{t("recovery.title")}</Text>
        <View style={{ width: 22 }} />
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.accent} />
        </View>
      ) : schedules.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="leaf-outline" size={32} color={Colors.textMuted} />
          <Text style={styles.emptyText}>{t("recovery.empty.title")}</Text>
          <Text style={styles.emptySubtext}>{t("recovery.empty.subtitle")}</Text>
        </View>
      ) : (
        schedules.map((schedule) => {
          const items = Array.isArray(schedule.items) ? schedule.items : [];
          const doneCount = items.filter((it) => it.done).length;
          const total = items.length;
          const ratio = total > 0 ? doneCount / total : 0;
          const isCompleted = schedule.status === "completed";
          const isExpanded = expandedId === schedule.id;

          return (
            <View key={schedule.id} style={styles.scheduleCard}>
              <Pressable
                style={styles.cardHeader}
                onPress={() => setExpandedId(isExpanded ? null : schedule.id)}
              >
                <View style={{ flex: 1 }}>
                  <View style={styles.titleRow}>
                    <Text style={styles.scheduleTitle} numberOfLines={2}>{schedule.title}</Text>
                    <View style={[styles.statusPill, isCompleted ? styles.completedPill : styles.assignedPill]}>
                      <Text style={[styles.statusPillText, isCompleted ? styles.completedText : styles.assignedText]}>
                        {isCompleted ? t("recovery.status.completed") : t("recovery.status.assigned")}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.metaRow}>
                    <Ionicons name="calendar-outline" size={13} color={Colors.textMuted} />
                    <Text style={styles.metaText}>{formatDate(schedule.scheduledDate)}</Text>
                    {schedule.trainerName ? (
                      <>
                        <Text style={styles.metaDot}>·</Text>
                        <Ionicons name="person-outline" size={13} color={Colors.textMuted} />
                        <Text style={styles.metaText}>{schedule.trainerName}</Text>
                      </>
                    ) : null}
                  </View>
                </View>
                <Ionicons
                  name={isExpanded ? "chevron-up" : "chevron-down"}
                  size={18}
                  color={Colors.textMuted}
                />
              </Pressable>

              {/* Progress bar */}
              <View style={styles.progressRow}>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${Math.round(ratio * 100)}%` },
                      isCompleted && { backgroundColor: Colors.success },
                    ]}
                  />
                </View>
                <Text style={styles.progressLabel}>
                  {t("recovery.progress", { done: doneCount, total })}
                </Text>
              </View>

              {isCompleted && (
                <View style={styles.allDoneBox}>
                  <Ionicons name="checkmark-circle" size={15} color={Colors.success} />
                  <Text style={styles.allDoneText}>{t("recovery.allDone")}</Text>
                </View>
              )}

              {isExpanded && (
                <View style={styles.itemsWrap}>
                  {items.map((item, index) => (
                    <Pressable
                      key={`${schedule.id}-${index}`}
                      style={styles.itemRow}
                      onPress={() =>
                        toggleMutation.mutate({
                          scheduleId: schedule.id,
                          index,
                          done: !item.done,
                        })
                      }
                      disabled={toggleMutation.isPending}
                    >
                      <View style={[styles.checkbox, item.done && styles.checkboxChecked]}>
                        {item.done && <Ionicons name="checkmark" size={14} color={Colors.white} />}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.itemName, item.done && styles.itemNameDone]}>
                          {item.name}
                        </Text>
                        {item.detail ? (
                          <Text style={[styles.itemDetail, item.done && styles.itemDetailDone]}>
                            {item.detail}
                          </Text>
                        ) : null}
                      </View>
                    </Pressable>
                  ))}

                  {schedule.trainerNote ? (
                    <View style={styles.noteBox}>
                      <View style={styles.noteHeader}>
                        <Ionicons name="chatbubble-ellipses-outline" size={13} color={Colors.info} />
                        <Text style={styles.noteLabel}>{t("recovery.trainerNote")}</Text>
                      </View>
                      <Text style={styles.noteText}>{schedule.trainerNote}</Text>
                    </View>
                  ) : null}
                </View>
              )}
            </View>
          );
        })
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
  centered: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 60 },
  emptyCard: {
    margin: 20, padding: 40, borderRadius: 16, alignItems: "center", gap: 8,
    backgroundColor: Colors.card,
    ...iosShadow,
  },
  emptyText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.textMuted },
  emptySubtext: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, textAlign: "center", lineHeight: 18 },
  scheduleCard: {
    marginHorizontal: 16, marginBottom: 12, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card,
    ...iosShadow,
  },
  cardHeader: {
    flexDirection: "row", alignItems: "flex-start", gap: 10,
  },
  titleRow: {
    flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8,
  },
  scheduleTitle: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text, flex: 1, lineHeight: 21 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  assignedPill: { backgroundColor: Colors.accent + "18" },
  completedPill: { backgroundColor: Colors.success + "18" },
  statusPillText: { fontSize: 11, fontFamily: "Pretendard-SemiBold" },
  assignedText: { color: Colors.accent },
  completedText: { color: Colors.success },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6, flexWrap: "wrap" },
  metaText: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  metaDot: { fontSize: 12, color: Colors.textMuted, marginHorizontal: 2 },
  progressRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  progressTrack: {
    flex: 1, height: 6, borderRadius: 3, backgroundColor: Colors.background, overflow: "hidden",
  },
  progressFill: { height: "100%", borderRadius: 3, backgroundColor: Colors.accent },
  progressLabel: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.textMuted, minWidth: 64, textAlign: "right" },
  allDoneBox: {
    flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10,
    padding: 10, borderRadius: 10, backgroundColor: Colors.success + "10",
  },
  allDoneText: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.success },
  itemsWrap: { marginTop: 14, gap: 10 },
  itemRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  checkbox: {
    width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: Colors.textMuted,
    alignItems: "center", justifyContent: "center", marginTop: 1,
  },
  checkboxChecked: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  itemName: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text, lineHeight: 20 },
  itemNameDone: { color: Colors.textMuted, textDecorationLine: "line-through" },
  itemDetail: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 2, lineHeight: 17 },
  itemDetailDone: { textDecorationLine: "line-through" },
  noteBox: {
    marginTop: 4, padding: 12, borderRadius: 12, backgroundColor: Colors.info + "0D", gap: 4,
  },
  noteHeader: { flexDirection: "row", alignItems: "center", gap: 5 },
  noteLabel: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.info },
  noteText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.text, lineHeight: 19 },
});
