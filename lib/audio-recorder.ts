/**
 * lib/audio-recorder.ts
 * Cross-platform voice recorder with no Expo dependency.
 *
 * - Web: uses the browser MediaRecorder API (webm/opus in most browsers,
 *   mp4/aac in Safari).
 * - Native (iOS/Android): uses react-native-nitro-sound (the maintained
 *   successor of react-native-audio-recorder-player), lazily required so
 *   the web bundle never pulls in native code.
 *
 * API:
 *   requestPermission() -> boolean
 *   startRecording()    -> void      (throws on failure)
 *   stopRecording()     -> { base64, mimeType } | null
 *   cancelRecording()   -> void      (discard, e.g. on unmount)
 */
import { Platform } from "react-native";
import { readFileAsBase64 } from "@/lib/fs";

export interface RecordingResult {
  /** Raw base64 audio data (no data-URL prefix) */
  base64: string;
  /** e.g. "audio/webm", "audio/mp4", "audio/m4a" */
  mimeType: string;
}

// ---------------------------------------------------------------- web state
let webRecorder: any = null;
let webStream: MediaStream | null = null;
let webChunks: Blob[] = [];

function stopWebStream() {
  webStream?.getTracks().forEach((t) => t.stop());
  webStream = null;
}

// -------------------------------------------------------------- native lib
function getNitroSound() {
  // Lazy require: keeps native module out of the web bundle.
  const mod = require("react-native-nitro-sound");
  return mod.default ?? mod.Sound ?? mod;
}

let nativeRecording = false;

// ------------------------------------------------------------------ public
export async function requestPermission(): Promise<boolean> {
  if (Platform.OS === "android") {
    const { PermissionsAndroid } = require("react-native");
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  }
  // iOS prompts on first record; web prompts inside getUserMedia.
  return true;
}

export async function startRecording(): Promise<void> {
  if (Platform.OS === "web") {
    const MR: any = (globalThis as any).MediaRecorder;
    if (!MR || !navigator?.mediaDevices?.getUserMedia) {
      throw new Error("이 브라우저는 음성 녹음을 지원하지 않습니다.");
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    webStream = stream;
    const preferred = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
    const mimeType = preferred.find((m) => MR.isTypeSupported?.(m));
    webRecorder = mimeType ? new MR(stream, { mimeType }) : new MR(stream);
    webChunks = [];
    webRecorder.ondataavailable = (e: any) => {
      if (e.data && e.data.size > 0) webChunks.push(e.data);
    };
    webRecorder.start();
    return;
  }

  const Sound = getNitroSound();
  await Sound.startRecorder();
  nativeRecording = true;
}

export async function stopRecording(): Promise<RecordingResult | null> {
  if (Platform.OS === "web") {
    const recorder = webRecorder;
    if (!recorder) return null;
    webRecorder = null;

    const blob: Blob | null = await new Promise((resolve) => {
      recorder.onstop = () => {
        const type = recorder.mimeType || "audio/webm";
        resolve(webChunks.length ? new Blob(webChunks, { type }) : null);
      };
      try {
        recorder.state === "inactive" ? recorder.onstop() : recorder.stop();
      } catch {
        resolve(null);
      }
    });
    stopWebStream();
    webChunks = [];
    if (!blob) return null;

    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve((reader.result as string).split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    // Strip codec suffix, e.g. "audio/webm;codecs=opus" -> "audio/webm"
    return { base64, mimeType: (blob.type || "audio/webm").split(";")[0] };
  }

  if (!nativeRecording) return null;
  nativeRecording = false;
  const Sound = getNitroSound();
  const uri: string = await Sound.stopRecorder();
  if (!uri) return null;
  const base64 = await readFileAsBase64(uri);
  const ext = uri.split(".").pop()?.toLowerCase();
  const mimeType =
    ext === "wav" ? "audio/wav" : ext === "mp3" ? "audio/mp3" : "audio/m4a";
  return { base64, mimeType };
}

export async function cancelRecording(): Promise<void> {
  if (Platform.OS === "web") {
    try {
      webRecorder?.stop();
    } catch {}
    webRecorder = null;
    webChunks = [];
    stopWebStream();
    return;
  }
  if (!nativeRecording) return;
  nativeRecording = false;
  try {
    await getNitroSound().stopRecorder();
  } catch {}
}
