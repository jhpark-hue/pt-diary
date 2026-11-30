/**
 * Translation validation script.
 *
 * Checks between locales/ko/* and locales/en/*:
 *  1. Key structure parity (missing keys in either language)
 *  2. %{var} placeholder parity per key
 *
 * Exits with code 1 and prints offending keys on any mismatch.
 *
 * Run: npm run check:translations
 */
import { translations } from "../locales";

type Dict = Record<string, unknown>;

const errors: string[] = [];

// Intentional one-sided mapping tables: keys are Korean DB values looked up
// with a defaultValue fallback, so they only need to exist in English.
// Format: "namespace.keyPrefix" — keys under these prefixes may exist in en only.
const EN_ONLY_PREFIXES = ["records.exerciseName.", "records.musclePart."];

function isEnOnly(ns: string, key: string): boolean {
  return EN_ONLY_PREFIXES.some((p) => `${ns}.${key}`.startsWith(p));
}

function flatten(obj: Dict, prefix = "", out: Map<string, string> = new Map()): Map<string, string> {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === "object") {
      flatten(value as Dict, path, out);
    } else {
      out.set(path, String(value));
    }
  }
  return out;
}

function placeholders(s: string): string[] {
  return (s.match(/%\{[^}]*\}/g) ?? []).sort();
}

const ko = translations.ko as Dict;
const en = translations.en as Dict;

const koNamespaces = Object.keys(ko).sort();
const enNamespaces = Object.keys(en).sort();

for (const ns of koNamespaces) {
  if (!enNamespaces.includes(ns)) errors.push(`[namespace] "${ns}" exists in ko but missing in en`);
}
for (const ns of enNamespaces) {
  if (!koNamespaces.includes(ns)) errors.push(`[namespace] "${ns}" exists in en but missing in ko`);
}

let checkedKeys = 0;
for (const ns of koNamespaces.filter((n) => enNamespaces.includes(n))) {
  const koFlat = flatten(ko[ns] as Dict);
  const enFlat = flatten(en[ns] as Dict);

  for (const key of koFlat.keys()) {
    if (!enFlat.has(key)) errors.push(`[missing key] en/${ns}: "${key}" (exists in ko)`);
  }
  for (const key of enFlat.keys()) {
    if (!koFlat.has(key) && !isEnOnly(ns, key)) errors.push(`[missing key] ko/${ns}: "${key}" (exists in en)`);
  }

  for (const [key, koVal] of koFlat) {
    const enVal = enFlat.get(key);
    if (enVal === undefined) continue;
    checkedKeys++;
    const koPh = placeholders(koVal);
    const enPh = placeholders(enVal);
    if (koPh.join(",") !== enPh.join(",")) {
      errors.push(
        `[placeholder mismatch] ${ns}.${key}: ko has [${koPh.join(", ") || "none"}], en has [${enPh.join(", ") || "none"}]`,
      );
    }
    if (typeof enVal === "string" && enVal.trim() === "") {
      errors.push(`[empty value] en/${ns}: "${key}" is empty`);
    }
    if (typeof koVal === "string" && koVal.trim() === "") {
      errors.push(`[empty value] ko/${ns}: "${key}" is empty`);
    }
  }
}

if (errors.length > 0) {
  console.error(`Translation check FAILED (${errors.length} issue${errors.length === 1 ? "" : "s"}):\n`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
} else {
  console.log(`Translation check passed: ${koNamespaces.length} namespaces, ${checkedKeys} keys OK (ko/en key structure and %{var} placeholders match).`);
}
