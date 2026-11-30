import { t } from "@/lib/i18n";
import { v4 as uuidv4 } from "uuid";
import { DAYS_KR } from "./types";

export function generateId(): string {
  return uuidv4();
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const dayOfWeek = DAYS_KR[d.getDay()];
  return `${month}/${day} (${dayOfWeek})`;
}

export function getTodayString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getDayOfWeek(dateStr: string): string {
  const d = new Date(dateStr);
  return DAYS_KR[d.getDay()];
}

export function calculateVolume(sets: { weight: number; reps: number }[]): number {
  return sets.reduce((acc, s) => acc + (s.weight || 0) * (s.reps || 0), 0);
}

export function kgToLb(kg: number): number {
  return Math.round(kg * 2.20462 * 10) / 10;
}

export function estimate1RM(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

export function calcExerciseStats(sets: { weight: number; reps: number }[]) {
  const volume = calculateVolume(sets);
  const maxSet = sets.reduce(
    (best, s) => (s.weight > best.weight ? s : best),
    { weight: 0, reps: 0 },
  );
  const lbWeight = kgToLb(maxSet.weight);
  const estimated1RM = estimate1RM(maxSet.weight, maxSet.reps);
  return { volume, lbWeight, estimated1RM, maxWeight: maxSet.weight };
}

export function getScoreColor(score: number): string {
  const colors: Record<number, string> = {
    1: "#EF4444",
    2: "#F59E0B",
    3: "#3B82F6",
    4: "#22C55E",
    5: "#8B5CF6",
  };
  return colors[score] || "#9CA3AF";
}

export function getScoreLabel(score: number): string {
  const labels: Record<number, string> = {
    1: "매우 나쁨",
    2: "나쁨",
    3: "보통",
    4: "좋음",
    5: "매우 좋음",
  };
  return labels[score] || "";
}

// ─── 컨디션/근육통 점수 → 라벨/색상 공통 기준 ───
// 컨디션: 1=매우 나쁨 ~ 5=매우 좋음 (높을수록 좋음). 평균값 등 소수 점수 허용.
export function getConditionLevel(score: number): { label: string; color: string } {
  if (score <= 0) return { label: "-", color: "#9CA3AF" };
  if (score <= 1.5) return { label: t("records.condition.veryBad", { defaultValue: "매우 나쁨" }), color: "#EF4444" };
  if (score <= 2.5) return { label: t("records.condition.bad", { defaultValue: "나쁨" }), color: "#F59E0B" };
  if (score <= 3.5) return { label: t("records.condition.normal", { defaultValue: "보통" }), color: "#3B82F6" };
  if (score <= 4.5) return { label: t("records.condition.good", { defaultValue: "좋음" }), color: "#22C55E" };
  return { label: t("records.condition.veryGood", { defaultValue: "매우 좋음" }), color: "#8B5CF6" };
}

// 근육통: 1=전혀 없음 ~ 4=심함 (높을수록 아픔). 평균값 등 소수 점수 허용.
export function getSorenessLevel(score: number): { label: string; color: string } {
  if (score <= 0) return { label: "-", color: "#9CA3AF" };
  if (score <= 1.5) return { label: t("records.soreness.fine", { defaultValue: "양호" }), color: "#22C55E" };
  if (score <= 2.5) return { label: t("records.soreness.slight", { defaultValue: "약간" }), color: "#3B82F6" };
  if (score <= 3.5) return { label: t("records.soreness.moderate", { defaultValue: "중간" }), color: "#F59E0B" };
  return { label: t("records.soreness.severe", { defaultValue: "심함" }), color: "#EF4444" };
}

export function getSorenessColor(score: number): string {
  return getSorenessLevel(score).color;
}

export function getSorenessLabel(score: number): string {
  const labels: Record<number, string> = {
    1: "전혀 없음",
    2: "2일 후 살짝",
    3: "1~2일차 느껴짐",
    4: "3일 이상 아픔",
  };
  return labels[score] || "";
}
