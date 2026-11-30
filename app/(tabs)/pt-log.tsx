import { Ionicons } from "@/lib/icons";
import React, { useCallback, useState, useMemo, memo } from "react";
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  Pressable,
  Platform,
  Alert,
  RefreshControl,
  Image,
  Modal,
  TouchableOpacity,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { navGoBack, navNavigate } from "@/src/navigation/navigationRef";
import { hapticLight, hapticMedium, hapticSuccess } from "@/lib/haptics";
import Colors, { iosShadow } from "@/constants/colors";
import ParallaxBackground from "@/components/ParallaxBackground";
import { AppHeader } from "@/components/AppHeader";
import { getPTLessons, deletePTLesson } from "@/lib/storage";
import { formatDate } from "@/lib/helpers";
import type { PTLesson } from "@/lib/types";
import { GLOBAL_TAB_BAR_CONTENT_H } from "@/components/GlobalTabBar";
import { t } from "@/lib/i18n";

const TODAY = new Date().toISOString().slice(0, 10);
const DAY_KO = t("pt.calendar.days") as unknown as string[];

type DateRange = { start: string | null; end: string | null };

function toDateStr(y: number, m: number, d: number) {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
function shortDate(dateStr: string) {
  const [, m, d] = dateStr.split("-").map(Number);
  return `${m}/${d}`;
}
function formatRangeLabel(range: DateRange): string {
  if (!range.start) return t("pt.all");
  if (!range.end || range.start === range.end) return shortDate(range.start);
  return `${shortDate(range.start)} ~ ${shortDate(range.end)}`;
}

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

  const isInRange = (dateStr: string) => !!(localRange.start && localRange.end && dateStr > localRange.start && dateStr < localRange.end);
  const isStart = (dateStr: string) => dateStr === localRange.start;
  const isEnd = (dateStr: string) => dateStr === localRange.end;
  const isStartOrEnd = (dateStr: string) => isStart(dateStr) || isEnd(dateStr);

  const calWidth = Math.min(width - 48, 360);
  const cellSize = Math.floor((calWidth - 32) / 7);
  const hasSelection = !!localRange.start;
  const isRangeMode = !!(localRange.start && localRange.end && localRange.start !== localRange.end);
  const hintText = !localRange.start ? t("pt.calendar.selectStart") : !localRange.end ? t("pt.calendar.selectEnd") : `${shortDate(localRange.start)} ~ ${shortDate(localRange.end)}`;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={cal.overlay} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
          <View style={[cal.sheet, { width: calWidth, marginTop: insets.top + 90 }]}>
            <View style={cal.monthRow}>
              <Pressable style={cal.navBtn} onPress={prevMonth} hitSlop={8}>
                <Ionicons name="chevron-back" size={20} color={Colors.text} />
              </Pressable>
              <Text style={cal.monthTitle}>{t("pt.calendar.monthTitle", { year: viewYear, month: viewMonth })}</Text>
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
                <Text style={cal.clearBtnText}>{t("pt.calendar.viewAll")}</Text>
              </Pressable>
              <Pressable style={[cal.applyBtn, !hasSelection && cal.applyBtnDisabled]} onPress={() => { if (!hasSelection) return; onApply(localRange); onClose(); }}>
                <Text style={[cal.applyBtnText, !hasSelection && { color: Colors.textMuted }]}>{t("pt.calendar.apply")}</Text>
              </Pressable>
            </View>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

/* ─── 메인 화면 ─── */
type ListItem =
  | { type: "header" }
  | { type: "card"; item: PTLesson };

export default function PTLogScreen() {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const [lessons, setLessons] = useState<PTLesson[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange>({ start: null, end: null });
  const [calOpen, setCalOpen] = useState(false);

  const loadData = useCallback(async () => {
    const data = await getPTLessons();
    setLessons(data.sort((a, b) => b.date.localeCompare(a.date)));
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleDelete = (id: string) => {
    Alert.alert(t("pt.delete.title"), t("pt.delete.message"), [
      { text: t("pt.delete.cancel"), style: "cancel" },
      {
        text: t("pt.delete.confirm"), style: "destructive",
        onPress: async () => {
          await deletePTLesson(id);
          hapticSuccess();
          loadData();
        },
      },
    ]);
  };

  const markedDates = useMemo(() => new Set(lessons.map((l) => l.date)), [lessons]);

  const filtered = useMemo(() => {
    if (!dateRange.start) return lessons;
    const { start, end } = dateRange;
    if (!end || start === end) return lessons.filter((l) => l.date === start);
    return lessons.filter((l) => l.date >= start && l.date <= end);
  }, [lessons, dateRange]);

  const isFiltered = !!dateRange.start;

  const listData = useMemo<ListItem[]>(() => {
    const result: ListItem[] = [{ type: "header" }];
    filtered.forEach((item) => result.push({ type: "card", item }));
    return result;
  }, [filtered]);

  const renderItem = useCallback(({ item }: { item: ListItem }) => {
    if (item.type === "header") return null;
    return <PTLessonCard item={item.item} onDelete={handleDelete} />;
  }, [handleDelete]);

  return (
    <View style={styles.container}>
      <ParallaxBackground />
      <AppHeader standalone />

      <FlatList
        data={listData}
        keyExtractor={(item, i) => item.type === "header" ? "h" : `c-${(item as any).item.id}-${i}`}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.list,
          { paddingBottom: isWeb ? GLOBAL_TAB_BAR_CONTENT_H + 34 + 80 : GLOBAL_TAB_BAR_CONTENT_H + insets.bottom + 80 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
        ListHeaderComponent={
          <View>
            {/* ── AI 추천 트레이너 섹션 타이틀 ── */}
            <Text style={[styles.sectionTitle, { marginBottom: 10 }]}>{t("pt.aiSectionTitle")}</Text>

            {/* ── AI 추천 트레이너 진입 카드 ── */}
            <Pressable
              style={({ pressed }) => [styles.aiEntryCard, pressed && styles.aiEntryCardPressed]}
              onPress={() => { hapticLight(); navNavigate("AiTrainerMatch"); }}
            >
              <Image source={require("@/assets/images/trainer-icon.png")} style={styles.aiEntryIcon} resizeMode="contain" />
              <View style={styles.aiEntryText}>
                <Text style={styles.aiEntryTitle}>{t("pt.aiEntryTitle")}</Text>
                <Text style={styles.aiEntrySub}>{t("pt.aiEntrySub")}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#B8C1CC" />
            </Pressable>

            {/* ── PT 수업일지 섹션 헤더 ── */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{t("pt.logSectionTitle")}</Text>
              <Pressable
                style={[styles.filterBtn, isFiltered && styles.filterBtnActive]}
                onPress={() => { hapticLight(); setCalOpen(true); }}
              >
                <Ionicons name="calendar-outline" size={13} color={isFiltered ? Colors.accent : Colors.textSecondary} />
                <Text style={[styles.filterBtnText, isFiltered && styles.filterBtnTextActive]}>
                  {formatRangeLabel(dateRange)}
                </Text>
                <Ionicons name="chevron-down" size={13} color={isFiltered ? Colors.accent : Colors.textSecondary} />
              </Pressable>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Ionicons name="clipboard-outline" size={32} color={Colors.textMuted} />
            <Text style={styles.emptyCardTitle}>
              {isFiltered ? t("pt.emptyFiltered") : t("pt.empty")}
            </Text>
            {!isFiltered && (
              <Pressable onPress={() => { hapticMedium(); navNavigate("PtLessonForm"); }}>
                <Text style={styles.actionBtnText}>{t("pt.recordAction")}</Text>
              </Pressable>
            )}
          </View>
        }
      />

      {/* FAB */}
      <Pressable
        style={[styles.fab, { bottom: isWeb ? 24 : GLOBAL_TAB_BAR_CONTENT_H + insets.bottom + 16 }]}
        onPress={() => { hapticMedium(); navNavigate("PtLessonForm"); }}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </Pressable>

      <CalendarModal
        visible={calOpen}
        appliedRange={dateRange}
        markedDates={markedDates}
        onApply={(range) => setDateRange(range)}
        onClear={() => setDateRange({ start: null, end: null })}
        onClose={() => setCalOpen(false)}
      />
    </View>
  );
}

/* ── PT 수업일지 카드 ── */
const PTLessonCard = memo(({ item, onDelete }: { item: PTLesson; onDelete: (id: string) => void }) => {
  const totalVolume = item.exercises.reduce((a, e) => a + (e.volume || 0), 0);
  const mainExercise = item.exercises[0]?.name ?? "-";
  const extraCount = item.exercises.length - 1;
  const exerciseLabel = extraCount > 0 ? t("pt.card.extra", { name: mainExercise, count: extraCount }) : mainExercise;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={() => navNavigate("PtLessonForm", { id: item.id })}
      onLongPress={() => onDelete(item.id)}
    >
      <View style={styles.cardMetrics}>
        <View style={styles.metric}>
          <View style={styles.metricTop}>
            <Ionicons name="calendar-outline" size={13} color={Colors.textMuted} />
            <Text style={styles.metricLabel}>{t("pt.card.date")}</Text>
          </View>
          <Text style={styles.metricValue} numberOfLines={1}>{formatDate(item.date)}</Text>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metric}>
          <View style={styles.metricTop}>
            <Ionicons name="barbell-outline" size={13} color={Colors.textMuted} />
            <Text style={styles.metricLabel}>{t("pt.card.session")}</Text>
          </View>
          <Text style={styles.metricValue} numberOfLines={1}>{t("pt.card.sessionUnit", { count: item.sessionNumber })}</Text>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metric}>
          <View style={styles.metricTop}>
            <Ionicons name="trending-up-outline" size={13} color={Colors.textMuted} />
            <Text style={styles.metricLabel}>{t("pt.card.totalVolume")}</Text>
          </View>
          <Text style={styles.metricValue} numberOfLines={1}>
            {totalVolume > 0 ? `${totalVolume.toLocaleString()}kg` : exerciseLabel}
          </Text>
        </View>
      </View>

      {item.bodyParts.length > 0 && (
        <View style={styles.tagRow}>
          {item.bodyParts.map((p) => (
            <View key={p} style={styles.bodyTag}>
              <Text style={styles.bodyTagText}>{p}</Text>
            </View>
          ))}
        </View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  list: { paddingHorizontal: 16, paddingTop: 20 },

  fab: {
    position: "absolute", right: 20,
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: Colors.accent, alignItems: "center", justifyContent: "center",
    shadowColor: Colors.accent, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35, shadowRadius: 10, elevation: 8,
    zIndex: 200,
  },

  /* AI 진입 카드 */
  aiEntryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 19,
    ...iosShadow,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 72,
    marginBottom: 20,
  },
  aiEntryCardPressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  aiEntryIcon: { width: 34, height: 34, borderRadius: 999, flexShrink: 0 },
  aiEntryText: { flex: 1, gap: 5 },
  aiEntryTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: "#00192B" },
  aiEntrySub: { fontSize: 13, fontFamily: "Pretendard-Regular", color: "#8E8E8E" },

  /* 섹션 헤더 */
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 17, fontFamily: "Pretendard-Medium", color: Colors.text },

  /* 날짜 필터 버튼 */
  filterBtn: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  filterBtnActive: { borderColor: Colors.accent, backgroundColor: Colors.accent + "12" },
  filterBtnText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  filterBtnTextActive: { color: Colors.accent },

  /* 빈 상태 */
  emptyCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 24,
    ...iosShadow,
    alignItems: "center",
    gap: 8,
  },
  emptyCardTitle: {
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  actionBtnText: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.accent },

  /* 수업일지 카드 — exercise-list 스타일과 동일 */
  card: {
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
    ...iosShadow,
  },
  cardPressed: { opacity: 0.85 },
  cardMetrics: { flexDirection: "row", alignItems: "center" },
  metric: { flex: 1, gap: 6 },
  metricTop: { flexDirection: "row", alignItems: "center", gap: 4 },
  metricLabel: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  metricValue: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  metricDivider: { width: 1, height: 36, backgroundColor: Colors.divider, marginHorizontal: 12 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 5, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: Colors.divider },
  bodyTag: { backgroundColor: Colors.inputBg, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5 },
  bodyTagText: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textSecondary },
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
