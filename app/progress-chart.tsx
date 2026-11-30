import { Ionicons, MaterialCommunityIcons } from "@/lib/icons";
import React, { useState, useEffect, useMemo } from "react";
import {
  StyleSheet, Text, View, ScrollView, Pressable, Platform,
  ActivityIndicator, useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navGoBack } from "@/src/navigation/navigationRef";
import Svg, { Path, Circle, Line, Rect, Text as SvgText, Defs, LinearGradient, Stop } from "react-native-svg";
import Colors from "@/constants/colors";
import ParallaxBackground from "@/components/ParallaxBackground";
import { getPTLessons, getPersonalExercises, getConditionChecks } from "@/lib/storage";
import type { PTLesson, PersonalExercise, ConditionCheck } from "@/lib/types";
import type { DataPoint, DualDataPoint } from "@/types/workout";

type TabKey = "volume" | "weight" | "bodyComp" | "condition" | "frequency";

function formatShortDate(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length >= 3) return `${parseInt(parts[1])}/${parseInt(parts[2])}`;
  return dateStr;
}

function LineChart({
  data,
  width,
  height,
  color,
  label,
  unit,
  showDots = true,
}: {
  data: DataPoint[];
  width: number;
  height: number;
  color: string;
  label: string;
  unit: string;
  showDots?: boolean;
}) {
  if (data.length === 0) {
    return (
      <View style={[chartStyles.emptyChart, { width, height }]}>
        <Ionicons name="analytics-outline" size={28} color={Colors.textMuted} />
        <Text style={chartStyles.emptyText}>데이터가 없어요</Text>
      </View>
    );
  }

  const padding = { top: 20, right: 16, bottom: 40, left: 50 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const values = data.map((d) => d.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = maxVal - minVal || 1;
  const yMin = minVal - range * 0.1;
  const yMax = maxVal + range * 0.1;
  const yRange = yMax - yMin || 1;

  const points = data.map((d, i) => ({
    x: padding.left + (data.length === 1 ? chartW / 2 : (i / (data.length - 1)) * chartW),
    y: padding.top + chartH - ((d.value - yMin) / yRange) * chartH,
    ...d,
  }));

  let pathD = "";
  if (points.length === 1) {
    pathD = "";
  } else {
    pathD = points.map((p, i) => (i === 0 ? `M${p.x},${p.y}` : `L${p.x},${p.y}`)).join(" ");
  }

  let areaD = "";
  if (points.length > 1) {
    areaD = pathD + ` L${points[points.length - 1].x},${padding.top + chartH} L${points[0].x},${padding.top + chartH} Z`;
  }

  const yTicks = 5;
  const yTickValues = Array.from({ length: yTicks }, (_, i) => yMin + (yRange / (yTicks - 1)) * i);

  const maxLabels = Math.min(data.length, 6);
  const step = Math.max(1, Math.floor(data.length / maxLabels));

  return (
    <View>
      <Text style={chartStyles.chartLabel}>{label}</Text>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={`grad-${label}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity="0.3" />
            <Stop offset="1" stopColor={color} stopOpacity="0.02" />
          </LinearGradient>
        </Defs>

        {yTickValues.map((v, i) => {
          const y = padding.top + chartH - ((v - yMin) / yRange) * chartH;
          return (
            <React.Fragment key={i}>
              <Line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke={Colors.divider} strokeWidth={1} />
              <SvgText x={padding.left - 6} y={y + 4} fontSize={10} fill={Colors.textMuted} textAnchor="end">
                {v >= 1000 ? `${(v / 1000).toFixed(1)}k` : Number.isInteger(v) ? v.toString() : v.toFixed(1)}
              </SvgText>
            </React.Fragment>
          );
        })}

        {areaD ? <Path d={areaD} fill={`url(#grad-${label})`} /> : null}
        {pathD ? <Path d={pathD} stroke={color} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}

        {showDots &&
          points.map((p, i) => (
            <Circle key={i} cx={p.x} cy={p.y} r={4} fill={Colors.white} stroke={color} strokeWidth={2} />
          ))}

        {data.map((d, i) => {
          if (i % step !== 0 && i !== data.length - 1) return null;
          const x = padding.left + (data.length === 1 ? chartW / 2 : (i / (data.length - 1)) * chartW);
          return (
            <SvgText
              key={i}
              x={x}
              y={height - 8}
              fontSize={9}
              fill={Colors.textMuted}
              textAnchor="middle"
            >
              {formatShortDate(d.date)}
            </SvgText>
          );
        })}
      </Svg>
      {data.length > 0 && (
        <View style={chartStyles.statRow}>
          <View style={chartStyles.statItem}>
            <Text style={chartStyles.statLabel}>최근</Text>
            <Text style={[chartStyles.statValue, { color }]}>{data[data.length - 1].value.toFixed(1)}{unit}</Text>
          </View>
          <View style={chartStyles.statItem}>
            <Text style={chartStyles.statLabel}>최고</Text>
            <Text style={chartStyles.statValue}>{maxVal.toFixed(1)}{unit}</Text>
          </View>
          <View style={chartStyles.statItem}>
            <Text style={chartStyles.statLabel}>최저</Text>
            <Text style={chartStyles.statValue}>{minVal.toFixed(1)}{unit}</Text>
          </View>
          <View style={chartStyles.statItem}>
            <Text style={chartStyles.statLabel}>평균</Text>
            <Text style={chartStyles.statValue}>{(values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)}{unit}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

function DualLineChart({
  data,
  width,
  height,
  color1,
  color2,
  label,
  legend1,
  legend2,
  unit1,
  unit2,
}: {
  data: DualDataPoint[];
  width: number;
  height: number;
  color1: string;
  color2: string;
  label: string;
  legend1: string;
  legend2: string;
  unit1: string;
  unit2: string;
}) {
  if (data.length === 0) {
    return (
      <View style={[chartStyles.emptyChart, { width, height }]}>
        <Ionicons name="analytics-outline" size={28} color={Colors.textMuted} />
        <Text style={chartStyles.emptyText}>데이터가 없어요</Text>
      </View>
    );
  }

  const padding = { top: 20, right: 16, bottom: 40, left: 50 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const allVals = [...data.map((d) => d.value1), ...data.map((d) => d.value2)].filter((v) => v > 0);
  if (allVals.length === 0) {
    return (
      <View style={[chartStyles.emptyChart, { width, height }]}>
        <Ionicons name="analytics-outline" size={28} color={Colors.textMuted} />
        <Text style={chartStyles.emptyText}>데이터가 없어요</Text>
      </View>
    );
  }

  const minVal = Math.min(...allVals);
  const maxVal = Math.max(...allVals);
  const range = maxVal - minVal || 1;
  const yMin = minVal - range * 0.1;
  const yMax = maxVal + range * 0.1;
  const yRange = yMax - yMin || 1;

  const toPoint = (val: number, i: number) => ({
    x: padding.left + (data.length === 1 ? chartW / 2 : (i / (data.length - 1)) * chartW),
    y: padding.top + chartH - ((val - yMin) / yRange) * chartH,
  });

  const points1 = data.filter((d) => d.value1 > 0).map((d, i) => toPoint(d.value1, data.indexOf(d)));
  const points2 = data.filter((d) => d.value2 > 0).map((d, i) => toPoint(d.value2, data.indexOf(d)));

  const toPath = (pts: { x: number; y: number }[]) =>
    pts.map((p, i) => (i === 0 ? `M${p.x},${p.y}` : `L${p.x},${p.y}`)).join(" ");

  const yTicks = 5;
  const yTickValues = Array.from({ length: yTicks }, (_, i) => yMin + (yRange / (yTicks - 1)) * i);

  const maxLabels = Math.min(data.length, 6);
  const step = Math.max(1, Math.floor(data.length / maxLabels));

  return (
    <View>
      <Text style={chartStyles.chartLabel}>{label}</Text>
      <View style={chartStyles.legendRow}>
        <View style={chartStyles.legendItem}>
          <View style={[chartStyles.legendDot, { backgroundColor: color1 }]} />
          <Text style={chartStyles.legendText}>{legend1}</Text>
        </View>
        <View style={chartStyles.legendItem}>
          <View style={[chartStyles.legendDot, { backgroundColor: color2 }]} />
          <Text style={chartStyles.legendText}>{legend2}</Text>
        </View>
      </View>
      <Svg width={width} height={height}>
        {yTickValues.map((v, i) => {
          const y = padding.top + chartH - ((v - yMin) / yRange) * chartH;
          return (
            <React.Fragment key={i}>
              <Line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke={Colors.divider} strokeWidth={1} />
              <SvgText x={padding.left - 6} y={y + 4} fontSize={10} fill={Colors.textMuted} textAnchor="end">
                {v.toFixed(1)}
              </SvgText>
            </React.Fragment>
          );
        })}

        {points1.length > 1 && <Path d={toPath(points1)} stroke={color1} strokeWidth={2.5} fill="none" strokeLinecap="round" />}
        {points2.length > 1 && <Path d={toPath(points2)} stroke={color2} strokeWidth={2.5} fill="none" strokeLinecap="round" />}

        {points1.map((p, i) => (
          <Circle key={`a${i}`} cx={p.x} cy={p.y} r={3.5} fill={Colors.white} stroke={color1} strokeWidth={2} />
        ))}
        {points2.map((p, i) => (
          <Circle key={`b${i}`} cx={p.x} cy={p.y} r={3.5} fill={Colors.white} stroke={color2} strokeWidth={2} />
        ))}

        {data.map((d, i) => {
          if (i % step !== 0 && i !== data.length - 1) return null;
          const x = padding.left + (data.length === 1 ? chartW / 2 : (i / (data.length - 1)) * chartW);
          return (
            <SvgText key={i} x={x} y={height - 8} fontSize={9} fill={Colors.textMuted} textAnchor="middle">
              {formatShortDate(d.date)}
            </SvgText>
          );
        })}
      </Svg>
    </View>
  );
}

function BarChart({
  data,
  width,
  height,
  color,
  label,
  unit,
}: {
  data: DataPoint[];
  width: number;
  height: number;
  color: string;
  label: string;
  unit: string;
}) {
  if (data.length === 0) {
    return (
      <View style={[chartStyles.emptyChart, { width, height }]}>
        <Ionicons name="analytics-outline" size={28} color={Colors.textMuted} />
        <Text style={chartStyles.emptyText}>데이터가 없어요</Text>
      </View>
    );
  }

  const padding = { top: 20, right: 16, bottom: 40, left: 50 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const values = data.map((d) => d.value);
  const maxVal = Math.max(...values, 1);

  const barGap = 4;
  const barWidth = Math.min(32, (chartW - barGap * (data.length - 1)) / data.length);
  const totalBarsWidth = data.length * barWidth + (data.length - 1) * barGap;
  const offsetX = padding.left + (chartW - totalBarsWidth) / 2;

  const yTicks = 5;
  const yTickValues = Array.from({ length: yTicks }, (_, i) => (maxVal / (yTicks - 1)) * i);

  return (
    <View>
      <Text style={chartStyles.chartLabel}>{label}</Text>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={`bar-grad-${label}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity="0.9" />
            <Stop offset="1" stopColor={color} stopOpacity="0.5" />
          </LinearGradient>
        </Defs>

        {yTickValues.map((v, i) => {
          const y = padding.top + chartH - (v / maxVal) * chartH;
          return (
            <React.Fragment key={i}>
              <Line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke={Colors.divider} strokeWidth={1} />
              <SvgText x={padding.left - 6} y={y + 4} fontSize={10} fill={Colors.textMuted} textAnchor="end">
                {Number.isInteger(v) ? v.toString() : v.toFixed(1)}
              </SvgText>
            </React.Fragment>
          );
        })}

        {data.map((d, i) => {
          const barH = (d.value / maxVal) * chartH;
          const x = offsetX + i * (barWidth + barGap);
          const y = padding.top + chartH - barH;
          return (
            <React.Fragment key={i}>
              <Rect x={x} y={y} width={barWidth} height={barH} rx={3} fill={`url(#bar-grad-${label})`} />
              <SvgText x={x + barWidth / 2} y={height - 8} fontSize={9} fill={Colors.textMuted} textAnchor="middle">
                {d.label || formatShortDate(d.date)}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
      {data.length > 0 && (
        <View style={chartStyles.statRow}>
          <View style={chartStyles.statItem}>
            <Text style={chartStyles.statLabel}>총합</Text>
            <Text style={[chartStyles.statValue, { color }]}>{values.reduce((a, b) => a + b, 0)}{unit}</Text>
          </View>
          <View style={chartStyles.statItem}>
            <Text style={chartStyles.statLabel}>평균</Text>
            <Text style={chartStyles.statValue}>{(values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)}{unit}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: "volume", label: "볼륨", icon: "barbell" },
  { key: "weight", label: "체중", icon: "body" },
  { key: "bodyComp", label: "체성분", icon: "pulse" },
  { key: "condition", label: "컨디션", icon: "heart" },
  { key: "frequency", label: "빈도", icon: "calendar" },
];

export default function ProgressChartScreen() {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const [activeTab, setActiveTab] = useState<TabKey>("volume");
  const [loading, setLoading] = useState(true);
  const [ptLessons, setPtLessons] = useState<PTLesson[]>([]);
  const [personalExercises, setPersonalExercises] = useState<PersonalExercise[]>([]);
  const [conditionChecks, setConditionChecks] = useState<ConditionCheck[]>([]);

  useEffect(() => {
    async function load() {
      try {
        const [pt, pe, cc] = await Promise.all([
          getPTLessons(),
          getPersonalExercises(),
          getConditionChecks(),
        ]);
        setPtLessons(pt.sort((a, b) => a.date.localeCompare(b.date)));
        setPersonalExercises(pe.sort((a, b) => a.date.localeCompare(b.date)));
        setConditionChecks(cc.sort((a, b) => a.date.localeCompare(b.date)));
      } catch (err) {
        console.error("Failed to load data:", err);
      }
      setLoading(false);
    }
    load();
  }, []);

  const chartWidth = Math.min(screenWidth - 40, 500);
  const chartHeight = 220;

  const volumeData = useMemo<DataPoint[]>(() => {
    const all: DataPoint[] = [];
    ptLessons.forEach((l) => {
      const totalVol = l.exercises.reduce((acc, ex) => acc + (ex.volume || 0), 0);
      if (totalVol > 0) all.push({ date: l.date, value: totalVol });
    });
    personalExercises.forEach((e) => {
      const totalVol = e.exercises.reduce((acc, ex) => acc + (ex.volume || 0), 0);
      if (totalVol > 0) all.push({ date: e.date, value: totalVol });
    });
    return all.sort((a, b) => a.date.localeCompare(b.date)).slice(-30);
  }, [ptLessons, personalExercises]);

  const weightData = useMemo<DataPoint[]>(() => {
    return personalExercises
      .filter((e) => e.bodyComp?.morningWeight > 0)
      .map((e) => ({ date: e.date, value: e.bodyComp.morningWeight }))
      .slice(-30);
  }, [personalExercises]);

  const bodyCompData = useMemo<DualDataPoint[]>(() => {
    return personalExercises
      .filter((e) => e.bodyComp && (e.bodyComp.skeletalMuscle > 0 || e.bodyComp.bodyFatPercent > 0))
      .map((e) => ({
        date: e.date,
        value1: e.bodyComp.skeletalMuscle || 0,
        value2: e.bodyComp.bodyFatPercent || 0,
      }))
      .slice(-30);
  }, [personalExercises]);

  const conditionData = useMemo<DataPoint[]>(() => {
    return conditionChecks
      .map((c) => {
        const scores = c.conditions.filter((ci) => ci.score > 0).map((ci) => ci.score);
        if (scores.length === 0) return null;
        return {
          date: c.date,
          value: scores.reduce((a, b) => a + b, 0) / scores.length,
        };
      })
      .filter(Boolean) as DataPoint[];
  }, [conditionChecks]);

  const frequencyData = useMemo<DataPoint[]>(() => {
    const weekMap = new Map<string, number>();
    const allDates = [
      ...ptLessons.map((l) => l.date),
      ...personalExercises.map((e) => e.date),
    ].sort();

    allDates.forEach((dateStr) => {
      const d = new Date(dateStr);
      const weekStart = new Date(d);
      weekStart.setDate(d.getDate() - d.getDay());
      const key = `${weekStart.getFullYear()}-${String(weekStart.getMonth() + 1).padStart(2, "0")}-${String(weekStart.getDate()).padStart(2, "0")}`;
      weekMap.set(key, (weekMap.get(key) || 0) + 1);
    });

    return Array.from(weekMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([date, count]) => ({ date, value: count, label: formatShortDate(date) }));
  }, [ptLessons, personalExercises]);

  const totalWorkouts = ptLessons.length + personalExercises.length;
  const totalVolume = [...ptLessons, ...personalExercises].reduce(
    (acc, w) => acc + ("exercises" in w ? w.exercises.reduce((a, ex) => a + (ex.volume || 0), 0) : 0),
    0
  );

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 }]}>
      <ParallaxBackground />
      <View style={styles.header}>
        <Pressable onPress={() => navGoBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.title}>피트니스 프로그레스</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={Colors.accent} />
          <Text style={styles.loadingText}>데이터 로딩 중...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 20 : insets.bottom + 20 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Ionicons name="fitness" size={20} color={Colors.accent} />
              <Text style={styles.summaryValue}>{totalWorkouts}</Text>
              <Text style={styles.summaryLabel}>총 운동 횟수</Text>
            </View>
            <View style={styles.summaryCard}>
              <MaterialCommunityIcons name="weight-lifter" size={20} color={Colors.info} />
              <Text style={styles.summaryValue}>{totalVolume >= 1000 ? `${(totalVolume / 1000).toFixed(1)}k` : totalVolume}</Text>
              <Text style={styles.summaryLabel}>총 볼륨 (kg)</Text>
            </View>
            <View style={styles.summaryCard}>
              <Ionicons name="calendar" size={20} color={Colors.success} />
              <Text style={styles.summaryValue}>{conditionChecks.length}</Text>
              <Text style={styles.summaryLabel}>컨디션 체크</Text>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabScrollContent}
            style={styles.tabScroll}
          >
            {TABS.map((tab) => (
              <Pressable
                key={tab.key}
                style={[styles.tabBtn, activeTab === tab.key && styles.tabBtnActive]}
                onPress={() => setActiveTab(tab.key)}
              >
                <Ionicons
                  name={tab.icon as any}
                  size={16}
                  color={activeTab === tab.key ? Colors.white : Colors.textSecondary}
                />
                <Text style={[styles.tabBtnText, activeTab === tab.key && styles.tabBtnTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.chartCard}>
            {activeTab === "volume" && (
              <LineChart
                data={volumeData}
                width={chartWidth}
                height={chartHeight}
                color={Colors.accent}
                label="운동 볼륨 추이 (kg)"
                unit="kg"
              />
            )}
            {activeTab === "weight" && (
              <LineChart
                data={weightData}
                width={chartWidth}
                height={chartHeight}
                color={Colors.info}
                label="체중 변화 (kg)"
                unit="kg"
              />
            )}
            {activeTab === "bodyComp" && (
              <DualLineChart
                data={bodyCompData}
                width={chartWidth}
                height={chartHeight}
                color1={Colors.success}
                color2={Colors.warning}
                label="체성분 변화"
                legend1="골격근량 (kg)"
                legend2="체지방률 (%)"
                unit1="kg"
                unit2="%"
              />
            )}
            {activeTab === "condition" && (
              <LineChart
                data={conditionData}
                width={chartWidth}
                height={chartHeight}
                color="#8B5CF6"
                label="컨디션 점수 추이"
                unit="점"
              />
            )}
            {activeTab === "frequency" && (
              <BarChart
                data={frequencyData}
                width={chartWidth}
                height={chartHeight}
                color={Colors.success}
                label="주간 운동 빈도 (회)"
                unit="회"
              />
            )}
          </View>

          {activeTab === "volume" && volumeData.length >= 2 && (
            <View style={styles.insightCard}>
              <MaterialCommunityIcons name="lightbulb-outline" size={18} color="#D4AF37" />
              <Text style={styles.insightText}>
                {volumeData[volumeData.length - 1].value > volumeData[volumeData.length - 2].value
                  ? `지난 운동 대비 볼륨이 ${(volumeData[volumeData.length - 1].value - volumeData[volumeData.length - 2].value).toFixed(0)}kg 늘었어요. 꾸준히 성장하고 있어요!`
                  : volumeData[volumeData.length - 1].value < volumeData[volumeData.length - 2].value
                    ? `지난 운동 대비 볼륨이 ${(volumeData[volumeData.length - 2].value - volumeData[volumeData.length - 1].value).toFixed(0)}kg 줄었어요. 컨디션을 점검해 보세요.`
                    : "운동 볼륨을 잘 유지하고 있어요!"}
              </Text>
            </View>
          )}

          {activeTab === "weight" && weightData.length >= 2 && (
            <View style={styles.insightCard}>
              <MaterialCommunityIcons name="lightbulb-outline" size={18} color="#D4AF37" />
              <Text style={styles.insightText}>
                {(() => {
                  const first = weightData[0].value;
                  const last = weightData[weightData.length - 1].value;
                  const diff = last - first;
                  if (Math.abs(diff) < 0.1) return "체중을 안정적으로 유지하고 있어요.";
                  return diff > 0
                    ? `첫 기록 대비 ${diff.toFixed(1)}kg 늘었어요.`
                    : `첫 기록 대비 ${Math.abs(diff).toFixed(1)}kg 줄었어요.`;
                })()}
              </Text>
            </View>
          )}

          {activeTab === "condition" && conditionData.length >= 2 && (
            <View style={styles.insightCard}>
              <MaterialCommunityIcons name="lightbulb-outline" size={18} color="#D4AF37" />
              <Text style={styles.insightText}>
                {(() => {
                  const avg = conditionData.reduce((a, d) => a + d.value, 0) / conditionData.length;
                  const last = conditionData[conditionData.length - 1].value;
                  if (last >= avg) return `최근 컨디션이 평균(${avg.toFixed(1)}) 이상으로 좋은 상태입니다.`;
                  return `최근 컨디션이 평균(${avg.toFixed(1)}) 이하입니다. 충분한 휴식을 권장합니다.`;
                })()}
              </Text>
            </View>
          )}

          {activeTab === "frequency" && frequencyData.length >= 2 && (
            <View style={styles.insightCard}>
              <MaterialCommunityIcons name="lightbulb-outline" size={18} color="#D4AF37" />
              <Text style={styles.insightText}>
                {(() => {
                  const avg = frequencyData.reduce((a, d) => a + d.value, 0) / frequencyData.length;
                  return `주당 평균 ${avg.toFixed(1)}회 운동하고 있습니다. ${avg >= 3 ? "꾸준히 잘하고 있어요!" : "주 3회 이상을 목표로 해보세요!"}`;
                })()}
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const chartStyles = StyleSheet.create({
  emptyChart: {
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: 13,
  },
  chartLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: Colors.text,
    marginBottom: 8,
  },
  legendRow: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 8,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  statRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  statItem: {
    alignItems: "center",
    gap: 2,
  },
  statLabel: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  statValue: {
    fontSize: 14,
    fontWeight: "700",
    color: Colors.text,
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.text,
  },
  scrollView: {
    flex: 1,
  },
  loadingWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  loadingText: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
  summaryRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 16,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 14,
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: "800",
    color: Colors.text,
  },
  summaryLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  tabScroll: {
    marginBottom: 16,
  },
  tabScrollContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  tabBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  tabBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  tabBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: Colors.textSecondary,
  },
  tabBtnTextActive: {
    color: Colors.white,
  },
  chartCard: {
    marginHorizontal: 20,
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    marginBottom: 16,
  },
  insightCard: {
    marginHorizontal: 20,
    backgroundColor: "#FFFDF5",
    borderRadius: 12,
    padding: 14,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderWidth: 1,
    borderColor: "#F0E6C8",
    marginBottom: 16,
  },
  insightText: {
    flex: 1,
    fontSize: 13,
    color: Colors.text,
    lineHeight: 20,
  },
});
