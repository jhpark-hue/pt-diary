import { Ionicons, MaterialCommunityIcons } from "@/lib/icons";
import React, { useCallback, useState, useMemo, memo } from "react";
import {
  StyleSheet, Text, View, FlatList, Pressable,
  Platform, Alert, RefreshControl, Modal, TouchableOpacity,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { navGoBack, navNavigate } from "@/src/navigation/navigationRef";
import { hapticLight, hapticMedium, hapticSuccess } from "@/lib/haptics";
import Colors, { iosShadow } from "@/constants/colors";
import { AppHeader } from "@/components/AppHeader";
import ParallaxBackground from "@/components/ParallaxBackground";
import { getConditionChecks, deleteConditionCheck } from "@/lib/storage";
import type { ConditionCheck } from "@/lib/types";
import { getConditionLevel, getSorenessLevel } from "@/lib/helpers";

const PAGE_SIZE = 10;
const TODAY = new Date().toISOString().slice(0, 10);
const DAY_KO = ["일", "월", "화", "수", "목", "금", "토"];
const isWeb = Platform.OS === "web";

type DateRange = { start: string | null; end: string | null };

function toDateStr(y: number, m: number, d: number) {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
function formatGroupDate(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dow = new Date(y, m - 1, d).getDay();
  return { display: `${m}/${d} (${DAY_KO[dow]})`, isToday: dateStr === TODAY };
}
function shortDate(dateStr: string) {
  const [, m, d] = dateStr.split("-").map(Number);
  return `${m}/${d}`;
}
function formatRangeLabel(range: DateRange): string {
  if (!range.start) return "전체";
  if (!range.end || range.start === range.end) return shortDate(range.start);
  return `${shortDate(range.start)} ~ ${shortDate(range.end)}`;
}

type ListItem =
  | { type: "header"; date: string }
  | { type: "card"; item: ConditionCheck };

/* ─── 캘린더 모달 ─── */
function CalendarModal({
  visible, appliedRange, markedDates, onApply, onClear, onClose,
}: {
  visible: boolean;
  appliedRange: DateRange;
  markedDates: Set<string>;
  onApply: (range: DateRange) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const now = new Date();

  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth() + 1);
  const [localRange, setLocalRange] = useState<DateRange>(appliedRange);
  const [lastVisible, setLastVisible] = useState(false);
  if (visible && !lastVisible) { setLocalRange(appliedRange); setLastVisible(true); }
  if (!visible && lastVisible) setLastVisible(false);

  const prevMonth = () => {
    if (viewMonth === 1) { setViewYear((y) => y - 1); setViewMonth(12); }
    else setViewMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 12) { setViewYear((y) => y + 1); setViewMonth(1); }
    else setViewMonth((m) => m + 1);
  };

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth - 1, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const result: (number | null)[] = Array(firstDay).fill(null);
    for (let d = 1; d <= daysInMonth; d++) result.push(d);
    while (result.length % 7 !== 0) result.push(null);
    return result;
  }, [viewYear, viewMonth]);

  const handleDayPress = (dateStr: string) => {
    hapticLight();
    if (!localRange.start || (localRange.start && localRange.end)) {
      setLocalRange({ start: dateStr, end: null });
    } else {
      if (dateStr === localRange.start) setLocalRange({ start: dateStr, end: dateStr });
      else if (dateStr > localRange.start) setLocalRange({ start: localRange.start, end: dateStr });
      else setLocalRange({ start: dateStr, end: null });
    }
  };

  const isInRange = (d: string) => !!(localRange.start && localRange.end && d > localRange.start && d < localRange.end);
  const isStart = (d: string) => d === localRange.start;
  const isEnd = (d: string) => d === localRange.end;
  const isStartOrEnd = (d: string) => isStart(d) || isEnd(d);

  const calWidth = Math.min(width - 48, 360);
  const cellSize = Math.floor((calWidth - 32) / 7);
  const hasSelection = !!localRange.start;
  const isRangeMode = !!(localRange.start && localRange.end && localRange.start !== localRange.end);
  const hintText = !localRange.start
    ? "시작 날짜를 선택하세요"
    : !localRange.end ? "종료 날짜를 선택하세요"
    : `${shortDate(localRange.start)} ~ ${shortDate(localRange.end)}`;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={cal.overlay} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
          <View style={[cal.sheet, { width: calWidth, marginTop: insets.top + 90 }]}>
            <View style={cal.monthRow}>
              <Pressable style={cal.navBtn} onPress={prevMonth} hitSlop={8}>
                <Ionicons name="chevron-back" size={20} color={Colors.text} />
              </Pressable>
              <Text style={cal.monthTitle}>{viewYear}년 {viewMonth}월</Text>
              <Pressable style={cal.navBtn} onPress={nextMonth} hitSlop={8}>
                <Ionicons name="chevron-forward" size={20} color={Colors.text} />
              </Pressable>
            </View>
            <Text style={cal.hint}>{hintText}</Text>
            <View style={cal.weekRow}>
              {DAY_KO.map((d, i) => (
                <View key={d + i} style={[cal.weekCell, { width: cellSize }]}>
                  <Text style={[cal.weekText, i === 0 && { color: "#FF3B30" }, i === 6 && { color: "#007AFF" }]}>{d}</Text>
                </View>
              ))}
            </View>
            <View style={cal.grid}>
              {cells.map((day, idx) => {
                if (!day) return <View key={`e-${idx}`} style={{ width: cellSize, height: cellSize + 8 }} />;
                const dateStr = toDateStr(viewYear, viewMonth, day);
                const inRange = isInRange(dateStr);
                const startDay = isStart(dateStr);
                const endDay = isEnd(dateStr);
                const selected = isStartOrEnd(dateStr);
                const isToday = dateStr === TODAY;
                const hasRec = markedDates.has(dateStr);
                const isSun = idx % 7 === 0;
                const isSat = idx % 7 === 6;
                return (
                  <View key={dateStr} style={{ width: cellSize, height: cellSize + 8 }}>
                    {inRange && <View style={[cal.rangeBg, { width: cellSize }]} />}
                    {startDay && isRangeMode && <View style={[cal.rangeCapLeft, { width: cellSize / 2, left: cellSize / 2 }]} />}
                    {endDay && isRangeMode && <View style={[cal.rangeCapRight, { width: cellSize / 2, right: cellSize / 2 }]} />}
                    <Pressable
                      style={[cal.dayCell, { width: cellSize, height: cellSize }, selected && { backgroundColor: Colors.accent, borderRadius: cellSize / 2 }]}
                      onPress={() => handleDayPress(dateStr)}
                    >
                      <Text style={[
                        cal.dayText,
                        selected && { color: "#fff", fontFamily: "Pretendard-SemiBold" },
                        !selected && inRange && { color: Colors.accent },
                        !selected && isToday && { color: Colors.accent, fontFamily: "Pretendard-SemiBold" },
                        !selected && !inRange && isSun && { color: "#FF3B30" },
                        !selected && !inRange && isSat && { color: "#007AFF" },
                      ]}>{day}</Text>
                      {hasRec && !selected && <View style={[cal.dot, { backgroundColor: inRange ? Colors.accent : isToday ? Colors.accent : Colors.textMuted }]} />}
                      {hasRec && selected && <View style={[cal.dot, { backgroundColor: "#ffffff99" }]} />}
                    </Pressable>
                  </View>
                );
              })}
            </View>
            <View style={cal.btnRow}>
              <Pressable style={cal.clearBtn} onPress={() => { onClear(); onClose(); }}>
                <Text style={cal.clearBtnText}>전체 보기</Text>
              </Pressable>
              <Pressable
                style={[cal.applyBtn, !hasSelection && cal.applyBtnDisabled]}
                onPress={() => { if (!hasSelection) return; onApply(localRange); onClose(); }}
              >
                <Text style={[cal.applyBtnText, !hasSelection && { color: Colors.textMuted }]}>적용</Text>
              </Pressable>
            </View>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

/* ─── 메인 화면 ─── */
export default function ConditionListScreen() {
  const insets = useSafeAreaInsets();
  const [checks, setChecks] = useState<ConditionCheck[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [displayCount, setDisplayCount] = useState(PAGE_SIZE);
  const [dateRange, setDateRange] = useState<DateRange>({ start: null, end: null });
  const [calOpen, setCalOpen] = useState(false);

  const loadData = useCallback(async () => {
    const data = await getConditionChecks();
    setChecks(data.sort((a, b) => b.date.localeCompare(a.date)));
  }, []);

  useFocusEffect(useCallback(() => { loadData(); setDisplayCount(PAGE_SIZE); }, [loadData]));

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleDelete = (id: string) => {
    Alert.alert("삭제", "이 컨디션 기록을 삭제할까요?", [
      { text: "닫기", style: "cancel" },
      {
        text: "삭제", style: "destructive",
        onPress: async () => {
          await deleteConditionCheck(id);
          hapticSuccess();
          loadData();
        },
      },
    ]);
  };

  const markedDates = useMemo(() => new Set(checks.map((c) => c.date)), [checks]);

  const filtered = useMemo(() => {
    if (!dateRange.start) return checks;
    const { start, end } = dateRange;
    if (!end || start === end) return checks.filter((c) => c.date === start);
    return checks.filter((c) => c.date >= start && c.date <= end!);
  }, [checks, dateRange]);

  const listData = useMemo<ListItem[]>(() => {
    const paged = filtered.slice(0, displayCount);
    const result: ListItem[] = [];
    let lastDate = "";
    paged.forEach((item) => {
      if (item.date !== lastDate) {
        result.push({ type: "header", date: item.date });
        lastDate = item.date;
      }
      result.push({ type: "card", item });
    });
    return result;
  }, [filtered, displayCount]);

  const loadMore = useCallback(() => {
    if (displayCount < filtered.length)
      setDisplayCount((prev) => Math.min(prev + PAGE_SIZE, filtered.length));
  }, [displayCount, filtered.length]);

  const renderItem = useCallback(({ item }: { item: ListItem }) => {
    if (item.type === "header") {
      const { display, isToday } = formatGroupDate(item.date);
      return (
        <View style={s.dateHeader}>
          <Text style={s.dateHeaderText}>{display}</Text>
          {isToday && <View style={s.todayChip}><Text style={s.todayChipText}>오늘</Text></View>}
        </View>
      );
    }
    return <ConditionCard item={item.item} onDelete={handleDelete} />;
  }, [handleDelete]);

  const isFiltered = !!dateRange.start;

  return (
    <View style={s.container}>
      <ParallaxBackground />
      <AppHeader standalone />

      <FlatList
        data={listData}
        keyExtractor={(item, i) =>
          item.type === "header" ? `h-${item.date}` : `c-${item.item.id}-${i}`
        }
        renderItem={renderItem}
        contentContainerStyle={[s.list, { paddingBottom: isWeb ? 100 : insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
        onEndReached={loadMore}
        onEndReachedThreshold={0.3}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
        ListHeaderComponent={
          <View style={s.listHeader}>
            <Text style={s.listTitle}>전체 컨디션 기록</Text>
            <Pressable
              style={[s.filterBtn, isFiltered && s.filterBtnActive]}
              onPress={() => { hapticLight(); setCalOpen(true); }}
            >
              <Ionicons name="calendar-outline" size={13} color={isFiltered ? Colors.accent : Colors.textSecondary} />
              <Text style={[s.filterBtnText, isFiltered && s.filterBtnTextActive]}>
                {formatRangeLabel(dateRange)}
              </Text>
              <Ionicons name="chevron-down" size={13} color={isFiltered ? Colors.accent : Colors.textSecondary} />
            </Pressable>
          </View>
        }
        ListEmptyComponent={
          <View style={s.empty}>
            <Ionicons name="heart-outline" size={32} color={Colors.textMuted} />
            <Text style={s.emptyTitle}>{isFiltered ? "해당 기간에 컨디션 기록이 없어요" : "컨디션 기록이 없어요"}</Text>
            <Text style={s.emptySub}>{isFiltered ? "다른 기간을 선택해 보세요" : "+ 버튼을 눌러 컨디션을 체크하세요"}</Text>
          </View>
        }
        ListFooterComponent={
          displayCount < filtered.length
            ? <View style={s.loadingMore}><Text style={s.loadingMoreText}>더 불러오는 중…</Text></View>
            : null
        }
      />

      <CalendarModal
        visible={calOpen}
        appliedRange={dateRange}
        markedDates={markedDates}
        onApply={(range) => { setDateRange(range); setDisplayCount(PAGE_SIZE); }}
        onClear={() => { setDateRange({ start: null, end: null }); setDisplayCount(PAGE_SIZE); }}
        onClose={() => setCalOpen(false)}
      />
    </View>
  );
}

/* ─── 컨디션 카드 ─── */
const ConditionCard = memo(({ item, onDelete }: { item: ConditionCheck; onDelete: (id: string) => void }) => {
  const validConditions = item.conditions.filter((c) => c.score > 0);
  const avgScore = validConditions.length > 0
    ? validConditions.reduce((a, c) => a + c.score, 0) / validConditions.length : 0;

  const validSoreness = item.muscleSoreness.filter((m) => m.score > 0);
  const avgSoreness = validSoreness.length > 0
    ? validSoreness.reduce((a, m) => a + m.score, 0) / validSoreness.length : 0;

  const soreParts = item.muscleSoreness.filter((m) => m.score >= 2);
  const soreText = soreParts.length > 0
    ? soreParts[0].label + (soreParts.length > 1 ? ` +${soreParts.length - 1}` : "")
    : "없음";

  const condLabel = getConditionLevel(avgScore);
  const soreLabel = getSorenessLevel(avgSoreness);

  return (
    <Pressable
      style={({ pressed }) => [s.card, pressed && s.cardPressed]}
      onPress={() => navNavigate("ConditionForm", { id: item.id })}
      onLongPress={() => onDelete(item.id)}
    >
      <View style={s.cardRow}>
        <View style={s.metric}>
          <View style={s.metricLabelRow}>
            <Ionicons name="person-outline" size={13} color={Colors.textMuted} />
            <Text style={s.metricLabel}>컨디션</Text>
          </View>
          <View style={s.metricValueRow}>
            <Text style={s.metricValue}>{avgScore > 0 ? avgScore.toFixed(1) : "-"}</Text>
            {avgScore > 0 && (
              <View style={[s.badge, { backgroundColor: condLabel.color + "22" }]}>
                <Text style={[s.badgeText, { color: condLabel.color }]}>{condLabel.label}</Text>
              </View>
            )}
          </View>
        </View>

        <View style={s.divider} />

        <View style={s.metric}>
          <View style={s.metricLabelRow}>
            <Ionicons name="walk-outline" size={13} color={Colors.textMuted} />
            <Text style={s.metricLabel}>근육통</Text>
          </View>
          <View style={s.metricValueRow}>
            <Text style={s.metricValue}>{avgSoreness > 0 ? avgSoreness.toFixed(1) : "-"}</Text>
            {avgSoreness > 0 && (
              <View style={[s.badge, { backgroundColor: soreLabel.color + "22" }]}>
                <Text style={[s.badgeText, { color: soreLabel.color }]}>{soreLabel.label}</Text>
              </View>
            )}
          </View>
        </View>

        <View style={s.divider} />

        <View style={s.metric}>
          <View style={s.metricLabelRow}>
            <MaterialCommunityIcons name="arm-flex-outline" size={13} color={Colors.textMuted} />
            <Text style={s.metricLabel}>근육통 부위</Text>
          </View>
          <Text style={[s.metricValue, { marginTop: 6 }]} numberOfLines={1}>{soreText}</Text>
        </View>
      </View>
    </Pressable>
  );
});

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  list: { paddingHorizontal: 16, paddingTop: 20, gap: 0 },
  listHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  listTitle: { fontSize: 17, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  filterBtn: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  filterBtnActive: { borderColor: Colors.accent, backgroundColor: Colors.accent + "12" },
  filterBtnText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  filterBtnTextActive: { color: Colors.accent },
  dateHeader: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 20, paddingBottom: 10 },
  dateHeaderText: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  todayChip: { backgroundColor: "#E6E9EE", borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  todayChipText: { fontSize: 11, fontFamily: "Pretendard-SemiBold", color: "#8E8E8E" },
  card: { backgroundColor: "#fff", borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16, marginBottom: 10, ...iosShadow },
  cardPressed: { opacity: 0.85 },
  cardRow: { flexDirection: "row", alignItems: "flex-start" },
  metric: { flex: 1 },
  metricLabelRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  metricLabel: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  metricValueRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  metricValue: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  badge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  badgeText: { fontSize: 11, fontFamily: "Pretendard-SemiBold" },
  divider: { width: 1, height: 36, backgroundColor: Colors.divider, marginHorizontal: 10, marginTop: 4 },
  empty: { alignItems: "center", paddingTop: 80, gap: 10 },
  emptyTitle: { fontSize: 16, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  emptySub: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  loadingMore: { paddingVertical: 16, alignItems: "center" },
  loadingMoreText: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
});

const cal = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "#00000055", alignItems: "center" },
  sheet: {
    backgroundColor: "#fff", borderRadius: 20, padding: 16,
    shadowColor: "#000", shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18, shadowRadius: 24, elevation: 16,
  },
  monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  navBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  monthTitle: { fontSize: 16, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  hint: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, textAlign: "center", marginBottom: 10 },
  weekRow: { flexDirection: "row", marginBottom: 2 },
  weekCell: { alignItems: "center", paddingVertical: 4 },
  weekText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.textMuted },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  rangeBg: { position: "absolute", top: 4, bottom: 4, backgroundColor: Colors.accent + "1A" },
  rangeCapLeft: { position: "absolute", top: 4, bottom: 4, right: 0, backgroundColor: Colors.accent + "1A" },
  rangeCapRight: { position: "absolute", top: 4, bottom: 4, left: 0, backgroundColor: Colors.accent + "1A" },
  dayCell: { alignItems: "center", justifyContent: "center", position: "relative" },
  dayText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text },
  dot: { width: 4, height: 4, borderRadius: 2, position: "absolute", bottom: 2 },
  btnRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  clearBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: Colors.inputBg, alignItems: "center" },
  clearBtnText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  applyBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: Colors.accent, alignItems: "center" },
  applyBtnDisabled: { backgroundColor: Colors.inputBg },
  applyBtnText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: "#fff" },
});
