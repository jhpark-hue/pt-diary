/**
 * Localization helpers for user-visible text that gets STORED on the server
 * (dailyReport summaries, trainer feedback-request messages).
 *
 * New records are saved in the user's current language via t().
 * Legacy records were saved in Korean; the `localize*` helpers below
 * re-render those known Korean patterns in English at display time.
 */
import { t, isEnglish } from "@/lib/i18n";

/** Legacy Korean routine summary: "[헬스장] 라벨 (30분) 완료 · 3/5개 항목" */
const KO_ROUTINE_REPORT =
  /^\[(헬스장|홈)\]\s*(.+?)\s*\((.+?)\)\s*완료\s*·\s*(\d+)\/(\d+)개 항목$/;

/** Legacy Korean outdoor summary: "[야외] 러닝 5km · 30분 · 300kcal" */
const KO_OUTDOOR_REPORT = /^\[야외\]\s*(걷기|러닝|등산)?\s*(.*)$/;

const KO_OUTDOOR_MODE_KEYS: Record<string, string> = {
  걷기: "walking",
  러닝: "running",
  등산: "hiking",
};

/**
 * Convert a stored dailyReport string to the current language for display.
 * Korean-formatted legacy strings are re-rendered in English when the app
 * language is English; anything unrecognized is returned unchanged.
 */
export function localizeDailyReport(text: string | null | undefined): string {
  if (!text) return text ?? "";
  if (!isEnglish) return text;

  const routine = text.match(KO_ROUTINE_REPORT);
  if (routine) {
    const [, loc, label, duration, completed, total] = routine;
    return t("workout.report.routineSummary", {
      location: loc === "홈" ? t("workout.location.home") : t("workout.location.gym"),
      label,
      duration,
      completed,
      total,
    });
  }

  const outdoor = text.match(KO_OUTDOOR_REPORT);
  if (outdoor) {
    const [, koMode, rest] = outdoor;
    const modeKey = koMode ? KO_OUTDOOR_MODE_KEYS[koMode] : undefined;
    const mode = modeKey ? t(`workout.report.outdoorMode.${modeKey}`) : (koMode ?? "");
    return `[Outdoor] ${[mode, rest].filter(Boolean).join(" ")}`.trim();
  }

  return text;
}

/** Legacy Korean member messages stored with video-feedback requests. */
const KO_TRAINER_REVIEW = /^(.+?) 루틴 중 "(.+?)" 동작의 자세를 확인해 주세요\.$/;
const KO_AI_POSTURE = /^AI 자세 분석:\s*(.+)$/;
const KO_ANALYSIS_TRAINER =
  /^AI 체형 분석에서 촬영한 영상의 자세 피드백을 요청합니다\.\nAI 분석 등급:\s*(.+?)\s*\((.+?)\/10\)$/;
const KO_ANALYSIS_AI = /^AI 체형 분석에서 촬영한 영상의 AI 자세 피드백을 요청합니다\.$/;

/**
 * Convert a stored member feedback-request message to the current language
 * for display. Unrecognized strings are returned unchanged.
 */
export function localizeMemberMessage(text: string | null | undefined): string {
  if (!text) return text ?? "";
  if (!isEnglish) return text;

  let m = text.match(KO_TRAINER_REVIEW);
  if (m) return t("workout.message.trainerReviewRequest", { routine: m[1], step: m[2] });

  m = text.match(KO_AI_POSTURE);
  if (m) return t("workout.message.aiPostureAnalysis", { step: m[1] });

  m = text.match(KO_ANALYSIS_TRAINER);
  if (m) return t("analysis.feedbackMsg.trainerPostureRequest", { grade: m[1], score: m[2] });

  if (KO_ANALYSIS_AI.test(text)) return t("analysis.feedbackMsg.aiPostureRequest");

  return text;
}

/**
 * activityLevel is STORED in Korean on purpose: server admin statistics
 * (server/admin-routes.ts) match the literal Korean values
 * ('헬스장', '홈트레이닝', LIKE '야외%'). Only translate at display time,
 * and convert back to Korean before saving.
 */
const ACTIVITY_KO_EN: [ko: string, en: string][] = [
  ["헬스장", "Gym"],
  ["홈트레이닝", "Home Training"],
  ["야외 걷기", "Outdoor Walking"],
  ["야외 러닝", "Outdoor Running"],
  ["야외 등산", "Outdoor Hiking"],
];

/** Convert a stored (Korean) activityLevel to English for display. */
export function localizeActivityLevel(value: string | null | undefined): string {
  if (!value) return value ?? "";
  if (!isEnglish) return value;
  const found = ACTIVITY_KO_EN.find(([ko]) => ko === value.trim());
  return found ? found[1] : value;
}

/** Convert an English-displayed activityLevel back to the canonical Korean stored value. */
export function delocalizeActivityLevel(value: string | null | undefined): string {
  if (!value) return value ?? "";
  const trimmed = value.trim();
  const found = ACTIVITY_KO_EN.find(([, en]) => en.toLowerCase() === trimmed.toLowerCase());
  return found ? found[0] : value;
}

/** Localize a stored duration string (e.g. "30분" -> "30 min", "1시간 30분" -> "1 hr 30 min"). */
export function localizeDuration(value: string | null | undefined): string {
  if (!value) return value ?? "";
  if (!isEnglish) return value;
  return value
    .replace(/(\d+)\s*시간/g, `$1 ${t("records.durationUnit.hr")}`)
    .replace(/(\d+)\s*분/g, `$1 ${t("records.durationUnit.min")}`)
    .replace(/^약\s*/, "~");
}

/** Convert an English-displayed duration back to the Korean stored format. */
export function delocalizeDuration(value: string | null | undefined): string {
  if (!value) return value ?? "";
  return value
    .replace(/(\d+)\s*(?:hr|hour)s?\b\.?/gi, "$1시간")
    .replace(/(\d+)\s*(?:min|minute)s?\b\.?/gi, "$1분")
    .replace(/(\d+)\s*h\b/gi, "$1시간")
    .replace(/(\d+)\s*m\b/gi, "$1분")
    .replace(/시간\s+(\d)/g, "시간 $1");
}
