import { Ionicons } from "@/lib/icons";
import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Platform,
  Image,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { navGoBack } from "@/src/navigation/navigationRef";
import { useQuery } from "@tanstack/react-query";
import Colors, { iosShadow, iosShadowLight } from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import { getQueryFn, apiRequest, queryClient, getApiUrl } from "@/lib/query-client";

export default function EventDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = ((useRoute<any>().params ?? {}) as any);
  const { user } = useAuth();
  const [registering, setRegistering] = useState(false);

  const { data: activeEvents = [] } = useQuery<any[]>({
    queryKey: ["/api/events/active"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const { data: myRegistrations = [] } = useQuery<any[]>({
    queryKey: ["/api/events/my-registrations"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!user,
  });

  const event = activeEvents.find((e: any) => String(e.id) === String(id));
  const registered = myRegistrations.some((r: any) => String(r.eventId) === String(id));
  const full = event ? event.currentParticipants >= event.maxParticipants : false;
  const apiBase = getApiUrl().replace(/\/$/, "");

  const handleRegister = async () => {
    if (!user) {
      Alert.alert("알림", "로그인이 필요합니다.");
      return;
    }
    setRegistering(true);
    try {
      await apiRequest("POST", `/api/events/${id}/register`, { userName: user.name });
      queryClient.invalidateQueries({ queryKey: ["/api/events/active"] });
      queryClient.invalidateQueries({ queryKey: ["/api/events/my-registrations"] });
      Alert.alert("완료", "이벤트에 등록되었습니다!");
    } catch (err: any) {
      Alert.alert("오류", err.message || "등록 실패");
    }
    setRegistering(false);
  };

  const handleCancel = async () => {
    setRegistering(true);
    try {
      await apiRequest("DELETE", `/api/events/${id}/register`);
      queryClient.invalidateQueries({ queryKey: ["/api/events/active"] });
      queryClient.invalidateQueries({ queryKey: ["/api/events/my-registrations"] });
      Alert.alert("완료", "등록을 취소했어요.");
    } catch {
      Alert.alert("오류", "취소 실패");
    }
    setRegistering(false);
  };

  if (!event) {
    return (
      <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 }]}>
        <View style={styles.navBar}>
          <Pressable onPress={() => navGoBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={Colors.text} />
          </Pressable>
          <Text style={styles.navTitle}>이벤트</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.emptyState}>
          <Ionicons name="calendar-outline" size={48} color={Colors.systemGray3} />
          <Text style={styles.emptyText}>이벤트를 찾을 수 없어요</Text>
        </View>
      </View>
    );
  }

  const hasImage = !!event.imageUrl;
  const posterUri = hasImage
    ? event.imageUrl.startsWith("http") ? event.imageUrl : apiBase + event.imageUrl
    : "";

  const participantPercent = event.maxParticipants > 0
    ? Math.round((event.currentParticipants / event.maxParticipants) * 100)
    : 0;

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 }]}>
      <View style={styles.navBar}>
        <Pressable onPress={() => navGoBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.navTitle}>이벤트 상세</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
      >
        {hasImage && (
          Platform.OS === "web" ? (
            <View style={styles.posterWrap}>
              <img src={posterUri} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" } as any} />
            </View>
          ) : (
            <Image source={{ uri: posterUri }} style={styles.posterWrap} resizeMode="cover" />
          )
        )}

        <View style={styles.content}>
          <View style={styles.typeBadge}>
            <Ionicons
              name={event.eventType === "online" ? "videocam" : "location"}
              size={12}
              color={Colors.white}
            />
            <Text style={styles.typeBadgeText}>
              {event.eventType === "online" ? "온라인" : "오프라인"}
            </Text>
          </View>

          <Text style={styles.title}>{event.title}</Text>

          <View style={styles.infoSection}>
            <View style={styles.infoRow}>
              <View style={styles.infoIconWrap}>
                <Ionicons name="calendar-outline" size={18} color={Colors.info} />
              </View>
              <View>
                <Text style={styles.infoLabel}>날짜</Text>
                <Text style={styles.infoValue}>{event.date}</Text>
              </View>
            </View>

            {event.timeSlot && (
              <View style={styles.infoRow}>
                <View style={styles.infoIconWrap}>
                  <Ionicons name="time-outline" size={18} color={Colors.info} />
                </View>
                <View>
                  <Text style={styles.infoLabel}>시간</Text>
                  <Text style={styles.infoValue}>{event.timeSlot}</Text>
                </View>
              </View>
            )}

            {event.location && (
              <View style={styles.infoRow}>
                <View style={styles.infoIconWrap}>
                  <Ionicons name="location-outline" size={18} color={Colors.info} />
                </View>
                <View>
                  <Text style={styles.infoLabel}>장소</Text>
                  <Text style={styles.infoValue}>{event.location}</Text>
                </View>
              </View>
            )}

            {event.eventType === "online" && event.onlineUrl && (
              <View style={styles.infoRow}>
                <View style={styles.infoIconWrap}>
                  <Ionicons name="link-outline" size={18} color={Colors.info} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.infoLabel}>온라인 링크</Text>
                  <Text style={styles.infoValue} numberOfLines={2}>{event.onlineUrl}</Text>
                </View>
              </View>
            )}

            {event.duration && (
              <View style={styles.infoRow}>
                <View style={styles.infoIconWrap}>
                  <Ionicons name="hourglass-outline" size={18} color={Colors.info} />
                </View>
                <View>
                  <Text style={styles.infoLabel}>소요 시간</Text>
                  <Text style={styles.infoValue}>{event.duration}분</Text>
                </View>
              </View>
            )}
          </View>

          <View style={styles.participantCard}>
            <View style={styles.participantHeader}>
              <Text style={styles.participantTitle}>참가 현황</Text>
              <Text style={styles.participantCount}>
                {event.currentParticipants}/{event.maxParticipants}명
              </Text>
            </View>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${Math.min(participantPercent, 100)}%` as any }]} />
            </View>
            {full && (
              <Text style={styles.fullText}>참가 인원이 마감되었습니다</Text>
            )}
          </View>

          {event.price > 0 && (
            <View style={styles.priceCard}>
              <Text style={styles.priceLabel}>참가비</Text>
              <Text style={styles.priceValue}>{event.price.toLocaleString("ko-KR")}원</Text>
            </View>
          )}

          {event.description && (
            <View style={styles.descCard}>
              <Text style={styles.descTitle}>상세 안내</Text>
              <Text style={styles.descText}>{event.description}</Text>
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
        {registered ? (
          <Pressable
            style={styles.cancelBtn}
            onPress={handleCancel}
            disabled={registering}
          >
            {registering ? (
              <ActivityIndicator color={Colors.danger} />
            ) : (
              <Text style={styles.cancelBtnText}>등록 취소</Text>
            )}
          </Pressable>
        ) : (
          <Pressable
            style={[styles.registerBtn, full && { opacity: 0.5 }]}
            onPress={handleRegister}
            disabled={full || registering}
          >
            {registering ? (
              <ActivityIndicator color={Colors.white} />
            ) : (
              <Text style={styles.registerBtnText}>{full ? "마감" : "참가 신청"}</Text>
            )}
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  navBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingVertical: 10,
    backgroundColor: Colors.white,
    ...(Platform.OS === "web" ? { boxShadow: "0px 1px 4px rgba(0,0,0,0.05)" } : { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 }),
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  navTitle: {
    fontSize: 17,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
  },
  scroll: {
    flex: 1,
  },
  posterWrap: {
    width: "100%",
    height: 220,
    backgroundColor: Colors.systemGray6,
  },
  content: {
    padding: 20,
    gap: 16,
  },
  typeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    backgroundColor: Colors.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  typeBadgeText: {
    fontSize: 12,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.white,
  },
  title: {
    fontSize: 24,
    fontFamily: "Pretendard-Medium",
    color: Colors.text,
    lineHeight: 32,
  },
  infoSection: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 16,
    gap: 14,
    ...iosShadow,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  infoIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.info + "12",
    alignItems: "center",
    justifyContent: "center",
  },
  infoLabel: {
    fontSize: 12,
    fontFamily: "Pretendard-Regular",
    color: Colors.textMuted,
  },
  infoValue: {
    fontSize: 15,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
    marginTop: 1,
  },
  participantCard: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 16,
    gap: 10,
    ...iosShadow,
  },
  participantHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  participantTitle: {
    fontSize: 15,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
  },
  participantCount: {
    fontSize: 15,
    fontFamily: "Pretendard-Medium",
    color: Colors.info,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: Colors.systemGray5,
    borderRadius: 3,
    overflow: "hidden",
  },
  progressBarFill: {
    height: 6,
    backgroundColor: Colors.info,
    borderRadius: 3,
  },
  fullText: {
    fontSize: 12,
    fontFamily: "Pretendard-Medium",
    color: Colors.danger,
    textAlign: "center",
  },
  priceCard: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    ...iosShadow,
  },
  priceLabel: {
    fontSize: 15,
    fontFamily: "Pretendard-Medium",
    color: Colors.textSecondary,
  },
  priceValue: {
    fontSize: 20,
    fontFamily: "Pretendard-Medium",
    color: Colors.accent,
  },
  descCard: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 16,
    gap: 8,
    ...iosShadow,
  },
  descTitle: {
    fontSize: 15,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
  },
  descText: {
    fontSize: 14,
    fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: Colors.white,
    ...(Platform.OS === "web" ? { boxShadow: "0px -2px 8px rgba(0,0,0,0.06)" } : { shadowColor: "#000", shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 4 }),
  },
  registerBtn: {
    backgroundColor: Colors.accent,
    borderRadius: 14,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  registerBtnText: {
    fontSize: 16,
    fontFamily: "Pretendard-Medium",
    color: Colors.white,
  },
  cancelBtn: {
    backgroundColor: Colors.systemGray6,
    borderRadius: 14,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtnText: {
    fontSize: 16,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.danger,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: "Pretendard-Medium",
    color: Colors.textMuted,
  },
});
