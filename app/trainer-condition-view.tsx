import { Ionicons } from "@/lib/icons";
import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  Pressable,
  Platform,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { navGoBack } from "@/src/navigation/navigationRef";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Colors from "@/constants/colors";
import { getScoreColor, getScoreLabel, getSorenessLabel, getSorenessColor } from "@/lib/helpers";
import type { ConditionCheck } from "@/lib/types";
import ParallaxBackground from "@/components/ParallaxBackground";

interface ConditionRecord {
  id: number;
  record_type: string;
  data: ConditionCheck;
  created_at: string;
}

export default function TrainerConditionViewScreen() {
  const insets = useSafeAreaInsets();
  const params = ((useRoute<any>().params ?? {}) as any);
  const memberId = params.memberId;
  const memberName = params.memberName || "회원";
  const queryClient = useQueryClient();
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const { data, isLoading, isError, refetch } = useQuery<ConditionRecord[]>({
    queryKey: [`/api/trainer/members/${memberId}/condition-checks`],
    enabled: !!memberId,
  });

  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({
      queryKey: [`/api/trainer/members/${memberId}/condition-checks`],
    });
    await refetch();
    setRefreshing(false);
  }, [memberId, queryClient, refetch]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const checks = (data || [])
    .map((record) => ({
      ...record.data,
      recordId: record.id,
      createdAt: record.data.createdAt || new Date(record.created_at).getTime(),
    }))
    .sort((a, b) => b.createdAt - a.createdAt);

  const renderConditionCard = ({ item }: { item: ConditionCheck & { recordId: number } }) => {
    const isExpanded = expandedIds.has(item.id);
    const activeConditions = (item.conditions || []).filter((c) => c.score > 0);
    const activeSoreness = (item.muscleSoreness || []).filter((c) => c.score > 0);

    return (
      <Pressable
        style={styles.card}
        onPress={() => toggleExpand(item.id)}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <Ionicons name="calendar-outline" size={16} color={Colors.accent} />
            <Text style={styles.cardDate}>{item.date}</Text>
            {item.weekNumber > 0 && (
              <View style={styles.weekBadge}>
                <Text style={styles.weekBadgeText}>{item.weekNumber}주차</Text>
              </View>
            )}
          </View>
          <View style={styles.cardHeaderRight}>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>
                {activeConditions.length + activeSoreness.length}항목
              </Text>
            </View>
            <Ionicons
              name={isExpanded ? "chevron-up" : "chevron-down"}
              size={18}
              color={Colors.textMuted}
            />
          </View>
        </View>

        {!isExpanded && activeConditions.length > 0 && (
          <View style={styles.previewRow}>
            {activeConditions.slice(0, 5).map((c, i) => (
              <View
                key={i}
                style={[styles.previewDot, { backgroundColor: getScoreColor(c.score) }]}
              >
                <Text style={styles.previewDotText}>{c.score}</Text>
              </View>
            ))}
            {activeConditions.length > 5 && (
              <Text style={styles.previewMore}>+{activeConditions.length - 5}</Text>
            )}
          </View>
        )}

        {isExpanded && (
          <View style={styles.expandedContent}>
            {activeConditions.length > 0 && (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="pulse-outline" size={14} color={Colors.primary} />
                  <Text style={styles.sectionTitle}>컨디션 체크</Text>
                </View>
                <View style={styles.itemGrid}>
                  {activeConditions.map((c, i) => (
                    <ScoreItem
                      key={i}
                      label={c.label}
                      score={c.score}
                      color={getScoreColor(c.score)}
                      sublabel={getScoreLabel(c.score)}
                    />
                  ))}
                </View>
              </View>
            )}

            {activeSoreness.length > 0 && (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="body-outline" size={14} color={Colors.primary} />
                  <Text style={styles.sectionTitle}>근육통 체크</Text>
                </View>
                <View style={styles.itemGrid}>
                  {activeSoreness.map((c, i) => (
                    <ScoreItem
                      key={i}
                      label={c.label}
                      score={c.score}
                      color={getSorenessColor(c.score)}
                      sublabel={getSorenessLabel(c.score)}
                    />
                  ))}
                </View>
              </View>
            )}

            {activeConditions.length === 0 && activeSoreness.length === 0 && (
              <Text style={styles.noItemsText}>기록된 항목이 없어요</Text>
            )}
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <ParallaxBackground />
      <View
        style={[
          styles.inner,
          { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 },
        ]}
      >
        <View style={styles.header}>
          <Pressable onPress={() => navGoBack()} hitSlop={8}>
            <Ionicons name="arrow-back" size={24} color={Colors.text} />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {memberName} 컨디션 체크
          </Text>
          <View style={{ width: 24 }} />
        </View>

        {isLoading && (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={Colors.accent} />
          </View>
        )}

        {isError && (
          <View style={styles.centerState}>
            <Ionicons name="alert-circle-outline" size={48} color={Colors.danger} />
            <Text style={styles.emptyTitle}>데이터를 불러올 수 없어요</Text>
            <Text style={styles.emptySubtitle}>연결 상태를 확인해 주세요</Text>
            <Pressable style={styles.retryBtn} onPress={() => refetch()}>
              <Text style={styles.retryBtnText}>다시 시도</Text>
            </Pressable>
          </View>
        )}

        {!isLoading && !isError && (
          <FlatList
            data={checks}
            keyExtractor={(item) => item.id}
            renderItem={renderConditionCard}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 20 },
              checks.length === 0 && styles.emptyListContent,
            ]}
            showsVerticalScrollIndicator={false}
            scrollEnabled={checks.length > 0}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={Colors.accent}
                colors={[Colors.accent]}
              />
            }
            ListEmptyComponent={
              <View style={styles.centerState}>
                <Ionicons name="clipboard-outline" size={48} color={Colors.textMuted} />
                <Text style={styles.emptyTitle}>컨디션 체크 기록이 없어요</Text>
                <Text style={styles.emptySubtitle}>
                  회원이 컨디션 체크를 작성하면 여기에 표시돼요
                </Text>
              </View>
            }
          />
        )}
      </View>
    </View>
  );
}

function ScoreItem({
  label,
  score,
  color,
  sublabel,
}: {
  label: string;
  score: number;
  color: string;
  sublabel: string;
}) {
  return (
    <View style={styles.scoreItem}>
      <View style={styles.scoreItemLeft}>
        <View style={[styles.scoreDot, { backgroundColor: color }]}>
          <Text style={styles.scoreDotText}>{score}</Text>
        </View>
        <Text style={styles.scoreItemLabel} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text style={[styles.scoreItemSublabel, { color }]}>{sublabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  inner: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
    backgroundColor: Colors.white,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
    flex: 1,
    textAlign: "center",
    marginHorizontal: 12,
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  emptyListContent: {
    flex: 1,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    overflow: "hidden",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
  },
  cardHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardDate: {
    fontSize: 15,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
  },
  weekBadge: {
    backgroundColor: Colors.primary + "14",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  weekBadgeText: {
    fontSize: 11,
    fontFamily: "Pretendard-Medium",
    color: Colors.primary,
  },
  countBadge: {
    backgroundColor: Colors.accent + "14",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countBadgeText: {
    fontSize: 11,
    fontFamily: "Pretendard-Medium",
    color: Colors.accent,
  },
  previewRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 6,
  },
  previewDot: {
    width: 26,
    height: 26,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
  },
  previewDotText: {
    fontSize: 12,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.white,
  },
  previewMore: {
    fontSize: 12,
    fontFamily: "Pretendard-Medium",
    color: Colors.textMuted,
    marginLeft: 2,
  },
  expandedContent: {
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    padding: 16,
    gap: 16,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.primary,
  },
  itemGrid: {
    gap: 6,
  },
  scoreItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: Colors.inputBg,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  scoreItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  scoreDot: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  scoreDotText: {
    fontSize: 13,
    fontFamily: "Pretendard-Medium",
    color: Colors.white,
  },
  scoreItemLabel: {
    fontSize: 13,
    fontFamily: "Pretendard-Medium",
    color: Colors.text,
    flex: 1,
  },
  scoreItemSublabel: {
    fontSize: 11,
    fontFamily: "Pretendard-Medium",
  },
  noItemsText: {
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: Colors.textMuted,
    textAlign: "center",
    paddingVertical: 12,
  },
  centerState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
    marginTop: 8,
  },
  emptySubtitle: {
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: Colors.textMuted,
    textAlign: "center",
    lineHeight: 20,
  },
  retryBtn: {
    marginTop: 12,
    backgroundColor: Colors.accent,
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  retryBtnText: {
    fontSize: 14,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.white,
  },
});
