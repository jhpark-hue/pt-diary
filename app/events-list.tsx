import { Ionicons } from "@/lib/icons";
import React from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Platform,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navGoBack, navNavigate, navReplace, navCanGoBack } from "@/src/navigation/navigationRef";
import { useQuery } from "@tanstack/react-query";
import Colors, { iosShadow, iosShadowLight } from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import { getQueryFn, getApiUrl } from "@/lib/query-client";

export default function EventsListScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const { data: activeEvents = [] } = useQuery<any[]>({
    queryKey: ["/api/events/active"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const { data: myRegistrations = [] } = useQuery<any[]>({
    queryKey: ["/api/events/my-registrations"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!user,
  });

  const apiBase = getApiUrl().replace(/\/$/, "");

  const isRegistered = (eventId: string) =>
    myRegistrations.some((r: any) => String(r.eventId) === String(eventId));

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const twoWeeksLater = new Date(todayStart.getTime() + 14 * 24 * 60 * 60 * 1000);

  const upcomingEvents = activeEvents.filter((ev: any) => {
    const evDate = new Date(ev.date);
    return evDate >= todayStart && evDate <= twoWeeksLater;
  });

  const laterEvents = activeEvents.filter((ev: any) => {
    const evDate = new Date(ev.date);
    return evDate > twoWeeksLater;
  });

  const renderEventCard = (ev: any) => {
    const hasImage = !!ev.imageUrl;
    const posterUri = hasImage
      ? ev.imageUrl.startsWith("http") ? ev.imageUrl : apiBase + ev.imageUrl
      : "";
    const registered = isRegistered(ev.id);
    const daysUntil = Math.ceil((new Date(ev.date).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    return (
      <Pressable
        key={ev.id}
        style={styles.eventCard}
        onPress={() => navNavigate("EventDetail", { id: ev.id })}
      >
        {hasImage ? (
          Platform.OS === "web" ? (
            <View style={styles.eventImage}>
              <img src={posterUri} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", borderRadius: 12 } as any} />
            </View>
          ) : (
            <Image source={{ uri: posterUri }} style={styles.eventImage} resizeMode="cover" />
          )
        ) : (
          <View style={[styles.eventImage, styles.eventImagePlaceholder]}>
            <Ionicons
              name={ev.eventType === "online" ? "videocam-outline" : "calendar-outline"}
              size={28}
              color={Colors.systemGray3}
            />
          </View>
        )}

        <View style={styles.eventInfo}>
          <View style={styles.eventTopRow}>
            <View style={[styles.eventTypePill, ev.eventType === "online" && { backgroundColor: Colors.info }]}>
              <Text style={styles.eventTypeText}>
                {ev.eventType === "online" ? "온라인" : "오프라인"}
              </Text>
            </View>
            {registered && (
              <View style={styles.registeredPill}>
                <Ionicons name="checkmark-circle" size={12} color={Colors.success} />
                <Text style={styles.registeredText}>등록됨</Text>
              </View>
            )}
          </View>

          <Text style={styles.eventTitle} numberOfLines={2}>{ev.title}</Text>

          <View style={styles.eventMeta}>
            <View style={styles.eventMetaItem}>
              <Ionicons name="calendar-outline" size={13} color={Colors.textMuted} />
              <Text style={styles.eventMetaText}>{ev.date}</Text>
            </View>
            {daysUntil >= 0 && daysUntil <= 14 && (
              <View style={styles.dDayPill}>
                <Text style={styles.dDayText}>
                  {daysUntil === 0 ? "오늘" : `D-${daysUntil}`}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.eventBottom}>
            <Text style={styles.eventParticipants}>
              {ev.currentParticipants}/{ev.maxParticipants}명
            </Text>
            {ev.price > 0 && (
              <Text style={styles.eventPrice}>{ev.price.toLocaleString("ko-KR")}원</Text>
            )}
          </View>
        </View>

        <Ionicons name="chevron-forward" size={18} color={Colors.systemGray3} />
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 }]}>
      <View style={styles.navBar}>
        <Pressable onPress={() => navGoBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.navTitle}>이벤트/수업</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 20 }}
        showsVerticalScrollIndicator={false}
      >
        {activeEvents.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={48} color={Colors.systemGray3} />
            <Text style={styles.emptyText}>현재 진행 중인 이벤트가 없어요</Text>
          </View>
        ) : (
          <>
            {upcomingEvents.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>2주 이내 이벤트</Text>
                {upcomingEvents.map(renderEventCard)}
              </View>
            )}
            {laterEvents.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>이후 이벤트</Text>
                {laterEvents.map(renderEventCard)}
              </View>
            )}
          </>
        )}
      </ScrollView>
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
  section: {
    padding: 20,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Pretendard-Medium",
    color: Colors.text,
    marginBottom: 4,
  },
  eventCard: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 12,
    ...iosShadow,
  },
  eventImage: {
    width: 72,
    height: 72,
    borderRadius: 12,
  },
  eventImagePlaceholder: {
    backgroundColor: Colors.systemGray6,
    alignItems: "center",
    justifyContent: "center",
  },
  eventInfo: {
    flex: 1,
    gap: 4,
  },
  eventTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  eventTypePill: {
    backgroundColor: Colors.primaryLight,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  eventTypeText: {
    fontSize: 10,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.white,
  },
  registeredPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: Colors.success + "14",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  registeredText: {
    fontSize: 10,
    fontFamily: "Pretendard-Medium",
    color: Colors.success,
  },
  eventTitle: {
    fontSize: 15,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
    lineHeight: 20,
  },
  eventMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  eventMetaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  eventMetaText: {
    fontSize: 12,
    fontFamily: "Pretendard-Regular",
    color: Colors.textMuted,
  },
  dDayPill: {
    backgroundColor: Colors.accent + "18",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  dDayText: {
    fontSize: 11,
    fontFamily: "Pretendard-Medium",
    color: Colors.accent,
  },
  eventBottom: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  eventParticipants: {
    fontSize: 12,
    fontFamily: "Pretendard-Medium",
    color: Colors.info,
  },
  eventPrice: {
    fontSize: 13,
    fontFamily: "Pretendard-Medium",
    color: Colors.accent,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 100,
    gap: 12,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: "Pretendard-Medium",
    color: Colors.textMuted,
  },
});
