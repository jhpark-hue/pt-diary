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

import { getPersonalExercises, deletePersonalExercise } from "@/lib/storage";
import type { PersonalExercise } from "@/lib/types";
import { t } from "@/lib/i18n";
import { localizeDuration } from "@/lib/report-text";

const PAGE_SIZE = 10;
const TODAY = new Date().toISOString().slice(0, 10);
const DAY_KO = t("workout.dayNames") as unknown as string[];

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
  if (!range.start) return t("workout.range.all");
  if (!range.end || range.start === range.end) return shortDate(range.start);
  return `${shortDate(range.start)} ~ ${shortDate(range.end)}`;
}
/** Parse stored duration strings like "1시간 30분", "1 hr 30 min", "90분", "90" into total minutes. */
function parseDurationMinutes(value: string): number | null {
  const str = value.trim();
  const hourMatch = str.match(/(\d+(?:\.\d+)?)\s*(?:시간|hours?|hrs?|h\b)/i);
  const minMatch = str.match(/(\d+(?:\.\d+)?)\s*(?:분|minutes?|mins?|m\b)/i);
  if (hourMatch || minMatch) {
    const h = hourMatch ? parseFloat(hourMatch[1]) : 0;
    const m = minMatch ? parseFloat(minMatch[1]) : 0;
    return Math.round(h * 60 + m);
  }
  // Plain number stored as string → treat as minutes
  if (/^\d+(?:\.\d+)?$/.test(str)) return Math.round(parseFloat(str));
  return null;
}

function formatDuration(mins?: number | string): string {
  if (!mins) return "-";
  const n = typeof mins === "string" ? parseDurationMinutes(mins) : mins;
  if (!n || isNaN(n)) return typeof mins === "string" ? localizeDuration(mins) : "-";
  if (n >= 60) {
    const h = Math.floor(n / 60);
    const m = n % 60;
    return m > 0
      ? t("workout.durationLabel.hoursMinutes", { hours: h, minutes: m })
      : t("workout.durationLabel.hours", { hours: h });
  }
  return t("workout.durationLabel.minutes", { minutes: n });
}

type ListItem =
  | { type: "header"; date: string }
  | { type: "card"; item: PersonalExercise };

/* ─── 캘린더 모달 ─── */
function CalendarModal({
  visible,
  appliedRange,
  markedDates,
  onApply,
  onClear,
  onClose,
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

  // 모달 열릴 때마다 appliedRange로 초기화
  const [lastVisible, setLastVisible] = useState(false);
  if (visible && !lastVisible) {
    setLocalRange(appliedRange);
    setLastVisible(true);
  }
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
      if (dateStr === localRange.start) {
        setLocalRange({ start: dateStr, end: dateStr });
      } else if (dateStr > localRange.start) {
        setLocalRange({ start: localRange.start, end: dateStr });
      } else {
        setLocalRange({ start: dateStr, end: null });
      }
    }
  };

  const isInRange = (dateStr: string) => {
    if (!localRange.start || !localRange.end) return false;
    return dateStr > localRange.start && dateStr < localRange.end;
  };
  const isStart = (dateStr: string) => dateStr === localRange.start;
  const isEnd = (dateStr: string) => dateStr === localRange.end;
  const isStartOrEnd = (dateStr: string) => isStart(dateStr) || isEnd(dateStr);

  const calWidth = Math.min(width - 48, 360);
  const cellSize = Math.floor((calWidth - 32) / 7);

  const hasSelection = !!localRange.start;
  const isRangeMode = !!(localRange.start && localRange.end && localRange.start !== localRange.end);

  const hintText = !localRange.start
    ? t("workout.range.selectStart")
    : !localRange.end
    ? t("workout.range.selectEnd")
    : `${shortDate(localRange.start)} ~ ${shortDate(localRange.end)}`;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={cal.overlay} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
          <View style={[cal.sheet, { width: calWidth, marginTop: insets.top + 90 }]}>

            {/* 월 헤더 */}
            <View style={cal.monthRow}>
              <Pressable style={cal.navBtn} onPress={prevMonth} hitSlop={8}>
                <Ionicons name="chevron-back" size={20} color={Colors.text} />
              </Pressable>
              <Text style={cal.monthTitle}>{t("workout.range.monthTitle", { year: viewYear, month: viewMonth })}</Text>
              <Pressable style={cal.navBtn} onPress={nextMonth} hitSlop={8}>
                <Ionicons name="chevron-forward" size={20} color={Colors.text} />
              </Pressable>
            </View>

            {/* 힌트 텍스트 */}
            <Text style={cal.hint}>{hintText}</Text>

            {/* 요일 헤더 */}
            <View style={cal.weekRow}>
              {DAY_KO.map((d, i) => (
                <View key={d + i} style={[cal.weekCell, { width: cellSize }]}>
                  <Text style={[cal.weekText, i === 0 && { color: "#FF3B30" }, i === 6 && { color: "#007AFF" }]}>{d}</Text>
                </View>
              ))}
            </View>

            {/* 날짜 그리드 */}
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
                    {/* 범위 배경 (중간) */}
                    {inRange && (
                      <View style={[cal.rangeBg, { width: cellSize }]} />
                    )}
                    {/* 시작/끝 반원 배경 */}
                    {startDay && isRangeMode && (
                      <View style={[cal.rangeCapLeft, { width: cellSize / 2, left: cellSize / 2 }]} />
                    )}
                    {endDay && isRangeMode && (
                      <View style={[cal.rangeCapRight, { width: cellSize / 2, right: cellSize / 2 }]} />
                    )}
                    <Pressable
                      style={[
                        cal.dayCell,
                        { width: cellSize, height: cellSize },
                        selected && { backgroundColor: Colors.accent, borderRadius: cellSize / 2 },
                      ]}
                      onPress={() => handleDayPress(dateStr)}
                    >
                      <Text style={[
                        cal.dayText,
                        selected && { color: "#fff", fontFamily: "Pretendard-SemiBold" },
                        !selected && inRange && { color: Colors.accent },
                        !selected && isToday && { color: Colors.accent, fontFamily: "Pretendard-SemiBold" },
                        !selected && !inRange && isSun && { color: "#FF3B30" },
                        !selected && !inRange && isSat && { color: "#007AFF" },
                      ]}>
                        {day}
                      </Text>
                      {hasRec && !selected && (
                        <View style={[cal.dot, {
                          backgroundColor: inRange ? Colors.accent : isToday ? Colors.accent : Colors.textMuted
                        }]} />
                      )}
                      {hasRec && selected && <View style={[cal.dot, { backgroundColor: "#ffffff99" }]} />}
                    </Pressable>
                  </View>
                );
              })}
            </View>

            {/* 버튼 행 */}
            <View style={cal.btnRow}>
              <Pressable
                style={cal.clearBtn}
                onPress={() => { onClear(); onClose(); }}
              >
                <Text style={cal.clearBtnText}>{t("workout.range.allView")}</Text>
              </Pressable>
              <Pressable
                style={[cal.applyBtn, !hasSelection && cal.applyBtnDisabled]}
                onPress={() => {
                  if (!hasSelection) return;
                  onApply(localRange);
                  onClose();
                }}
              >
                <Text style={[cal.applyBtnText, !hasSelection && { color: Colors.textMuted }]}>{t("workout.range.apply")}</Text>
              </Pressable>
            </View>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

/* ─── 메인 화면 ─── */
export default function ExerciseListScreen() {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const [exercises, setExercises] = useState<PersonalExercise[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [displayCount, setDisplayCount] = useState(PAGE_SIZE);
  const [dateRange, setDateRange] = useState<DateRange>({ start: null, end: null });
  const [calOpen, setCalOpen] = useState(false);

  const loadData = useCallback(async () => {
    const data = await getPersonalExercises();
    setExercises(data.sort((a, b) => b.date.localeCompare(a.date)));
  }, []);

  useFocusEffect(useCallback(() => { loadData(); setDisplayCount(PAGE_SIZE); }, [loadData]));

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleDelete = (id: string) => {
    Alert.alert(t("workout.delete.title"), t("workout.delete.message"), [
      { text: t("workout.delete.close"), style: "cancel" },
      {
        text: t("workout.delete.delete"), style: "destructive",
        onPress: async () => {
          await deletePersonalExercise(id);
          hapticSuccess();
          loadData();
        },
      },
    ]);
  };

  const markedDates = useMemo(() => new Set(exercises.map((e) => e.date)), [exercises]);

  const filtered = useMemo(() => {
    if (!dateRange.start) return exercises;
    const { start, end } = dateRange;
    if (!end || start === end) return exercises.filter((e) => e.date === start);
    return exercises.filter((e) => e.date >= start && e.date <= end);
  }, [exercises, dateRange]);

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
          {isToday && <View style={s.todayChip}><Text style={s.todayChipText}>{t("workout.range.today")}</Text></View>}
        </View>
      );
    }
    return <ExerciseCard item={item.item} onDelete={handleDelete} />;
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
            <Text style={s.listTitle}>{t("workout.list.title")}</Text>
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
            <Ionicons name="barbell-outline" size={32} color={Colors.textMuted} />
            <Text style={s.emptyTitle}>{isFiltered ? t("workout.list.emptyFilteredTitle") : t("workout.list.emptyTitle")}</Text>
            <Text style={s.emptySub}>{isFiltered ? t("workout.list.emptyFilteredSub") : t("workout.list.emptySub")}</Text>
          </View>
        }
        ListFooterComponent={
          displayCount < filtered.length
            ? <View style={s.loadingMore}><Text style={s.loadingMoreText}>{t("workout.list.loadingMore")}</Text></View>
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

/* ─── 운동 카드 ─── */
const ExerciseCard = memo(({ item, onDelete }: { item: PersonalExercise; onDelete: (id: string) => void }) => {
  const totalVolume = item.exercises.reduce((a, e) => a + (e.volume || 0), 0);
  const mainExercise = item.exercises[0]?.name ?? "-";
  const extraCount = item.exercises.length - 1;
  const exerciseLabel = extraCount > 0 ? `${mainExercise} +${extraCount}` : mainExercise;
  return (
    <Pressable
      style={({ pressed }) => [s.card, pressed && s.cardPressed]}
      onPress={() => navNavigate("ExerciseForm", { id: item.id })}
      onLongPress={() => onDelete(item.id)}
    >
      <View style={s.cardMetrics}>
        <CardMetric iconName="time-outline" label={t("workout.metric.exerciseTime")} value={formatDuration(item.exerciseTime)} />
        <View style={s.metricDivider} />
        <CardMetricMCI iconName="run" label={t("workout.metric.exerciseType")} value={exerciseLabel} />
        <View style={s.metricDivider} />
        <CardMetricMCI iconName="arm-flex-outline" label={t("workout.metric.totalWeight")} value={totalVolume > 0 ? t("workout.metric.volumeValue", { volume: totalVolume.toLocaleString() }) : "-"} />
      </View>
    </Pressable>
  );
});

function CardMetric({ iconName, label, value }: { iconName: string; label: string; value: string }) {
  return (
    <View style={s.metric}>
      <View style={s.metricTop}>
        <Ionicons name={iconName} size={13} color={Colors.textMuted} />
        <Text style={s.metricLabel}>{label}</Text>
      </View>
      <Text style={s.metricValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}
function CardMetricMCI({ iconName, label, value }: { iconName: string; label: string; value: string }) {
  return (
    <View style={s.metric}>
      <View style={s.metricTop}>
        <MaterialCommunityIcons name={iconName as any} size={13} color={Colors.textMuted} />
        <Text style={s.metricLabel}>{label}</Text>
      </View>
      <Text style={s.metricValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

/* ─── 스타일 ─── */
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  list: { paddingHorizontal: 16, paddingTop: 20, gap: 0 },
  listHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  listTitle: { fontSize: 17, fontFamily: "Pretendard-Medium", color: Colors.text },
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
  cardMetrics: { flexDirection: "row", alignItems: "center" },
  metric: { flex: 1, gap: 6 },
  metricTop: { flexDirection: "row", alignItems: "center", gap: 4 },
  metricLabel: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  metricValue: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  metricDivider: { width: 1, height: 36, backgroundColor: Colors.divider, marginHorizontal: 12 },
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
  rangeBg: {
    position: "absolute", top: 4, bottom: 4,
    backgroundColor: Colors.accent + "1A",
  },
  rangeCapLeft: {
    position: "absolute", top: 4, bottom: 4, right: 0,
    backgroundColor: Colors.accent + "1A",
  },
  rangeCapRight: {
    position: "absolute", top: 4, bottom: 4, left: 0,
    backgroundColor: Colors.accent + "1A",
  },
  dayCell: { alignItems: "center", justifyContent: "center", position: "relative" },
  dayText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text },
  dot: { width: 4, height: 4, borderRadius: 2, position: "absolute", bottom: 2 },
  btnRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  clearBtn: {
    flex: 1, paddingVertical: 12, borderRadius: 12,
    backgroundColor: Colors.inputBg, alignItems: "center",
  },
  clearBtnText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  applyBtn: {
    flex: 1, paddingVertical: 12, borderRadius: 12,
    backgroundColor: Colors.accent, alignItems: "center",
  },
  applyBtnDisabled: { backgroundColor: Colors.inputBg },
  applyBtnText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: "#fff" },
});
