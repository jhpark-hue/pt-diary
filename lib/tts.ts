/**
 * lib/tts.ts
 * Drop-in shim matching expo-speech's interface.
 * On web: uses window.speechSynthesis.
 * On native: delegates to react-native-tts (lazy require).
 */
import { Platform } from "react-native";

export interface SpeakOptions {
  language?: string;
  pitch?: number;
  /** 0.0–1.0; maps to TTS internal range */
  rate?: number;
  onDone?: () => void;
  onStopped?: () => void;
  onError?: (error: any) => void;
}

// ─── native TTS helper ───────────────────────────────────────────────────────

let _finishListener: any = null;
let _cancelListener: any = null;
let _errorListener: any = null;

function getTts() {
  return require("react-native-tts").default;
}

function clearListeners() {
  try {
    const Tts = getTts();
    if (_finishListener) {
      Tts.removeEventListener("tts-finish", _finishListener);
      _finishListener = null;
    }
    if (_cancelListener) {
      Tts.removeEventListener("tts-cancel", _cancelListener);
      _cancelListener = null;
    }
    if (_errorListener) {
      Tts.removeEventListener("tts-error", _errorListener);
      _errorListener = null;
    }
  } catch {}
}

// ─── web TTS ─────────────────────────────────────────────────────────────────

let _webUtterance: SpeechSynthesisUtterance | null = null;

function speakWeb(text: string, opts: SpeakOptions) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = opts.language ?? "ko-KR";
  u.pitch = opts.pitch ?? 1.0;
  u.rate = opts.rate ?? 1.0;
  u.onend = () => opts.onDone?.();
  u.onerror = (e) => {
    // Cancellation surfaces as an error event with "canceled"/"interrupted"
    if (e.error === "canceled" || e.error === "interrupted") {
      opts.onStopped?.();
    } else {
      opts.onError?.(e);
    }
  };
  _webUtterance = u;
  window.speechSynthesis.speak(u);
}

function stopWeb() {
  if (typeof window !== "undefined" && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
  _webUtterance = null;
}

// ─── public API ──────────────────────────────────────────────────────────────

export function speak(text: string, options: SpeakOptions = {}): void {
  if (Platform.OS === "web") {
    speakWeb(text, options);
    return;
  }

  const Tts = getTts();
  clearListeners();

  try {
    Tts.setDefaultLanguage(options.language ?? "ko-KR");
    // expo-speech rate 0.0–1.0 maps roughly to TTS 0.0–0.5 (iOS default 0.25)
    if (options.rate !== undefined) {
      Tts.setDefaultRate(options.rate * 0.5);
    }
    if (options.pitch !== undefined) {
      Tts.setDefaultPitch(options.pitch);
    }

    if (options.onDone) {
      _finishListener = () => {
        clearListeners();
        options.onDone!();
      };
      Tts.addEventListener("tts-finish", _finishListener);
    }
    if (options.onStopped) {
      _cancelListener = () => {
        clearListeners();
        options.onStopped!();
      };
      Tts.addEventListener("tts-cancel", _cancelListener);
    }
    if (options.onError) {
      _errorListener = (err: any) => {
        clearListeners();
        options.onError!(err);
      };
      Tts.addEventListener("tts-error", _errorListener);
    }

    Tts.speak(text);
  } catch (e) {
    clearListeners();
    options.onError?.(e);
  }
}

export function stop(): void {
  if (Platform.OS === "web") {
    stopWeb();
    return;
  }
  clearListeners();
  try {
    getTts().stop();
  } catch {}
}
