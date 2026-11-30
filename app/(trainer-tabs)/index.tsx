import { Ionicons } from "@/lib/icons";
import React from "react";
import { StyleSheet, Text, View, ScrollView, Platform, Pressable, Alert, Image } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation } from "@tanstack/react-query";
import { navNavigate } from "@/src/navigation/navigationRef";
import Colors, { iosShadow, iosShadowLight } from "@/constants/colors";
import { AppHeader } from "@/components/AppHeader";
import { useTrainerAuth } from "@/lib/trainer-auth-context";
import { getQueryFn, apiRequest, queryClient } from "@/lib/query-client";

export default function TrainerDashboard() {
  const insets = useSafeAreaInsets();
  const { trainer } = useTrainerAuth();

  const { data: members = [] } = useQuery<any[]>({
    queryKey: ["/api/trainer/members"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const { data: schedules = [] } = useQuery<any[]>({
    queryKey: ["/api/trainer/schedules"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const { data: videos = [] } = useQuery<any[]>({
    queryKey: ["/api/trainer/videos"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const { data: routines = [] } = useQuery<any[]>({
    queryKey: ["/api/trainer/routines"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const { data: routineStats } = useQuery<{ routines: any[]; totalUsage: number }>({
    queryKey: ["/api/trainer/routine-stats"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const { data: exerciseGuides = [] } = useQuery<any[]>({
    queryKey: ["/api/trainer/exercise-guides"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const { data: videoFeedback = [] } = useQuery<any[]>({
    queryKey: ["/api/trainer/video-feedback"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const { data: connectRequests = [] } = useQuery<any[]>({
    queryKey: ["/api/trainer/connect-requests"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const pendingConnectRequests = (connectRequests || []).filter((r: any) => r.status === "pending");

  const connectRequestMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await apiRequest("PUT", `/api/trainer/connect-requests/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trainer/connect-requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/trainer/members"] });
    },
  });

  const pendingFeedback = (videoFeedback || []).filter((v: any) => v.status === "pending");

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/trainer/routines/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/routines"] }),
  });

  const today = new Date().toISOString().split("T")[0];
  const todaySchedules = (schedules || []).filter((s: any) => s.date === today);

  const handleDeleteRoutine = (id: string, title: string) => {
    Alert.alert("삭제", `"${title}" 루틴을 삭제할까요?`, [
      { text: "닫기", style: "cancel" },
      { text: "삭제", style: "destructive", onPress: () => deleteMutation.mutateAsync(id) },
    ]);
  };

  return (
    <View style={{ flex: 1 }}>
      <AppHeader standalone />
      <ScrollView
        style={styles.container}
        contentContainerStyle={{
          paddingBottom: Platform.OS === "web" ? 34 + 80 : insets.bottom + 80,
          paddingHorizontal: 0,
        }}
      >

      <View style={styles.statsRow}>
        <View style={[styles.statCard, { backgroundColor: "#EEF2FF" }]}>
          <Ionicons name="people-outline" size={22} color={Colors.primaryLight} />
          <Text style={styles.statNumber}>{(members || []).length}</Text>
          <Text style={styles.statLabel}>회원</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: "#FFF7ED" }]}>
          <Ionicons name="calendar-outline" size={22} color={Colors.accent} />
          <Text style={styles.statNumber}>{todaySchedules.length}</Text>
          <Text style={styles.statLabel}>오늘 수업</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: "#F0FDF4" }]}>
          <Ionicons name="videocam-outline" size={22} color={Colors.success} />
          <Text style={styles.statNumber}>{(videos || []).length}</Text>
          <Text style={styles.statLabel}>영상</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: "#FDF2F8" }]}>
          <Ionicons name="barbell-outline" size={22} color="#EC4899" />
          <Text style={styles.statNumber}>{(routines || []).length}</Text>
          <Text style={styles.statLabel}>루틴</Text>
        </View>
      </View>

      {pendingConnectRequests.length > 0 && (
        <View style={styles.section}>
          <View style={styles.connectRequestHeader}>
            <Text style={styles.sectionTitle}>연결 요청</Text>
            <View style={styles.connectBadge}>
              <Text style={styles.connectBadgeText}>{pendingConnectRequests.length}</Text>
            </View>
          </View>
          {pendingConnectRequests.map((req: any) => (
            <View key={req.id} style={styles.connectRequestCard}>
              <View style={styles.connectRequestInfo}>
                {req.profile_image ? (
                  <Image source={{ uri: req.profile_image }} style={styles.connectAvatar} />
                ) : (
                  <View style={styles.connectAvatarPlaceholder}>
                    <Ionicons name="person" size={18} color={Colors.white} />
                  </View>
                )}
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.connectName}>{req.user_name}</Text>
                  <Text style={styles.connectEmail}>{req.user_email}</Text>
                  {req.message ? <Text style={styles.connectMessage} numberOfLines={2}>{req.message}</Text> : null}
                </View>
              </View>
              <View style={styles.connectActions}>
                <Pressable
                  style={styles.connectAcceptBtn}
                  onPress={() => {
                    Alert.alert("수락", `${req.user_name} 회원의 연결 요청을 수락할까요?`, [
                      { text: "닫기", style: "cancel" },
                      {
                        text: "수락",
                        onPress: () => connectRequestMutation.mutate({ id: req.id, status: "accepted" }),
                      },
                    ]);
                  }}
                  disabled={connectRequestMutation.isPending}
                >
                  <Ionicons name="checkmark" size={18} color={Colors.white} />
                </Pressable>
                <Pressable
                  style={styles.connectRejectBtn}
                  onPress={() => {
                    Alert.alert("거절", `${req.user_name} 회원의 연결 요청을 거절할까요?`, [
                      { text: "닫기", style: "cancel" },
                      {
                        text: "거절",
                        style: "destructive",
                        onPress: () => connectRequestMutation.mutate({ id: req.id, status: "rejected" }),
                      },
                    ]);
                  }}
                  disabled={connectRequestMutation.isPending}
                >
                  <Ionicons name="close" size={18} color={Colors.white} />
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      )}

      <Pressable
        style={styles.guideShortcut}
        onPress={() => navNavigate("TrainerExerciseGuide")}
      >
        <View style={styles.guideShortcutIcon}>
          <Ionicons name="fitness-outline" size={20} color={Colors.primaryLight} />
        </View>
        <View style={styles.guideShortcutInfo}>
          <Text style={styles.guideShortcutTitle}>운동기구 가이드</Text>
          <Text style={styles.guideShortcutDesc}>
            {(exerciseGuides || []).length > 0
              ? `${(exerciseGuides || []).length}개 가이드 등록됨`
              : "운동기구별 영상 가이드를 등록하세요"}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
      </Pressable>

      <Pressable
        style={styles.guideShortcut}
        onPress={() => navNavigate("TrainerPostureCapture")}
      >
        <View style={[styles.guideShortcutIcon, { backgroundColor: "#FEF3C7" }]}>
          <Ionicons name="camera-outline" size={20} color="#D97706" />
        </View>
        <View style={styles.guideShortcutInfo}>
          <Text style={styles.guideShortcutTitle}>자세 촬영·피드백</Text>
          <Text style={styles.guideShortcutDesc}>PT 수업 중 회원 자세를 촬영하세요</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
      </Pressable>

      <Pressable
        style={styles.guideShortcut}
        onPress={() => navNavigate("TrainerRecoverySchedules")}
      >
        <View style={[styles.guideShortcutIcon, { backgroundColor: "#F0FDF4" }]}>
          <Ionicons name="leaf-outline" size={20} color={Colors.success} />
        </View>
        <View style={styles.guideShortcutInfo}>
          <Text style={styles.guideShortcutTitle}>회복 스케줄</Text>
          <Text style={styles.guideShortcutDesc}>AI로 회원 회복 스케줄을 만들고 배정하세요</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
      </Pressable>

      <Pressable
        style={styles.guideShortcut}
        onPress={() => navNavigate("TrainerVideoFeedback")}
      >
        <View style={[styles.guideShortcutIcon, { backgroundColor: "#FFF7ED" }]}>
          <Ionicons name="videocam-outline" size={20} color={Colors.accent} />
        </View>
        <View style={styles.guideShortcutInfo}>
          <Text style={styles.guideShortcutTitle}>자세 피드백 요청</Text>
          <Text style={styles.guideShortcutDesc}>
            {pendingFeedback.length > 0
              ? `${pendingFeedback.length}건 대기중`
              : "회원 영상 피드백 관리"}
          </Text>
        </View>
        {pendingFeedback.length > 0 && (
          <View style={styles.feedbackBadge}>
            <Text style={styles.feedbackBadgeText}>{pendingFeedback.length}</Text>
          </View>
        )}
        <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
      </Pressable>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>오늘의 스케줄</Text>
        {todaySchedules.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="calendar-outline" size={28} color={Colors.textMuted} />
            <Text style={styles.emptyText}>오늘 예정된 수업이 없어요</Text>
          </View>
        ) : (
          todaySchedules.map((schedule: any) => (
            <View key={schedule.id} style={styles.scheduleCard}>
              <View style={styles.scheduleTime}>
                <Ionicons name="time-outline" size={16} color={Colors.primaryLight} />
                <Text style={styles.scheduleTimeText}>{schedule.timeSlot}</Text>
              </View>
              <Text style={styles.scheduleMember}>
                {schedule.memberName || "미지정"}
              </Text>
              {schedule.notes ? (
                <Text style={styles.scheduleNote} numberOfLines={1}>{schedule.notes}</Text>
              ) : null}
            </View>
          ))
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>최근 회원</Text>
        {(members || []).length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="people-outline" size={28} color={Colors.textMuted} />
            <Text style={styles.emptyText}>등록된 회원이 없어요</Text>
          </View>
        ) : (
          (members || []).slice(0, 5).map((member: any) => (
            <View key={member.id} style={styles.memberCard}>
              <View style={styles.memberAvatar}>
                <Text style={styles.memberAvatarText}>
                  {member.memberName?.charAt(0) || "?"}
                </Text>
              </View>
              <View style={styles.memberInfo}>
                <Text style={styles.memberName}>{member.memberName}</Text>
                {member.memberPhone ? (
                  <Text style={styles.memberPhone}>{member.memberPhone}</Text>
                ) : null}
              </View>
            </View>
          ))
        )}
      </View>

      {routineStats && routineStats.totalUsage > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>루틴 사용 통계</Text>
          <View style={styles.usageStatsCard}>
            <View style={styles.usageStatRow}>
              <Ionicons name="analytics-outline" size={18} color={Colors.accent} />
              <Text style={styles.usageStatLabel}>전체 사용 횟수</Text>
              <Text style={styles.usageStatValue}>{routineStats.totalUsage}회</Text>
            </View>
            {routineStats.routines.filter((r: any) => parseInt(r.total_usage) > 0).slice(0, 5).map((r: any) => (
              <View key={r.id} style={styles.usageStatRow}>
                <Ionicons name="barbell-outline" size={16} color={Colors.primaryLight} />
                <Text style={[styles.usageStatLabel, { flex: 1 }]} numberOfLines={1}>{r.title}</Text>
                <Text style={styles.usageStatValue}>{r.total_usage}회 · {r.unique_users}명</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <View style={styles.section}>
        <View style={styles.routineHeader}>
          <Text style={styles.sectionTitle}>추천 루틴</Text>
          <Pressable style={styles.routineAddBtn} onPress={() => navNavigate("TrainerRoutineForm")} testID="add-routine">
            <Ionicons name="add" size={18} color={Colors.white} />
            <Text style={styles.routineAddBtnText}>새 루틴</Text>
          </Pressable>
        </View>
        {(routines || []).length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="barbell-outline" size={28} color={Colors.textMuted} />
            <Text style={styles.emptyText}>등록된 루틴이 없어요</Text>
          </View>
        ) : (
          (routines || []).map((routine: any) => {
            const exercises = Array.isArray(routine.exercises) ? routine.exercises : [];
            const exCount = exercises.length;
            const matchedGuides = exercises
              .map((ex: any) => (exerciseGuides || []).find((g: any) =>
                g.exerciseName.toLowerCase() === (ex.name || "").toLowerCase()
              ))
              .filter(Boolean);
            return (
              <View key={routine.id} style={styles.routineCard}>
                <Pressable
                  style={styles.routineMain}
                  onPress={() => navNavigate("TrainerRoutineForm", { id: routine.id })}
                  onLongPress={() => handleDeleteRoutine(routine.id, routine.title)}
                >
                  <View style={styles.routineIcon}>
                    <Ionicons name="barbell-outline" size={20} color={Colors.primaryLight} />
                  </View>
                  <View style={styles.routineInfo}>
                    <Text style={styles.routineName}>{routine.title}</Text>
                    <Text style={styles.routineDetail}>{exCount}개 운동{routine.description ? ` · ${routine.description}` : ""}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
                </Pressable>
                {matchedGuides.length > 0 && (
                  <View style={styles.routineGuides}>
                    {matchedGuides.map((guide: any) => (
                      <Pressable
                        key={guide.id}
                        style={styles.guideChip}
                        onPress={() => navNavigate("ExerciseVideoViewer", { name: guide.exerciseName, videoUrl: guide.videoUrl, description: guide.description || "", targetMuscles: guide.targetMuscles || "", equipmentType: guide.equipmentType, routineId: guide.id || "" })}
                      >
                        <Ionicons name="play-circle-outline" size={14} color={Colors.success} />
                        <Text style={styles.guideChipText} numberOfLines={1}>{guide.exerciseName}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 20, marginBottom: 16 },
  greeting: { fontSize: 22, fontFamily: "Pretendard-Medium", color: Colors.text },
  subtitle: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 2 },
  statsRow: { flexDirection: "row", paddingHorizontal: 16, gap: 8, marginBottom: 20 },
  statCard: {
    flex: 1, borderRadius: 14, padding: 12, alignItems: "center", gap: 4,
  },
  statNumber: { fontSize: 20, fontFamily: "Pretendard-Medium", color: Colors.text },
  statLabel: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  section: { paddingHorizontal: 20, marginBottom: 20 },
  sectionTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 10 },
  emptyCard: {
    backgroundColor: Colors.card, borderRadius: 14, padding: 24,
    alignItems: "center", gap: 8,
    ...iosShadow,
  },
  emptyText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  scheduleCard: {
    backgroundColor: Colors.card, borderRadius: 12, padding: 14,
    marginBottom: 8,
    ...iosShadow,
  },
  scheduleTime: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
  scheduleTimeText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.primaryLight },
  scheduleMember: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text },
  scheduleNote: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 2 },
  memberCard: {
    backgroundColor: Colors.card, borderRadius: 12, padding: 12,
    flexDirection: "row", alignItems: "center", gap: 12,
    marginBottom: 8,
    ...iosShadow,
  },
  memberAvatar: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center",
  },
  memberAvatarText: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.white },
  memberInfo: { flex: 1 },
  memberName: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  memberPhone: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary },
  routineHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  routineAddBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, backgroundColor: Colors.primaryLight,
  },
  routineAddBtnText: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.white },
  routineCard: {
    backgroundColor: Colors.card, borderRadius: 12,
    marginBottom: 8, overflow: "hidden",
    ...iosShadow,
  },
  routineMain: {
    flexDirection: "row", alignItems: "center", gap: 12, padding: 12,
  },
  routineIcon: {
    width: 40, height: 40, borderRadius: 10, backgroundColor: "#EEF2FF",
    alignItems: "center", justifyContent: "center",
  },
  routineInfo: { flex: 1 },
  routineName: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  routineDetail: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 1 },
  routineGuides: {
    flexDirection: "row", flexWrap: "wrap", gap: 6,
    paddingHorizontal: 12, paddingBottom: 10, paddingTop: 0,
  },
  guideChip: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6,
    backgroundColor: "#F0FDF4",
  },
  guideChipText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.success, maxWidth: 100 },
  guideShortcut: {
    flexDirection: "row", alignItems: "center", gap: 12,
    marginHorizontal: 20, marginBottom: 20, padding: 14,
    backgroundColor: Colors.card, borderRadius: 14,
    ...iosShadow,
  },
  guideShortcutIcon: {
    width: 42, height: 42, borderRadius: 12, backgroundColor: "#EEF2FF",
    alignItems: "center", justifyContent: "center",
  },
  guideShortcutInfo: { flex: 1 },
  guideShortcutTitle: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  guideShortcutDesc: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 2 },
  usageStatsCard: {
    backgroundColor: Colors.card, borderRadius: 12, padding: 14,
    gap: 10,
    ...iosShadow,
  },
  usageStatRow: {
    flexDirection: "row", alignItems: "center", gap: 8,
  },
  usageStatLabel: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.text },
  usageStatValue: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.accent, marginLeft: "auto" },
  feedbackBadge: {
    backgroundColor: Colors.accent, borderRadius: 10,
    width: 22, height: 22, alignItems: "center", justifyContent: "center", marginRight: 4,
  },
  feedbackBadgeText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.white },
  connectRequestHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  connectBadge: {
    backgroundColor: Colors.danger,
    borderRadius: 10,
    minWidth: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  connectBadgeText: {
    fontSize: 11,
    fontFamily: "Pretendard-Medium",
    color: Colors.white,
  },
  connectRequestCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    ...iosShadow,
  },
  connectRequestInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 10,
  },
  connectAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: Colors.primaryLight,
  },
  connectAvatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  connectName: {
    fontSize: 15,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
  },
  connectEmail: {
    fontSize: 12,
    fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary,
  },
  connectMessage: {
    fontSize: 12,
    fontFamily: "Pretendard-Regular",
    color: Colors.textMuted,
    marginTop: 2,
  },
  connectActions: {
    flexDirection: "row",
    gap: 8,
    justifyContent: "flex-end",
  },
  connectAcceptBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.success,
    alignItems: "center",
    justifyContent: "center",
  },
  connectRejectBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.danger || "#EF4444",
    alignItems: "center",
    justifyContent: "center",
  },
});
