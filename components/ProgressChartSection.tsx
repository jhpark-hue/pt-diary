import { Ionicons, MaterialCommunityIcons } from "@/lib/icons";
import React, { useState, useMemo } from "react";
import {
  StyleSheet, Text, View, Pressable, ScrollView, useWindowDimensions,
} from "react-native";
import Svg, {
  Path, Circle, Line, Rect, Text as SvgText,
  Defs, LinearGradient, Stop,
} from "react-native-svg";
import Colors, { iosShadow } from "@/constants/colors";
import type { PTLesson, PersonalExercise, ConditionCheck } from "@/lib/types";
import { t } from "@/lib/i18n";

interface DataPoint { date: string; value: number; label?: string }
interface DualDataPoint { date: string; value1: number; value2: number }

function formatShortDate(dateStr: string) {
  const parts = dateStr.split("-");
  if (parts.length >= 3) return `${parseInt(parts[1])}/${parseInt(parts[2])}`;
  return dateStr;
}

function LineChart({ data, width, height, color, label, unit, showDots = true }: {
  data: DataPoint[]; width: number; height: number;
  color: string; label: string; unit: string; showDots?: boolean;
}) {
  if (data.length === 0) return (
    <View style={[cs.emptyChart, { width, height }]}>
      <Ionicons name="analytics-outline" size={28} color={Colors.textMuted} />
      <Text style={cs.emptyText}>{t("records.chart.noData")}</Text>
    </View>
  );

  const pad = { top: 20, right: 16, bottom: 40, left: 50 };
  const cW = width - pad.left - pad.right;
  const cH = height - pad.top - pad.bottom;
  const values = data.map((d) => d.value);
  const minVal = Math.min(...values); const maxVal = Math.max(...values);
  const range = maxVal - minVal || 1;
  const yMin = minVal - range * 0.1; const yMax = maxVal + range * 0.1;
  const yRange = yMax - yMin || 1;
  const pts = data.map((d, i) => ({
    x: pad.left + (data.length === 1 ? cW / 2 : (i / (data.length - 1)) * cW),
    y: pad.top + cH - ((d.value - yMin) / yRange) * cH, ...d,
  }));
  const pathD = pts.length < 2 ? "" : pts.map((p, i) => (i === 0 ? `M${p.x},${p.y}` : `L${p.x},${p.y}`)).join(" ");
  const areaD = pathD ? pathD + ` L${pts[pts.length - 1].x},${pad.top + cH} L${pts[0].x},${pad.top + cH} Z` : "";
  const yTicks = Array.from({ length: 5 }, (_, i) => yMin + (yRange / 4) * i);
  const step = Math.max(1, Math.floor(data.length / Math.min(data.length, 6)));

  return (
    <View>
      <Text style={cs.chartLabel}>{label}</Text>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={`g-${label}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity="0.3" />
            <Stop offset="1" stopColor={color} stopOpacity="0.02" />
          </LinearGradient>
        </Defs>
        {yTicks.map((v, i) => {
          const y = pad.top + cH - ((v - yMin) / yRange) * cH;
          return (
            <React.Fragment key={i}>
              <Line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke={Colors.divider} strokeWidth={1} />
              <SvgText x={pad.left - 6} y={y + 4} fontSize={10} fill={Colors.textMuted} textAnchor="end">
                {v >= 1000 ? `${(v / 1000).toFixed(1)}k` : Number.isInteger(v) ? v.toString() : v.toFixed(1)}
              </SvgText>
            </React.Fragment>
          );
        })}
        {areaD ? <Path d={areaD} fill={`url(#g-${label})`} /> : null}
        {pathD ? <Path d={pathD} stroke={color} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
        {showDots && pts.map((p, i) => <Circle key={i} cx={p.x} cy={p.y} r={4} fill="#fff" stroke={color} strokeWidth={2} />)}
        {data.map((d, i) => {
          if (i % step !== 0 && i !== data.length - 1) return null;
          const x = pad.left + (data.length === 1 ? cW / 2 : (i / (data.length - 1)) * cW);
          return <SvgText key={i} x={x} y={height - 8} fontSize={9} fill={Colors.textMuted} textAnchor="middle">{formatShortDate(d.date)}</SvgText>;
        })}
      </Svg>
      {data.length > 0 && (
        <View style={cs.statRow}>
          {[
            { label: t("records.chart.stat.recent"), val: data[data.length - 1].value, colored: true },
            { label: t("records.chart.stat.max"), val: maxVal, colored: false },
            { label: t("records.chart.stat.min"), val: minVal, colored: false },
            { label: t("records.chart.stat.avg"), val: values.reduce((a, b) => a + b, 0) / values.length, colored: false },
          ].map(({ label: l, val, colored }) => (
            <View key={l} style={cs.statItem}>
              <Text style={cs.statLabel}>{l}</Text>
              <Text style={[cs.statValue, colored && { color }]}>{val.toFixed(1)}{unit}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function DualLineChart({ data, width, height, color1, color2, label, legend1, legend2, unit1, unit2 }: {
  data: DualDataPoint[]; width: number; height: number;
  color1: string; color2: string; label: string;
  legend1: string; legend2: string; unit1: string; unit2: string;
}) {
  if (data.length === 0) return (
    <View style={[cs.emptyChart, { width, height }]}>
      <Ionicons name="analytics-outline" size={28} color={Colors.textMuted} />
      <Text style={cs.emptyText}>{t("records.chart.noData")}</Text>
    </View>
  );
  const pad = { top: 20, right: 16, bottom: 40, left: 50 };
  const cW = width - pad.left - pad.right; const cH = height - pad.top - pad.bottom;
  const allVals = [...data.map((d) => d.value1), ...data.map((d) => d.value2)].filter((v) => v > 0);
  if (allVals.length === 0) return <View style={[cs.emptyChart, { width, height }]}><Text style={cs.emptyText}>{t("records.chart.noData")}</Text></View>;
  const minVal = Math.min(...allVals); const maxVal = Math.max(...allVals);
  const range = maxVal - minVal || 1;
  const yMin = minVal - range * 0.1; const yMax = maxVal + range * 0.1; const yRange = yMax - yMin || 1;
  const toP = (val: number, i: number) => ({
    x: pad.left + (data.length === 1 ? cW / 2 : (i / (data.length - 1)) * cW),
    y: pad.top + cH - ((val - yMin) / yRange) * cH,
  });
  const pts1 = data.filter((d) => d.value1 > 0).map((d) => toP(d.value1, data.indexOf(d)));
  const pts2 = data.filter((d) => d.value2 > 0).map((d) => toP(d.value2, data.indexOf(d)));
  const toPath = (pts: { x: number; y: number }[]) => pts.map((p, i) => (i === 0 ? `M${p.x},${p.y}` : `L${p.x},${p.y}`)).join(" ");
  const yTicks = Array.from({ length: 5 }, (_, i) => yMin + (yRange / 4) * i);
  const step = Math.max(1, Math.floor(data.length / Math.min(data.length, 6)));

  return (
    <View>
      <Text style={cs.chartLabel}>{label}</Text>
      <View style={cs.legendRow}>
        {[{ color: color1, text: legend1 }, { color: color2, text: legend2 }].map(({ color, text }) => (
          <View key={text} style={cs.legendItem}>
            <View style={[cs.legendDot, { backgroundColor: color }]} />
            <Text style={cs.legendText}>{text}</Text>
          </View>
        ))}
      </View>
      <Svg width={width} height={height}>
        {yTicks.map((v, i) => {
          const y = pad.top + cH - ((v - yMin) / yRange) * cH;
          return (
            <React.Fragment key={i}>
              <Line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke={Colors.divider} strokeWidth={1} />
              <SvgText x={pad.left - 6} y={y + 4} fontSize={10} fill={Colors.textMuted} textAnchor="end">{v.toFixed(1)}</SvgText>
            </React.Fragment>
          );
        })}
        {pts1.length > 1 && <Path d={toPath(pts1)} stroke={color1} strokeWidth={2.5} fill="none" strokeLinecap="round" />}
        {pts2.length > 1 && <Path d={toPath(pts2)} stroke={color2} strokeWidth={2.5} fill="none" strokeLinecap="round" />}
        {pts1.map((p, i) => <Circle key={`a${i}`} cx={p.x} cy={p.y} r={3.5} fill="#fff" stroke={color1} strokeWidth={2} />)}
        {pts2.map((p, i) => <Circle key={`b${i}`} cx={p.x} cy={p.y} r={3.5} fill="#fff" stroke={color2} strokeWidth={2} />)}
        {data.map((d, i) => {
          if (i % step !== 0 && i !== data.length - 1) return null;
          const x = pad.left + (data.length === 1 ? cW / 2 : (i / (data.length - 1)) * cW);
          return <SvgText key={i} x={x} y={height - 8} fontSize={9} fill={Colors.textMuted} textAnchor="middle">{formatShortDate(d.date)}</SvgText>;
        })}
      </Svg>
    </View>
  );
}

function BarChart({ data, width, height, color, label, unit }: {
  data: DataPoint[]; width: number; height: number; color: string; label: string; unit: string;
}) {
  if (data.length === 0) return (
    <View style={[cs.emptyChart, { width, height }]}>
      <Ionicons name="analytics-outline" size={28} color={Colors.textMuted} />
      <Text style={cs.emptyText}>{t("records.chart.noData")}</Text>
    </View>
  );
  const pad = { top: 20, right: 16, bottom: 40, left: 50 };
  const cW = width - pad.left - pad.right; const cH = height - pad.top - pad.bottom;
  const values = data.map((d) => d.value); const maxVal = Math.max(...values, 1);
  const barGap = 4;
  const barWidth = Math.min(32, (cW - barGap * (data.length - 1)) / data.length);
  const totalW = data.length * barWidth + (data.length - 1) * barGap;
  const offX = pad.left + (cW - totalW) / 2;
  const yTicks = Array.from({ length: 5 }, (_, i) => (maxVal / 4) * i);

  return (
    <View>
      <Text style={cs.chartLabel}>{label}</Text>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={`bg-${label}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity="0.9" />
            <Stop offset="1" stopColor={color} stopOpacity="0.5" />
          </LinearGradient>
        </Defs>
        {yTicks.map((v, i) => {
          const y = pad.top + cH - (v / maxVal) * cH;
          return (
            <React.Fragment key={i}>
              <Line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke={Colors.divider} strokeWidth={1} />
              <SvgText x={pad.left - 6} y={y + 4} fontSize={10} fill={Colors.textMuted} textAnchor="end">{Number.isInteger(v) ? v.toString() : v.toFixed(1)}</SvgText>
            </React.Fragment>
          );
        })}
        {data.map((d, i) => {
          const bH = (d.value / maxVal) * cH;
          const x = offX + i * (barWidth + barGap);
          const y = pad.top + cH - bH;
          return (
            <React.Fragment key={i}>
              <Rect x={x} y={y} width={barWidth} height={bH} rx={3} fill={`url(#bg-${label})`} />
              <SvgText x={x + barWidth / 2} y={height - 8} fontSize={9} fill={Colors.textMuted} textAnchor="middle">{d.label || formatShortDate(d.date)}</SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
      {data.length > 0 && (
        <View style={cs.statRow}>
          <View style={cs.statItem}>
            <Text style={cs.statLabel}>{t("records.chart.stat.total")}</Text>
            <Text style={[cs.statValue, { color }]}>{values.reduce((a, b) => a + b, 0)}{unit}</Text>
          </View>
          <View style={cs.statItem}>
            <Text style={cs.statLabel}>{t("records.chart.stat.avg")}</Text>
            <Text style={cs.statValue}>{(values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)}{unit}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

type TabKey = "volume" | "weight" | "bodyComp" | "condition" | "frequency";
const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: "volume", label: t("records.chart.tabs.volume"), icon: "barbell" },
  { key: "weight", label: t("records.chart.tabs.weight"), icon: "body" },
  { key: "bodyComp", label: t("records.chart.tabs.bodyComp"), icon: "pulse" },
  { key: "condition", label: t("records.chart.tabs.condition"), icon: "heart" },
  { key: "frequency", label: t("records.chart.tabs.frequency"), icon: "calendar" },
];

export function ProgressChartSection({
  ptLessons,
  exercises,
  conditions,
}: {
  ptLessons: PTLesson[];
  exercises: PersonalExercise[];
  conditions: ConditionCheck[];
}) {
  const { width: screenWidth } = useWindowDimensions();
  const [activeTab, setActiveTab] = useState<TabKey>("volume");
  const chartWidth = screenWidth - 32 - 32;
  const chartHeight = 220;

  const volumeData = useMemo<DataPoint[]>(() => {
    const all: DataPoint[] = [];
    ptLessons.forEach((l) => { const v = l.exercises.reduce((a, e) => a + (e.volume || 0), 0); if (v > 0) all.push({ date: l.date, value: v }); });
    exercises.forEach((e) => { const v = e.exercises.reduce((a, ex) => a + (ex.volume || 0), 0); if (v > 0) all.push({ date: e.date, value: v }); });
    return all.sort((a, b) => a.date.localeCompare(b.date)).slice(-30);
  }, [ptLessons, exercises]);

  const weightData = useMemo<DataPoint[]>(() =>
    exercises.filter((e) => e.bodyComp?.morningWeight > 0)
      .map((e) => ({ date: e.date, value: e.bodyComp.morningWeight })).slice(-30),
    [exercises]);

  const bodyCompData = useMemo<DualDataPoint[]>(() =>
    exercises.filter((e) => e.bodyComp && (e.bodyComp.skeletalMuscle > 0 || e.bodyComp.bodyFatPercent > 0))
      .map((e) => ({ date: e.date, value1: e.bodyComp.skeletalMuscle || 0, value2: e.bodyComp.bodyFatPercent || 0 })).slice(-30),
    [exercises]);

  const conditionData = useMemo<DataPoint[]>(() =>
    conditions.map((c) => {
      const scores = c.conditions.filter((ci) => ci.score > 0).map((ci) => ci.score);
      if (scores.length === 0) return null;
      return { date: c.date, value: scores.reduce((a, b) => a + b, 0) / scores.length };
    }).filter(Boolean) as DataPoint[],
    [conditions]);

  const frequencyData = useMemo<DataPoint[]>(() => {
    const weekMap = new Map<string, number>();
    [...ptLessons.map((l) => l.date), ...exercises.map((e) => e.date)].sort().forEach((ds) => {
      const d = new Date(ds); const ws = new Date(d); ws.setDate(d.getDate() - d.getDay());
      const key = `${ws.getFullYear()}-${String(ws.getMonth() + 1).padStart(2, "0")}-${String(ws.getDate()).padStart(2, "0")}`;
      weekMap.set(key, (weekMap.get(key) || 0) + 1);
    });
    return Array.from(weekMap.entries()).sort(([a], [b]) => a.localeCompare(b)).slice(-12)
      .map(([date, count]) => ({ date, value: count, label: formatShortDate(date) }));
  }, [ptLessons, exercises]);

  const insightText = useMemo(() => {
    if (activeTab === "volume" && volumeData.length >= 2) {
      const last = volumeData[volumeData.length - 1].value;
      const prev = volumeData[volumeData.length - 2].value;
      if (last > prev) return t("records.chart.insight.volumeUp", { diff: (last - prev).toFixed(0) });
      if (last < prev) return t("records.chart.insight.volumeDown", { diff: (prev - last).toFixed(0) });
      return t("records.chart.insight.volumeSame");
    }
    if (activeTab === "weight" && weightData.length >= 2) {
      const diff = weightData[weightData.length - 1].value - weightData[0].value;
      if (Math.abs(diff) < 0.1) return t("records.chart.insight.weightStable");
      return diff > 0
        ? t("records.chart.insight.weightUp", { diff: diff.toFixed(1) })
        : t("records.chart.insight.weightDown", { diff: Math.abs(diff).toFixed(1) });
    }
    if (activeTab === "condition" && conditionData.length >= 2) {
      const avg = conditionData.reduce((a, d) => a + d.value, 0) / conditionData.length;
      const last = conditionData[conditionData.length - 1].value;
      return last >= avg
        ? t("records.chart.insight.conditionGood", { avg: avg.toFixed(1) })
        : t("records.chart.insight.conditionBad", { avg: avg.toFixed(1) });
    }
    if (activeTab === "frequency" && frequencyData.length >= 2) {
      const avg = frequencyData.reduce((a, d) => a + d.value, 0) / frequencyData.length;
      const tip = avg >= 3 ? t("records.chart.insight.frequencyTipGood") : t("records.chart.insight.frequencyTipMore");
      return t("records.chart.insight.frequency", { avg: avg.toFixed(1), tip });
    }
    return null;
  }, [activeTab, volumeData, weightData, conditionData, frequencyData]);

  return (
    <View style={s.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.tabContent}
        style={s.tabScroll}
      >
        {TABS.map((tab) => (
          <Pressable
            key={tab.key}
            style={[s.tabBtn, activeTab === tab.key && s.tabBtnActive]}
            onPress={() => setActiveTab(tab.key)}
          >
            <Ionicons name={tab.icon as any} size={14} color={activeTab === tab.key ? Colors.white : Colors.textSecondary} />
            <Text style={[s.tabBtnText, activeTab === tab.key && s.tabBtnTextActive]}>{tab.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={s.chartCard}>
        {activeTab === "volume" && <LineChart data={volumeData} width={chartWidth} height={chartHeight} color={Colors.accent} label={t("records.chart.label.volume")} unit="kg" />}
        {activeTab === "weight" && <LineChart data={weightData} width={chartWidth} height={chartHeight} color={Colors.info} label={t("records.chart.label.weight")} unit="kg" />}
        {activeTab === "bodyComp" && <DualLineChart data={bodyCompData} width={chartWidth} height={chartHeight} color1={Colors.success} color2={Colors.warning} label={t("records.chart.label.bodyComp")} legend1={t("records.chart.legend.skeletalMuscle")} legend2={t("records.chart.legend.bodyFat")} unit1="kg" unit2="%" />}
        {activeTab === "condition" && <LineChart data={conditionData} width={chartWidth} height={chartHeight} color="#8B5CF6" label={t("records.chart.label.condition")} unit={t("records.chart.unit.point")} />}
        {activeTab === "frequency" && <BarChart data={frequencyData} width={chartWidth} height={chartHeight} color={Colors.success} label={t("records.chart.label.frequency")} unit={t("records.chart.unit.count")} />}
      </View>

      {insightText && (
        <View style={s.insightCard}>
          <MaterialCommunityIcons name="lightbulb-outline" size={18} color="#D4AF37" />
          <Text style={s.insightText}>{insightText}</Text>
        </View>
      )}
    </View>
  );
}

const cs = StyleSheet.create({
  emptyChart: { justifyContent: "center", alignItems: "center", gap: 8 },
  emptyText: { color: Colors.textMuted, fontSize: 13 },
  chartLabel: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 8 },
  legendRow: { flexDirection: "row", gap: 16, marginBottom: 8 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 11, color: Colors.textSecondary },
  statRow: { flexDirection: "row", justifyContent: "space-around", marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.divider },
  statItem: { alignItems: "center", gap: 2 },
  statLabel: { fontSize: 10, color: Colors.textMuted },
  statValue: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text },
});

const s = StyleSheet.create({
  wrap: { gap: 12 },
  tabScroll: { marginBottom: 0 },
  tabContent: { gap: 8, paddingRight: 4 },
  tabBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  tabBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  tabBtnText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  tabBtnTextActive: { color: Colors.white },
  chartCard: {
    backgroundColor: "#fff", borderRadius: 16, padding: 16, ...iosShadow,
  },
  insightCard: {
    backgroundColor: "#FFFDF5", borderRadius: 12, padding: 14,
    flexDirection: "row", alignItems: "flex-start", gap: 10,
    borderWidth: 1, borderColor: "#F0E6C8",
  },
  insightText: { flex: 1, fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.text, lineHeight: 20 },
});
