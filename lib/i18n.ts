/**
 * App i18n (ko default, en for English devices).
 * Uses expo-localization for device locale detection and i18n-js for lookups.
 *
 * Web-only override: localStorage "app_locale" ("ko" | "en") — used by the
 * store screenshot scripts to force a language regardless of browser locale.
 */
import { getLocales } from "expo-localization";
import { I18n } from "i18n-js";
import { translations } from "@/locales";

const i18n = new I18n(translations);
i18n.defaultLocale = "ko";
i18n.enableFallback = true;

function detectLocale(): "ko" | "en" {
  if (typeof window !== "undefined") {
    try {
      const forced = window.localStorage?.getItem("app_locale");
      if (forced === "en" || forced === "ko") return forced;
    } catch {}
  }
  const lang = getLocales()[0]?.languageCode ?? "ko";
  return lang === "en" ? "en" : "ko";
}

i18n.locale = detectLocale();

/** Current app locale ("ko" | "en"). */
export const locale = i18n.locale as "ko" | "en";
export const isEnglish = locale === "en";

/** Translate helper: t("tabs.home"), t("records.todayWorkout"), ... */
export const t = i18n.t.bind(i18n);

export default i18n;
