import { Ionicons } from "@/lib/icons";
import React, { useCallback, useState } from "react";
import {
  StyleSheet, Text, View, ScrollView, Pressable, Platform, RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { navGoBack, navNavigate } from "@/src/navigation/navigationRef";
import { hapticLight, hapticMedium, hapticSuccess } from "@/lib/haptics";
import Colors, { iosShadow } from "@/constants/colors";
import ParallaxBackground from "@/components/ParallaxBackground";
import { AppHeader } from "@/components/AppHeader";
import { getPersonalExercises, getConditionChecks, getPTLessons } from "@/lib/storage";
import { getConditionLevel, getSorenessLevel } from "@/lib/helpers";
import type { PersonalExercise, ConditionCheck, PTLesson } from "@/lib/types";
import { GLOBAL_TAB_BAR_CONTENT_H } from "@/components/GlobalTabBar";
import { ProgressChartSection } from "@/components/ProgressChartSection";
import { t, isEnglish } from "@/lib/i18n";
import { localizeDuration } from "@/lib/report-text";

const DAY_NAMES = t("records.dayNames") as unknown as string[];

/** Localize a stored exercise name at display time; falls back to original. */
function localizeExerciseName(name: string): string {
  if (!isEnglish || !name) return name;
  return t(`records.exerciseName.${name}`, { defaultValue: name });
}

/** Localize a stored muscle/body-part label; falls back to original. */
function localizeMusclePart(label: string): string {
  if (!isEnglish || !label) return label;
  return t(`records.musclePart.${label}`, { defaultValue: label });
}


function getTodayLabel() {
  const now = new Date();
  return `${now.getMonth() + 1}/${now.getDate()} (${DAY_NAMES[now.getDay()]})`;
}

function getTodayISO() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

export default function ExerciseScreen() {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const [exercises, setExercises] = useState<PersonalExercise[]>([]);
  const [conditions, setConditions] = useState<ConditionCheck[]>([]);
  const [ptLessons, setPtLessons] = useState<PTLesson[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const today = getTodayISO();
  const todayExercises = exercises.filter((e) => e.date === today);
  const todayCondition = conditions.find((c) => c.date === today) ?? null;

  const loadData = useCallback(async () => {
    const [exData, condData, ptData] = await Promise.all([
      getPersonalExercises(),
      getConditionChecks(),
      getPTLessons(),
    ]);
    setExercises(exData);
    setConditions(condData);
    setPtLessons(ptData);
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const totalVolume = exercises.reduce(
    (sum, e) => sum + e.exercises.reduce((a, ex) => a + (ex.volume || 0), 0), 0
  );

  return (
    <View style={styles.container}>
      <ParallaxBackground />
      <AppHeader standalone />

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: isWeb ? GLOBAL_TAB_BAR_CONTENT_H + 34 + 16 : GLOBAL_TAB_BAR_CONTENT_H + insets.bottom + 16 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
      >
        {/* ── 운동 기록 섹션 ── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t("records.todayWorkout")}</Text>
            <Pressable
              style={styles.seeAllBtn}
              onPress={() => navNavigate("ExerciseList")}
            >
              <Text style={styles.seeAllText}>{t("records.seeAll")}</Text>
              <Ionicons name="chevron-forward" size={13} color={Colors.textMuted} />
            </Pressable>
          </View>

          {todayExercises.length > 0 ? (
            <View style={styles.cardList}>
              {todayExercises.map((item) => (
                <ExerciseRecordCard key={item.id} item={item} />
              ))}
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyCardTitle}>{t("records.emptyWorkout")}</Text>
              <Pressable
                style={styles.actionBtn}
                onPress={() => {
                  hapticMedium();
                  navNavigate("ExerciseForm");
                }}
              >
                <Text style={styles.actionBtnText}>{t("records.addWorkout")}</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* ── 컨디션 체크 섹션 ── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t("records.todayCondition")}</Text>
            <Pressable
              style={styles.seeAllBtn}
              onPress={() => navNavigate("ConditionList")}
            >
              <Text style={styles.seeAllText}>{t("records.seeAll")}</Text>
              <Ionicons name="chevron-forward" size={13} color={Colors.textMuted} />
            </Pressable>
          </View>

          {todayCondition ? (
            <ConditionRecordCard item={todayCondition} />
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyCardTitle}>{t("records.emptyCondition")}</Text>
              <Pressable
                style={styles.actionBtn}
                onPress={() => {
                  hapticMedium();
                  navNavigate("ConditionForm");
                }}
              >
                <Text style={styles.actionBtnText}>{t("records.addCondition")}</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* ── 운동 리포트 ── */}
        <View style={[styles.section, { marginTop: 10 }]}>
          <View style={styles.sectionHeader}>
            <Text style={styles.dateTitle}>{t("records.report.title")}</Text>
          </View>
          <Text style={styles.reportSub}>{t("records.report.subtitle")}</Text>

          <View style={styles.reportCard}>
            <ReportMetric
              icon="barbell-outline"
              color={Colors.accent}
              value={String(exercises.length)}
              label={t("records.report.totalWorkouts")}
            />
            <View style={styles.reportDivider} />
            <ReportMetric
              icon="fitness-outline"
              color={Colors.info}
              value={totalVolume > 0 ? totalVolume.toLocaleString() : "0"}
              label={t("records.report.totalVolume")}
            />
            <View style={styles.reportDivider} />
            <ReportMetric
              icon="heart-outline"
              color={Colors.success}
              value={String(conditions.length)}
              label={t("records.report.conditionChecks")}
            />
          </View>

          <ProgressChartSection
            ptLessons={ptLessons}
            exercises={exercises}
            conditions={conditions}
          />
        </View>
      </ScrollView>

      {/* FAB */}
      <Pressable
        style={[styles.fab, { bottom: isWeb ? 24 : GLOBAL_TAB_BAR_CONTENT_H + insets.bottom + 16 }]}
        onPress={() => {
          hapticMedium();
          navNavigate("ExerciseForm");
        }}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </Pressable>
    </View>
  );
}

/* ── 운동기록 카드 ── */
function ExerciseRecordCard({ item }: { item: PersonalExercise }) {
  const totalVolume = item.exercises.reduce((a, e) => a + (e.volume || 0), 0);
  const exerciseName =
    item.exercises.length === 0
      ? "-"
      : item.exercises.length === 1
      ? localizeExerciseName(item.exercises[0].name)
      : t("records.card.othersCount", { name: localizeExerciseName(item.exercises[0].name), count: item.exercises.length - 1 });

  return (
    <Pressable
      style={({ pressed }) => [styles.recordCard, pressed && { opacity: 0.85 }]}
      onPress={() => navNavigate("ExerciseForm", { id: item.id })}
    >
      <View style={styles.recordRow}>
        <RecordCol icon="time-outline" label={t("records.card.exerciseTime")} value={item.exerciseTime ? localizeDuration(item.exerciseTime) : "-"} />
        <RecordCol icon="walk-outline" label={t("records.card.exerciseType")} value={exerciseName} />
        <RecordCol
          icon="barbell-outline"
          label={t("records.card.totalWeight")}
          value={totalVolume > 0 ? `${totalVolume.toLocaleString()}kg` : "-"}
        />
      </View>
    </Pressable>
  );
}

function RecordCol({ icon, label, value }: {
  icon: string; label: string; value: string;
}) {
  return (
    <View style={styles.recordCol}>
      <Ionicons name={icon} size={13} color={Colors.textMuted} />
      <Text style={styles.recordLabel}>{label}</Text>
      <Text style={styles.recordValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

/* ── 컨디션 카드 ── */
function ConditionRecordCard({ item }: { item: ConditionCheck }) {
  const mainCondition = item.conditions[0] ?? null;
  const mainSoreness = item.muscleSoreness[0] ?? null;
  const soreParts = item.muscleSoreness.filter((m) => m.score > 0);

  return (
    <View style={styles.recordCard}>
      <View style={styles.recordRow}>
        {/* 컨디션 */}
        <View style={styles.recordCol}>
          <Ionicons name="heart-outline" size={13} color={Colors.textMuted} />
          <Text style={styles.recordLabel}>{t("records.card.condition")}</Text>
          {mainCondition ? (
            <View style={styles.conditionValueRow}>
              <Text style={styles.recordValue}>{mainCondition.score.toFixed(1)}</Text>
              <View style={[styles.conditionBadge, { backgroundColor: getConditionLevel(mainCondition.score).color + "20" }]}>
                <Text style={[styles.conditionBadgeText, { color: getConditionLevel(mainCondition.score).color }]}>
                  {getConditionLevel(mainCondition.score).label}
                </Text>
              </View>
            </View>
          ) : (
            <Text style={styles.recordValue}>-</Text>
          )}
        </View>
        {/* 근육통 */}
        <View style={styles.recordCol}>
          <Ionicons name="fitness-outline" size={13} color={Colors.textMuted} />
          <Text style={styles.recordLabel}>{t("records.card.soreness")}</Text>
          {mainSoreness ? (
            <View style={styles.conditionValueRow}>
              <Text style={styles.recordValue}>{mainSoreness.score.toFixed(1)}</Text>
              <View style={[styles.conditionBadge, { backgroundColor: getSorenessLevel(mainSoreness.score).color + "20" }]}>
                <Text style={[styles.conditionBadgeText, { color: getSorenessLevel(mainSoreness.score).color }]}>
                  {getSorenessLevel(mainSoreness.score).label}
                </Text>
              </View>
            </View>
          ) : (
            <Text style={styles.recordValue}>-</Text>
          )}
        </View>
        {/* 근육통 부위 */}
        <View style={styles.recordCol}>
          <Ionicons name="body-outline" size={13} color={Colors.textMuted} />
          <Text style={styles.recordLabel}>{t("records.card.sorenessArea")}</Text>
          <Text style={styles.recordValue} numberOfLines={1}>
            {soreParts.length > 0
              ? soreParts.length === 1
                ? localizeMusclePart(soreParts[0].label)
                : t("records.card.moreParts", { label: localizeMusclePart(soreParts[0].label), count: soreParts.length - 1 })
              : "-"}
          </Text>
        </View>
      </View>
    </View>
  );
}

/* ── 리포트 메트릭 ── */
function ReportMetric({ icon, color, value, label }: {
  icon: string; color: string; value: string; label: string;
}) {
  return (
    <View style={styles.reportMetric}>
      <View style={[styles.reportIconWrap, { backgroundColor: color + "18" }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <Text style={styles.reportValue}>{value}</Text>
      <Text style={styles.reportLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  fab: {
    position: "absolute", right: 20,
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: Colors.accent, alignItems: "center", justifyContent: "center",
    shadowColor: Colors.accent, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35, shadowRadius: 10, elevation: 8,
  },
  scroll: { paddingHorizontal: 16, paddingTop: 20, gap: 0 },

  /* 날짜 헤더 */
  dateHeader: {
    flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 20,
  },
  dateTitle: { fontSize: 17, fontFamily: "Pretendard-Medium", color: Colors.text },
  todayBadge: {
    backgroundColor: "#E6E9EE", borderRadius: 5,
    paddingHorizontal: 6, paddingVertical: 2, flexShrink: 0,
  },
  todayBadgeText: { fontSize: 11, fontFamily: "Pretendard-SemiBold", color: "#8E8E8E" },

  /* 섹션 공통 */
  section: { marginBottom: 20 },
  sectionHeader: {
    flexDirection: "row", justifyContent: "space-between",
    alignItems: "center", marginBottom: 10,
  },
  sectionTitle: { fontSize: 17, fontFamily: "Pretendard-Medium", color: Colors.text },
  seeAllBtn: { flexDirection: "row", alignItems: "center", gap: 2 },
  seeAllText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textMuted },

  /* 빈 상태 카드 */
  emptyCard: {
    backgroundColor: "#fff", borderRadius: 16, paddingHorizontal: 20, paddingVertical: 24,
    ...iosShadow, alignItems: "center", gap: 10,
  },
  emptyCardTitle: {
    fontSize: 13, fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary, lineHeight: 20, textAlign: "center",
  },
  actionBtn: {
    flexDirection: "row", alignItems: "center", gap: 2,
  },
  actionBtnText: {
    fontSize: 13, fontFamily: "Pretendard-SemiBold",
    color: Colors.accent, lineHeight: 16,
  },

  /* 기록 카드 */
  cardList: { gap: 10 },
  recordCard: {
    backgroundColor: "#fff", borderRadius: 16, padding: 16, ...iosShadow,
  },
  recordRow: { flexDirection: "row", gap: 0 },
  recordCol: {
    flex: 1, alignItems: "flex-start", gap: 4,
    paddingHorizontal: 4,
  },
  recordLabel: { fontSize: 10, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  recordValue: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  conditionValueRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  conditionBadge: { borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 },
  conditionBadgeText: { fontSize: 10, fontFamily: "Pretendard-SemiBold" },

  /* 리포트 */
  reportSub: {
    fontSize: 13, fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary, marginBottom: 14,
  },
  reportCard: {
    backgroundColor: "#fff", borderRadius: 16,
    padding: 16, ...iosShadow,
    flexDirection: "row", alignItems: "center", marginBottom: 10,
  },
  reportMetric: { flex: 1, alignItems: "center", gap: 6 },
  reportDivider: { width: 1, height: 48, backgroundColor: Colors.cardBorder },
  reportIconWrap: {
    width: 44, height: 44, borderRadius: 12,
    alignItems: "center", justifyContent: "center",
  },
  reportValue: { fontSize: 20, fontFamily: "Pretendard-Medium", color: Colors.text },
  reportLabel: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted, textAlign: "center" },
});
