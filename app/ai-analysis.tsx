import { Ionicons, MaterialCommunityIcons } from "@/lib/icons";
import React, { useState, useEffect, useCallback } from "react";
import ParallaxBackground from "@/components/ParallaxBackground";
import {
  StyleSheet, Text, View, ScrollView, Pressable, Platform,
  ActivityIndicator, Image, Alert, TextInput,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { navGoBack, navNavigate, navReplace, navCanGoBack } from "@/src/navigation/navigationRef";
import * as ImagePicker from "@/lib/image-picker";
import * as VideoThumbnails from "@/lib/video-thumbnails";
import { readFileAsBase64 } from "@/lib/fs";
import Colors from "@/constants/colors";
import { apiRequest } from "@/lib/query-client";
import { getPTLessons, getPersonalExercises } from "@/lib/storage";
import { t, isEnglish } from "@/lib/i18n";
import type {
  AnalysisResult,
  PostureAnalysisResult,
  ShoeItem,
} from "@/types/analysis";

/** Translate a stored/AI-returned Korean value for display only (falls back to original). */
function tv(namespace: string, value: string | null | undefined): string {
  if (!value) return value ?? "";
  if (!isEnglish) return value;
  const mapped = t(`${namespace}.${value}`, { defaultValue: value });
  return mapped;
}

const BODY_TYPE_COLORS: Record<string, string> = {
  I: "#3B82F6", V: "#8B5CF6", A: "#F59E0B",
  H: "#22C55E", X: "#EF4444", O: "#EC4899",
};

const WEAR_PATTERN_COLORS: Record<string, string> = {
  "정상": Colors.success,
  "내측마모": Colors.warning,
  "외측마모": Colors.warning,
  "뒤꿈치마모": Colors.info,
  "앞꿈치마모": Colors.info,
  "불균형마모": Colors.danger,
};

function getScoreColor(score: number): string {
  if (score >= 4) return Colors.success;
  if (score >= 3) return Colors.info;
  if (score >= 2) return Colors.warning;
  return Colors.danger;
}

function getGradeColor(grade: string): string {
  const colors: Record<string, string> = { S: "#AF52DE", A: "#34C759", B: "#007AFF", C: "#FF9500", D: "#FF6B35", F: "#FF3B30" };
  return colors[grade] || Colors.info;
}

function getSeverityColor(severity: string): string {
  if (severity === "정상") return Colors.success;
  if (severity === "경미") return Colors.info;
  if (severity === "중등") return Colors.warning;
  if (severity === "심각") return Colors.danger;
  return Colors.textMuted;
}

function ScoreBar({ score, label, note }: { score: number; label: string; note: string }) {
  return (
    <View style={styles.scoreRow}>
      <View style={styles.scoreLabel}>
        <Text style={styles.scoreLabelText}>{label}</Text>
      </View>
      <View style={styles.scoreBarContainer}>
        <View style={styles.scoreBarBg}>
          <View style={[styles.scoreBarFill, { width: `${(score / 5) * 100}%`, backgroundColor: getScoreColor(score) }]} />
        </View>
        <Text style={[styles.scoreValue, { color: getScoreColor(score) }]}>{score}/5</Text>
      </View>
      <Text style={styles.scoreNote}>{note}</Text>
    </View>
  );
}

function extractExifDate(exif: Record<string, any> | null | undefined): string | null {
  if (!exif) return null;
  const dateStr = exif.DateTimeOriginal || exif.DateTime || exif.DateTimeDigitized;
  if (!dateStr) return null;
  const formatted = dateStr.replace(/^(\d{4}):(\d{2}):(\d{2})/, "$1-$2-$3");
  const parsed = new Date(formatted);
  if (isNaN(parsed.getTime())) return null;
  return parsed.toISOString().split("T")[0];
}

export default function AIAnalysisScreen() {
  const insets = useSafeAreaInsets();
  const routeParams = ((useRoute<any>().params ?? {}) as any);

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [photoDate, setPhotoDate] = useState<string | null>(null);
  const [shoeImageUri, setShoeImageUri] = useState<string | null>(null);
  const [shoeImageBase64, setShoeImageBase64] = useState<string | null>(null);
  const [height, setHeight] = useState("");
  const [medicalSymptoms, setMedicalSymptoms] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [analyzedAt, setAnalyzedAt] = useState<string | null>(null);
  const [exerciseData, setExerciseData] = useState<any>(null);
  const [exerciseLoaded, setExerciseLoaded] = useState(false);
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [videoThumbnailUri, setVideoThumbnailUri] = useState<string | null>(null);
  const [videoFrameBase64, setVideoFrameBase64] = useState<string | null>(null);
  const [analyzingPosture, setAnalyzingPosture] = useState(false);
  const [postureResult, setPostureResult] = useState<PostureAnalysisResult | null>(null);
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [shoeTab, setShoeTab] = useState<"current" | "after">("current");
  const [shoeCategory, setShoeCategory] = useState<"daily" | "workout">("daily");
  const [multiViewOpen, setMultiViewOpen] = useState(false);
  const [sideImageUri, setSideImageUri] = useState<string | null>(null);
  const [sideImageBase64, setSideImageBase64] = useState<string | null>(null);
  const [backImageUri, setBackImageUri] = useState<string | null>(null);
  const [backImageBase64, setBackImageBase64] = useState<string | null>(null);
  const [squatImageUri, setSquatImageUri] = useState<string | null>(null);
  const [squatImageBase64, setSquatImageBase64] = useState<string | null>(null);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const [beforeImageUri, setBeforeImageUri] = useState<string | null>(null);
  const [beforeImageBase64, setBeforeImageBase64] = useState<string | null>(null);
  const [afterImageUri, setAfterImageUri] = useState<string | null>(null);
  const [afterImageBase64, setAfterImageBase64] = useState<string | null>(null);
  const [analyzingComparison, setAnalyzingComparison] = useState(false);
  const [comparisonResult, setComparisonResult] = useState<any>(null);

  // Initialise posture-reanalysis state from navigation params (e.g. from MyFeedback / PostureTracking)
  useEffect(() => {
    if (routeParams.frameBase64) {
      setVideoFrameBase64(routeParams.frameBase64);
    }
  }, []); // run once on mount

  useEffect(() => {
    async function loadExerciseData() {
      try {
        const [ptLessons, personalExercises] = await Promise.all([
          getPTLessons(),
          getPersonalExercises(),
        ]);
        const recentPT = ptLessons
          .sort((a, b) => b.createdAt - a.createdAt)
          .slice(0, 20);
        const recentPersonal = personalExercises
          .sort((a, b) => b.createdAt - a.createdAt)
          .slice(0, 20);

        if (recentPT.length > 0 || recentPersonal.length > 0) {
          setExerciseData({
            ptLessons: recentPT,
            personalExercises: recentPersonal,
          });
        }
        setExerciseLoaded(true);
      } catch (err) {
        console.error("Failed to load exercise data:", err);
        setExerciseLoaded(true);
      }
    }
    loadExerciseData();
  }, []);

  const pickImage = async (useCamera: boolean, target: "front" | "shoe" | "side" | "back" | "squat" = "front") => {
    try {
      const isWeb = Platform.OS === "web";
      const actualUseCamera = useCamera && !isWeb;

      if (actualUseCamera) {
        const permResult = await ImagePicker.requestCameraPermissionsAsync();
        if (!permResult.granted) {
          Alert.alert(t("analysis.alert.permissionTitle"), t("analysis.alert.cameraPermission"));
          return;
        }
      } else {
        const permResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permResult.granted) {
          Alert.alert(t("analysis.alert.permissionTitle"), t("analysis.alert.photoPermission"));
          return;
        }
      }

      let pickerResult: ImagePicker.ImagePickerResult;
      if (actualUseCamera) {
        try {
          pickerResult = await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            quality: 0.6,
            base64: true,
            allowsEditing: true,
          });
        } catch (cameraErr) {
          console.error("Camera launch failed, falling back to gallery:", cameraErr);
          Alert.alert(
            t("analysis.alert.cameraErrorTitle"),
            t("analysis.alert.cameraErrorMsg"),
            [
              { text: t("analysis.alert.openGallery"), onPress: () => pickImage(false, target) },
              { text: t("analysis.alert.close"), style: "cancel" },
            ]
          );
          return;
        }
      } else {
        pickerResult = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 0.7,
          base64: true,
          allowsEditing: false,
        });
      }

      if (!pickerResult.canceled && pickerResult.assets[0]) {
        const asset = pickerResult.assets[0];
        let base64Data = asset.base64 || null;

        if (!base64Data && Platform.OS === "web" && asset.uri) {
          try {
            const resp = await fetch(asset.uri);
            const blob = await resp.blob();
            base64Data = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => {
                const dataUrl = reader.result as string;
                resolve(dataUrl.split(",")[1]);
              };
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });
          } catch (b64Err) {
            console.error("Web base64 conversion error:", b64Err);
          }
        }

        if (target === "shoe") {
          setShoeImageUri(asset.uri);
          setShoeImageBase64(base64Data);
        } else if (target === "side") {
          setSideImageUri(asset.uri);
          setSideImageBase64(base64Data);
        } else if (target === "back") {
          setBackImageUri(asset.uri);
          setBackImageBase64(base64Data);
        } else if (target === "squat") {
          setSquatImageUri(asset.uri);
          setSquatImageBase64(base64Data);
        } else {
          setImageUri(asset.uri);
          setImageBase64(base64Data);
          const exifDate = extractExifDate(asset.exif);
          setPhotoDate(exifDate);
        }
        setResult(null);
      }
    } catch (err) {
      console.error("Image picker error:", err);
      Alert.alert(t("analysis.alert.errorTitle"), t("analysis.alert.imagePickError"));
    }
  };

  const pickComparisonImage = async (target: "before" | "after") => {
    try {
      const isWeb = Platform.OS === "web";
      const permResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permResult.granted) {
        Alert.alert(t("analysis.alert.permissionTitle"), t("analysis.alert.photoPermission"));
        return;
      }

      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.7,
        base64: true,
        allowsEditing: false,
      });

      if (!pickerResult.canceled && pickerResult.assets[0]) {
        const asset = pickerResult.assets[0];
        let base64Data = asset.base64 || null;

        if (!base64Data && isWeb && asset.uri) {
          try {
            const resp = await fetch(asset.uri);
            const blob = await resp.blob();
            base64Data = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve((reader.result as string).split(",")[1]);
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });
          } catch {}
        }

        if (target === "before") {
          setBeforeImageUri(asset.uri);
          setBeforeImageBase64(base64Data);
        } else {
          setAfterImageUri(asset.uri);
          setAfterImageBase64(base64Data);
        }
        setComparisonResult(null);
      }
    } catch (err) {
      console.error("Comparison image picker error:", err);
      Alert.alert(t("analysis.alert.errorTitle"), t("analysis.alert.comparisonPickError"));
    }
  };

  const analyzeComparison = async () => {
    if (!beforeImageBase64 || !afterImageBase64) {
      Alert.alert(t("analysis.alert.noticeTitle"), t("analysis.alert.selectBeforeAfter"));
      return;
    }
    setAnalyzingComparison(true);
    try {
      const payload: any = { beforeImageBase64, afterImageBase64 };
      if (height.trim()) payload.height = height.trim();
      const res = await apiRequest("POST", "/api/ai/body-comparison", payload);
      const data = await res.json();
      if (data.success) {
        setComparisonResult(data.comparison);
        try {
          await apiRequest("POST", "/api/analysis-records", {
            analysisType: "body-comparison",
            qualitativeData: { grade: data.comparison.overallChange?.grade, summary: data.comparison.overallChange?.summary },
            quantitativeData: { score: data.comparison.overallChange?.score },
            rawResult: data.comparison,
          });
        } catch {}
      } else {
        Alert.alert(t("analysis.alert.errorTitle"), data.message || t("analysis.alert.comparisonFailed"));
      }
    } catch (err: any) {
      console.error("Comparison analysis error:", err);
      Alert.alert(t("analysis.alert.errorTitle"), t("analysis.alert.comparisonError"));
    } finally {
      setAnalyzingComparison(false);
    }
  };

  const resetComparison = () => {
    setBeforeImageUri(null);
    setBeforeImageBase64(null);
    setAfterImageUri(null);
    setAfterImageBase64(null);
    setComparisonResult(null);
    setComparisonOpen(false);
  };

  const analyzeBody = async () => {
    if (!imageBase64) {
      Alert.alert(t("analysis.alert.noticeTitle"), t("analysis.alert.selectFullBody"));
      return;
    }

    setAnalyzing(true);
    try {
      const payload: any = {
        imageBase64,
        height: height.trim() || undefined,
        medicalSymptoms: medicalSymptoms.trim() || undefined,
      };
      if (sideImageBase64) payload.sideImageBase64 = sideImageBase64;
      if (backImageBase64) payload.backImageBase64 = backImageBase64;
      if (squatImageBase64) payload.squatImageBase64 = squatImageBase64;
      if (shoeImageBase64) payload.shoeImageBase64 = shoeImageBase64;
      if (photoDate) payload.photoDate = photoDate;
      if (exerciseData) payload.exerciseHistory = exerciseData;

      const res = await apiRequest("POST", "/api/ai/body-analysis", payload);
      const data = await res.json();
      if (data.success) {
        setResult(data.analysis);
        setAnalyzedAt(data.analyzedAt);
        try {
          const analysis = data.analysis;
          const quantitative: Record<string, number> = {};
          if (analysis.posture) {
            if (analysis.posture.overallAlignment) quantitative.overallAlignment = analysis.posture.overallAlignment.score;
            if (analysis.posture.shoulderBalance) quantitative.shoulderBalance = analysis.posture.shoulderBalance.score;
            if (analysis.posture.hipBalance) quantitative.hipBalance = analysis.posture.hipBalance.score;
            if (analysis.posture.spinalCurvature) quantitative.spinalCurvature = analysis.posture.spinalCurvature.score;
          }
          if (analysis.ratios) {
            quantitative.armToHeight = analysis.ratios.armToHeight;
            quantitative.upperToLower = analysis.ratios.upperToLower;
          }
          const qualitative: Record<string, string> = {
            bodyType: analysis.bodyType || "",
            bodyTypeDescription: analysis.bodyTypeDescription || "",
            summary: analysis.summary || "",
          };
          await apiRequest("POST", "/api/analysis-records", {
            analysisType: "body",
            qualitativeData: qualitative,
            quantitativeData: quantitative,
            rawResult: analysis,
          });
        } catch (saveErr) {
          console.error("Failed to auto-save analysis record:", saveErr);
        }
      } else {
        Alert.alert(t("analysis.alert.errorTitle"), data.message || t("analysis.alert.analysisFailed"));
      }
    } catch (err: any) {
      console.error("Analysis error:", err);
      Alert.alert(t("analysis.alert.errorTitle"), t("analysis.alert.analysisError"));
    } finally {
      setAnalyzing(false);
    }
  };

  const resetAnalysis = () => {
    setImageUri(null);
    setImageBase64(null);
    setPhotoDate(null);
    setShoeImageUri(null);
    setShoeImageBase64(null);
    setSideImageUri(null);
    setSideImageBase64(null);
    setBackImageUri(null);
    setBackImageBase64(null);
    setSquatImageUri(null);
    setSquatImageBase64(null);
    setMultiViewOpen(false);
    setResult(null);
    setAnalyzedAt(null);
  };

  const multiViewCount = (sideImageBase64 ? 1 : 0) + (backImageBase64 ? 1 : 0) + (squatImageBase64 ? 1 : 0);

  const extractVideoFrames = async (asset: ImagePicker.ImagePickerAsset) => {
    setVideoUri(asset.uri);
    setPostureResult(null);

    try {
      const durationMs = (asset.duration || 3) * 1000;
      const frameCount = 3;
      const frameTimes = Array.from({ length: frameCount }, (_, i) =>
        Math.min(Math.round((durationMs / (frameCount + 1)) * (i + 1)), Math.max(durationMs - 200, 100))
      );

      const thumbnailResults = await Promise.all(
        frameTimes.map((t) =>
          VideoThumbnails.getThumbnailAsync(asset.uri, { time: t, quality: 0.7 })
            .catch(() => null)
        )
      );
      const thumbnails = thumbnailResults.filter((t): t is NonNullable<typeof t> => t !== null);
      if (thumbnails.length === 0) throw new Error("No frames extracted");

      setVideoThumbnailUri(thumbnails[Math.floor(thumbnails.length / 2)].uri);

      if (Platform.OS === "web") {
        const toBase64Web = async (uri: string): Promise<string> => {
          const resp = await fetch(uri);
          const blob = await resp.blob();
          return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const dataUrl = reader.result as string;
              resolve(dataUrl.split(",")[1]);
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
        };
        const base64Frames = await Promise.all(thumbnails.map((t) => toBase64Web(t.uri)));
        setVideoFrameBase64(base64Frames.join("|||FRAME_SEP|||"));
      } else {
        const base64Frames = await Promise.all(
          thumbnails.map((t) => readFileAsBase64(t.uri))
        );
        setVideoFrameBase64(base64Frames.join("|||FRAME_SEP|||"));
      }
    } catch (err) {
      console.error("Failed to extract video frames:", err);
      Alert.alert(t("analysis.alert.errorTitle"), t("analysis.alert.frameExtractError"));
      setVideoUri(null);
    }
  };

  const pickVideo = async () => {
    const permResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permResult.granted) {
      Alert.alert(t("analysis.alert.permissionTitle"), t("analysis.alert.mediaPermission"));
      return;
    }

    const pickerResult = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["videos"],
      quality: 0.7,
      videoMaxDuration: 5,
      allowsEditing: false,
    });

    if (!pickerResult.canceled && pickerResult.assets[0]) {
      await extractVideoFrames(pickerResult.assets[0]);
    }
  };

  const recordVideo = async () => {
    try {
      const isWeb = Platform.OS === "web";

      if (!isWeb) {
        const permResult = await ImagePicker.requestCameraPermissionsAsync();
        if (!permResult.granted) {
          Alert.alert(t("analysis.alert.permissionTitle"), t("analysis.alert.cameraPermissionShort"));
          return;
        }
      }

      const pickerResult = isWeb
        ? await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["videos"],
            quality: 0.7,
            allowsEditing: false,
          })
        : await ImagePicker.launchCameraAsync({
            mediaTypes: ["videos"],
            quality: 0.7,
            videoMaxDuration: 5,
            allowsEditing: false,
          });

      if (!pickerResult.canceled && pickerResult.assets[0]) {
        await extractVideoFrames(pickerResult.assets[0]);
      }
    } catch (err) {
      console.error("Video picker error:", err);
      Alert.alert(t("analysis.alert.errorTitle"), t("analysis.alert.videoPickError"));
    }
  };

  const analyzePosture = async () => {
    if (!videoFrameBase64) {
      Alert.alert(t("analysis.alert.noticeTitle"), t("analysis.alert.selectVideo"));
      return;
    }

    setAnalyzingPosture(true);
    try {
      const res = await apiRequest("POST", "/api/ai/posture-analysis", {
        frameBase64: videoFrameBase64,
      });
      const data = await res.json();
      if (data.success) {
        setPostureResult(data.analysis);
        try {
          const pa = data.analysis;
          const quantitative: Record<string, number> = {
            accuracyScore: pa.accuracy?.score || 0,
            injuryRiskScore: pa.injuryRisk?.score || 0,
          };
          if (pa.formCheck) {
            quantitative.headPosition = pa.formCheck.headPosition?.score || 0;
            quantitative.spineAlignment = pa.formCheck.spineAlignment?.score || 0;
            quantitative.shoulderPosition = pa.formCheck.shoulderPosition?.score || 0;
            quantitative.hipAlignment = pa.formCheck.hipAlignment?.score || 0;
            quantitative.kneePosition = pa.formCheck.kneePosition?.score || 0;
            quantitative.footPlacement = pa.formCheck.footPlacement?.score || 0;
          }
          const qualitative: Record<string, string> = {
            exerciseName: pa.exerciseName || "",
            grade: pa.accuracy?.grade || "",
            summary: pa.summary || "",
            injuryRiskLevel: pa.injuryRisk?.level || "",
          };
          await apiRequest("POST", "/api/analysis-records", {
            analysisType: "posture",
            qualitativeData: qualitative,
            quantitativeData: quantitative,
            rawResult: pa,
          });
        } catch (saveErr) {
          console.error("Failed to auto-save posture analysis:", saveErr);
        }
      } else {
        Alert.alert(t("analysis.alert.errorTitle"), data.message || t("analysis.alert.postureFailed"));
      }
    } catch (err: any) {
      console.error("Posture analysis error:", err);
      Alert.alert(t("analysis.alert.errorTitle"), t("analysis.alert.postureError"));
    } finally {
      setAnalyzingPosture(false);
    }
  };

  const handlePostureTrainerFeedback = async () => {
    if (!videoFrameBase64 || !postureResult) return;
    setSubmittingFeedback(true);
    const singleFrame = videoFrameBase64.includes("|||FRAME_SEP|||")
      ? videoFrameBase64.split("|||FRAME_SEP|||")[Math.floor(videoFrameBase64.split("|||FRAME_SEP|||").length / 2)]
      : videoFrameBase64;
    try {
      await apiRequest("POST", "/api/video-feedback", {
        exerciseName: postureResult.exerciseName || t("analysis.feedbackMsg.fallbackExerciseName"),
        memberMessage: t("analysis.feedbackMsg.trainerPostureRequest", {
          grade: postureResult.accuracy?.grade || "-",
          score: postureResult.accuracy?.score || 0,
        }),
        frameBase64: singleFrame,
        feedbackType: "trainer",
      });
      Alert.alert(
        t("analysis.alert.requestDoneTitle"),
        t("analysis.alert.trainerFeedbackSent"),
        [{ text: t("analysis.alert.viewFeedback"), onPress: () => navNavigate("MyFeedback") }, { text: t("analysis.alert.confirm") }]
      );
    } catch (err: any) {
      const msg = err?.message || "";
      Alert.alert(t("analysis.alert.errorTitle"), msg.includes("연결된 트레이너") ? t("analysis.alert.noTrainer") : t("analysis.alert.feedbackRequestFailed"));
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const handlePostureAIFeedback = async () => {
    if (!videoFrameBase64 || !postureResult) return;
    setSubmittingFeedback(true);
    const singleFrame = videoFrameBase64.includes("|||FRAME_SEP|||")
      ? videoFrameBase64.split("|||FRAME_SEP|||")[Math.floor(videoFrameBase64.split("|||FRAME_SEP|||").length / 2)]
      : videoFrameBase64;
    try {
      await apiRequest("POST", "/api/video-feedback", {
        exerciseName: postureResult.exerciseName || t("analysis.feedbackMsg.fallbackExerciseName"),
        memberMessage: t("analysis.feedbackMsg.aiPostureRequest"),
        frameBase64: singleFrame,
        feedbackType: "ai",
        aiAnalysis: JSON.stringify(postureResult),
      });
      Alert.alert(
        t("analysis.alert.aiFeedbackDoneTitle"),
        t("analysis.alert.aiFeedbackSaved"),
        [{ text: t("analysis.alert.viewFeedback"), onPress: () => navNavigate("MyFeedback") }, { text: t("analysis.alert.confirm") }]
      );
    } catch {
      Alert.alert(t("analysis.alert.errorTitle"), t("analysis.alert.aiFeedbackSaveFailed"));
    } finally {
      setSubmittingFeedback(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 }]}>
      <ParallaxBackground />
      <View style={styles.header}>
        <Pressable onPress={() => navGoBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.title}>{t("analysis.screenTitle")}</Text>
        <Pressable onPress={() => navNavigate("AnalysisHistory")} style={styles.backBtn} testID="history-btn">
          <Ionicons name="time-outline" size={24} color={Colors.accent} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 20 : insets.bottom + 20 }}
        showsVerticalScrollIndicator={false}
      >
        {!result ? (
          <>
            <View style={styles.infoCard}>
              <MaterialCommunityIcons name="human-handsup" size={32} color={Colors.accent} />
              <Text style={styles.infoTitle}>{t("analysis.intro.title")}</Text>
              <Text style={styles.infoDesc}>
                {t("analysis.intro.desc")}
              </Text>
              <View style={styles.tipList}>
                <View style={styles.tipItem}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                  <Text style={styles.tipText}>{t("analysis.intro.tipFront")}</Text>
                </View>
                <View style={styles.tipItem}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                  <Text style={styles.tipText}>{t("analysis.intro.tipClothes")}</Text>
                </View>
                <View style={styles.tipItem}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                  <Text style={styles.tipText}>{t("analysis.intro.tipLight")}</Text>
                </View>
                <View style={styles.tipItem}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                  <Text style={styles.tipText}>{t("analysis.intro.tipBackground")}</Text>
                </View>
              </View>
            </View>

            {exerciseLoaded && exerciseData && (
              <View style={styles.exerciseDataBanner}>
                <Ionicons name="fitness" size={18} color={Colors.success} />
                <Text style={styles.exerciseDataText}>
                  {t("analysis.exerciseDataBanner", { count: (exerciseData.ptLessons?.length || 0) + (exerciseData.personalExercises?.length || 0) })}
                </Text>
              </View>
            )}

            <View style={styles.photoSection}>
              <Text style={styles.photoSectionTitle}>
                <MaterialCommunityIcons name="human" size={18} color={Colors.accent} /> {t("analysis.fullBody.title")}
              </Text>
              {imageUri ? (
                <View style={styles.previewCard}>
                  <Image source={{ uri: imageUri }} style={styles.previewImage} resizeMode="contain" />
                  <Pressable style={styles.removeImageBtn} onPress={() => { setImageUri(null); setImageBase64(null); setPhotoDate(null); setResult(null); }}>
                    <Ionicons name="close-circle" size={28} color={Colors.danger} />
                  </Pressable>
                  {photoDate && (
                    <View style={styles.photoDateBadge}>
                      <Ionicons name="calendar" size={12} color={Colors.white} />
                      <Text style={styles.photoDateText}>{t("analysis.fullBody.photoDate", { date: photoDate })}</Text>
                    </View>
                  )}
                </View>
              ) : null}
              <View style={styles.actionRow}>
                <Pressable style={styles.pickBtn} onPress={() => pickImage(true, "front")} testID="camera-btn">
                  <Ionicons name="camera" size={22} color={Colors.white} />
                  <Text style={styles.pickBtnText}>{t("analysis.fullBody.camera")}</Text>
                </Pressable>
                <Pressable style={[styles.pickBtn, styles.pickBtnSecondary]} onPress={() => pickImage(false, "front")} testID="gallery-btn">
                  <Ionicons name="images" size={22} color={Colors.accent} />
                  <Text style={[styles.pickBtnText, { color: Colors.accent }]}>{t("analysis.fullBody.gallery")}</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.photoSection}>
              <Pressable
                style={styles.multiViewToggle}
                onPress={() => setMultiViewOpen(!multiViewOpen)}
              >
                <View style={styles.multiViewToggleLeft}>
                  <MaterialCommunityIcons name="human-male-board" size={18} color="#8B5CF6" />
                  <Text style={styles.multiViewToggleText}>{t("analysis.multiView.toggle")}</Text>
                  {multiViewCount > 0 && (
                    <View style={styles.multiViewBadge}>
                      <Text style={styles.multiViewBadgeText}>{multiViewCount}</Text>
                    </View>
                  )}
                </View>
                <Ionicons name={multiViewOpen ? "chevron-up" : "chevron-down"} size={20} color={Colors.textMuted} />
              </Pressable>
              {!multiViewOpen && multiViewCount === 0 && (
                <Text style={styles.photoSectionDesc}>
                  {t("analysis.multiView.desc")}
                </Text>
              )}
              {multiViewOpen && (
                <View style={styles.multiViewContainer}>
                  {([
                    { key: "side" as const, label: t("analysis.multiView.sideLabel"), icon: "human-male-height" as const, uri: sideImageUri, desc: t("analysis.multiView.sideDesc"), setUri: setSideImageUri, setBase64: setSideImageBase64 },
                    { key: "back" as const, label: t("analysis.multiView.backLabel"), icon: "human" as const, uri: backImageUri, desc: t("analysis.multiView.backDesc"), setUri: setBackImageUri, setBase64: setBackImageBase64 },
                    { key: "squat" as const, label: t("analysis.multiView.squatLabel"), icon: "human-handsdown" as const, uri: squatImageUri, desc: t("analysis.multiView.squatDesc"), setUri: setSquatImageUri, setBase64: setSquatImageBase64 },
                  ]).map((view) => (
                    <View key={view.key} style={styles.multiViewItem}>
                      <View style={styles.multiViewItemHeader}>
                        <MaterialCommunityIcons name={view.icon} size={16} color="#8B5CF6" />
                        <Text style={styles.multiViewItemLabel}>{view.label} {t("analysis.multiView.photoSuffix")}</Text>
                        {view.uri && <Ionicons name="checkmark-circle" size={16} color={Colors.success} />}
                      </View>
                      {view.uri ? (
                        <View style={styles.multiViewPreview}>
                          <Image source={{ uri: view.uri }} style={styles.multiViewThumb} resizeMode="cover" />
                          <Pressable style={styles.multiViewRemove} onPress={() => { view.setUri(null); view.setBase64(null); }}>
                            <Ionicons name="close-circle" size={22} color={Colors.danger} />
                          </Pressable>
                        </View>
                      ) : (
                        <>
                          <Text style={styles.multiViewDesc}>{view.desc}</Text>
                          <View style={styles.multiViewBtnRow}>
                            <Pressable style={styles.multiViewBtn} onPress={() => pickImage(true, view.key)}>
                              <Ionicons name="camera" size={16} color={Colors.white} />
                            </Pressable>
                            <Pressable style={styles.multiViewBtnOutline} onPress={() => pickImage(false, view.key)}>
                              <Ionicons name="images" size={16} color="#8B5CF6" />
                            </Pressable>
                          </View>
                        </>
                      )}
                    </View>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.photoSection}>
              <Text style={styles.photoSectionTitle}>
                <MaterialCommunityIcons name="shoe-print" size={18} color={Colors.info} /> {t("analysis.shoe.title")}
              </Text>
              <Text style={styles.photoSectionDesc}>
                {t("analysis.shoe.desc")}
              </Text>
              {shoeImageUri ? (
                <View style={styles.previewCard}>
                  <Image source={{ uri: shoeImageUri }} style={styles.previewImageSmall} resizeMode="contain" />
                  <Pressable style={styles.removeImageBtn} onPress={() => { setShoeImageUri(null); setShoeImageBase64(null); }}>
                    <Ionicons name="close-circle" size={28} color={Colors.danger} />
                  </Pressable>
                </View>
              ) : null}
              <View style={styles.actionRow}>
                <Pressable style={[styles.pickBtn, styles.pickBtnShoe]} onPress={() => pickImage(true, "shoe")} testID="shoe-camera-btn">
                  <Ionicons name="camera" size={22} color={Colors.white} />
                  <Text style={styles.pickBtnText}>{t("analysis.shoe.camera")}</Text>
                </Pressable>
                <Pressable style={[styles.pickBtn, styles.pickBtnShoeSecondary]} onPress={() => pickImage(false, "shoe")} testID="shoe-gallery-btn">
                  <Ionicons name="images" size={22} color={Colors.info} />
                  <Text style={[styles.pickBtnText, { color: Colors.info }]}>{t("analysis.shoe.gallery")}</Text>
                </Pressable>
              </View>
              {!shoeImageUri && (
                <View style={styles.shoeTipList}>
                  <View style={styles.tipItem}>
                    <Ionicons name="footsteps" size={14} color={Colors.textMuted} />
                    <Text style={styles.shoeTipText}>{t("analysis.shoe.tip1")}</Text>
                  </View>
                  <View style={styles.tipItem}>
                    <Ionicons name="footsteps" size={14} color={Colors.textMuted} />
                    <Text style={styles.shoeTipText}>{t("analysis.shoe.tip2")}</Text>
                  </View>
                </View>
              )}
            </View>

            <View style={styles.photoSection}>
              <Text style={styles.photoSectionTitle}>
                <MaterialCommunityIcons name="video" size={18} color="#8B5CF6" /> {t("analysis.video.title")}
              </Text>
              <Text style={styles.photoSectionDesc}>
                {t("analysis.video.desc")}
              </Text>
              {videoUri && videoThumbnailUri ? (
                <View style={styles.previewCard}>
                  <Image source={{ uri: videoThumbnailUri }} style={styles.previewImageSmall} resizeMode="contain" />
                  <Pressable style={styles.removeImageBtn} onPress={() => { setVideoUri(null); setVideoThumbnailUri(null); setVideoFrameBase64(null); setPostureResult(null); }}>
                    <Ionicons name="close-circle" size={28} color={Colors.danger} />
                  </Pressable>
                  <View style={styles.videoBadge}>
                    <Ionicons name="videocam" size={12} color={Colors.white} />
                    <Text style={styles.videoBadgeText}>{t("analysis.video.frameBadge")}</Text>
                  </View>
                </View>
              ) : null}
              <View style={styles.actionRow}>
                <Pressable style={[styles.pickBtn, styles.pickBtnVideo]} onPress={recordVideo} testID="video-camera-btn">
                  <Ionicons name="videocam" size={22} color={Colors.white} />
                  <Text style={styles.pickBtnText}>{t("analysis.video.record")}</Text>
                </Pressable>
                <Pressable style={[styles.pickBtn, styles.pickBtnVideoSecondary]} onPress={pickVideo} testID="video-gallery-btn">
                  <Ionicons name="film" size={22} color="#8B5CF6" />
                  <Text style={[styles.pickBtnText, { color: "#8B5CF6" }]}>{t("analysis.video.gallery")}</Text>
                </Pressable>
              </View>
              {videoFrameBase64 && !postureResult && (
                <Pressable
                  style={[styles.postureAnalyzeBtn, analyzingPosture && styles.analyzeBtnDisabled]}
                  onPress={analyzePosture}
                  disabled={analyzingPosture}
                  testID="posture-analyze-btn"
                >
                  {analyzingPosture ? (
                    <>
                      <ActivityIndicator size="small" color={Colors.white} />
                      <Text style={styles.postureAnalyzeBtnText}>{t("analysis.video.analyzing")}</Text>
                    </>
                  ) : (
                    <>
                      <MaterialCommunityIcons name="human-handsup" size={20} color={Colors.white} />
                      <Text style={styles.postureAnalyzeBtnText}>{t("analysis.video.analyzeStart")}</Text>
                    </>
                  )}
                </Pressable>
              )}
              {postureResult && (
                <View style={styles.postureResultContainer}>
                  <View style={styles.postureGradeCard}>
                    <View style={[styles.postureGradeBadge, { backgroundColor: postureResult.accuracy.score >= 7 ? Colors.success : postureResult.accuracy.score >= 4 ? Colors.warning : Colors.danger }]}>
                      <Text style={styles.postureGradeText}>{postureResult.accuracy.grade}</Text>
                    </View>
                    <Text style={styles.postureExerciseName}>{postureResult.exerciseName}</Text>
                    <Text style={styles.postureAccuracyScore}>{t("analysis.posture.accuracy", { score: postureResult.accuracy.score })}</Text>
                    <Text style={styles.postureAccuracySummary}>{postureResult.accuracy.summary}</Text>
                  </View>

                  <View style={styles.postureSection}>
                    <Text style={styles.postureSectionTitle}>{t("analysis.posture.formCheck")}</Text>
                    <ScoreBar score={postureResult.formCheck.headPosition.score} label={t("analysis.posture.formHead")} note={postureResult.formCheck.headPosition.note} />
                    <ScoreBar score={postureResult.formCheck.spineAlignment.score} label={t("analysis.posture.formSpine")} note={postureResult.formCheck.spineAlignment.note} />
                    <ScoreBar score={postureResult.formCheck.shoulderPosition.score} label={t("analysis.posture.formShoulder")} note={postureResult.formCheck.shoulderPosition.note} />
                    <ScoreBar score={postureResult.formCheck.hipAlignment.score} label={t("analysis.posture.formHip")} note={postureResult.formCheck.hipAlignment.note} />
                    <ScoreBar score={postureResult.formCheck.kneePosition.score} label={t("analysis.posture.formKnee")} note={postureResult.formCheck.kneePosition.note} />
                    <ScoreBar score={postureResult.formCheck.footPlacement.score} label={t("analysis.posture.formFoot")} note={postureResult.formCheck.footPlacement.note} />
                  </View>

                  <View style={styles.postureSection}>
                    <Text style={styles.postureSectionTitle}>{t("analysis.posture.injuryRisk")}</Text>
                    <View style={styles.injuryRiskRow}>
                      <View style={[styles.injuryRiskBadge, { backgroundColor: postureResult.injuryRisk.level === "낮음" ? Colors.success : postureResult.injuryRisk.level === "보통" ? Colors.warning : Colors.danger }]}>
                        <Text style={styles.injuryRiskBadgeText}>{tv("analysis.level", postureResult.injuryRisk.level)}</Text>
                      </View>
                      <Text style={styles.injuryRiskScore}>{postureResult.injuryRisk.score}/10</Text>
                    </View>
                    <Text style={styles.injuryRiskDetails}>{postureResult.injuryRisk.details}</Text>
                    {postureResult.injuryRisk.vulnerableAreas.length > 0 && (
                      <View style={styles.vulnerableAreasRow}>
                        {postureResult.injuryRisk.vulnerableAreas.map((area, idx) => (
                          <View key={idx} style={styles.vulnerableAreaTag}>
                            <Ionicons name="warning" size={12} color={Colors.warning} />
                            <Text style={styles.vulnerableAreaText}>{area}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>

                  {postureResult.corrections.length > 0 && (
                    <View style={styles.postureSection}>
                      <Text style={styles.postureSectionTitle}>{t("analysis.posture.corrections")}</Text>
                      {postureResult.corrections.map((c, idx) => (
                        <View key={idx} style={styles.correctionItem}>
                          <View style={styles.correctionHeader}>
                            <View style={[styles.correctionPriority, { backgroundColor: c.priority === "높음" ? Colors.danger : c.priority === "보통" ? Colors.warning : Colors.info }]}>
                              <Text style={styles.correctionPriorityText}>{tv("analysis.priority", c.priority)}</Text>
                            </View>
                            <Text style={styles.correctionArea}>{c.area}</Text>
                          </View>
                          <Text style={styles.correctionIssue}>{c.issue}</Text>
                          <Text style={styles.correctionFix}>{c.fix}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {postureResult.goodPoints.length > 0 && (
                    <View style={styles.postureSection}>
                      <Text style={styles.postureSectionTitle}>{t("analysis.posture.goodPoints")}</Text>
                      {postureResult.goodPoints.map((point, idx) => (
                        <View key={idx} style={styles.goodPointItem}>
                          <Ionicons name="checkmark-circle" size={18} color={Colors.success} />
                          <Text style={styles.goodPointText}>{point}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  <View style={styles.postureSection}>
                    <Text style={styles.postureSectionTitle}>{t("analysis.posture.summary")}</Text>
                    <Text style={styles.postureSummaryText}>{postureResult.summary}</Text>
                  </View>

                  <View style={styles.postureFeedbackSection}>
                    <Text style={styles.postureFeedbackTitle}>{t("analysis.posture.feedbackTitle")}</Text>
                    <Pressable
                      style={[styles.postureFeedbackTrainerBtn, submittingFeedback && styles.analyzeBtnDisabled]}
                      onPress={handlePostureTrainerFeedback}
                      disabled={submittingFeedback}
                    >
                      <Ionicons name="person-outline" size={18} color={Colors.white} />
                      <Text style={styles.postureFeedbackBtnText}>{t("analysis.posture.trainerFeedback")}</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.postureFeedbackAIBtn, submittingFeedback && styles.analyzeBtnDisabled]}
                      onPress={handlePostureAIFeedback}
                      disabled={submittingFeedback}
                    >
                      <Ionicons name="sparkles" size={18} color="#D4AF37" />
                      <Text style={styles.postureFeedbackAIBtnText}>{t("analysis.posture.aiFeedback")}</Text>
                    </Pressable>
                  </View>

                  <Pressable style={styles.postureRetryBtn} onPress={() => { setVideoUri(null); setVideoThumbnailUri(null); setVideoFrameBase64(null); setPostureResult(null); }}>
                    <Ionicons name="refresh" size={18} color="#8B5CF6" />
                    <Text style={styles.postureRetryBtnText}>{t("analysis.posture.analyzeOther")}</Text>
                  </Pressable>
                </View>
              )}
              {!videoUri && (
                <View style={styles.shoeTipList}>
                  <View style={styles.tipItem}>
                    <Ionicons name="videocam" size={14} color={Colors.textMuted} />
                    <Text style={styles.shoeTipText}>{t("analysis.video.tip1")}</Text>
                  </View>
                  <View style={styles.tipItem}>
                    <Ionicons name="body" size={14} color={Colors.textMuted} />
                    <Text style={styles.shoeTipText}>{t("analysis.video.tip2")}</Text>
                  </View>
                </View>
              )}
            </View>

            <View style={styles.photoSection}>
              <Pressable
                style={styles.multiViewToggle}
                onPress={() => setComparisonOpen(!comparisonOpen)}
              >
                <View style={styles.multiViewToggleLeft}>
                  <MaterialCommunityIcons name="compare" size={18} color="#10B981" />
                  <Text style={styles.multiViewToggleText}>{t("analysis.comparison.toggle")}</Text>
                  {(beforeImageBase64 || afterImageBase64) && (
                    <View style={[styles.multiViewBadge, { backgroundColor: "#10B981" }]}>
                      <Text style={styles.multiViewBadgeText}>
                        {(beforeImageBase64 ? 1 : 0) + (afterImageBase64 ? 1 : 0)}
                      </Text>
                    </View>
                  )}
                </View>
                <Ionicons name={comparisonOpen ? "chevron-up" : "chevron-down"} size={20} color={Colors.textMuted} />
              </Pressable>
              {!comparisonOpen && !beforeImageBase64 && !afterImageBase64 && (
                <Text style={styles.photoSectionDesc}>
                  {t("analysis.comparison.desc")}
                </Text>
              )}
              {comparisonOpen && !comparisonResult && (
                <View style={styles.multiViewContainer}>
                  <View style={styles.comparisonRow}>
                    <View style={styles.comparisonSlot}>
                      <View style={styles.comparisonSlotHeader}>
                        <View style={[styles.comparisonBadge, { backgroundColor: "#6366F1" }]}>
                          <Text style={styles.comparisonBadgeText}>{t("analysis.comparison.beforeShort")}</Text>
                        </View>
                        <Text style={styles.comparisonSlotLabel}>{t("analysis.comparison.before")}</Text>
                      </View>
                      {beforeImageUri ? (
                        <View style={styles.comparisonPreview}>
                          <Image source={{ uri: beforeImageUri }} style={styles.comparisonThumb} resizeMode="cover" />
                          <Pressable style={styles.multiViewRemove} onPress={() => { setBeforeImageUri(null); setBeforeImageBase64(null); setComparisonResult(null); }}>
                            <Ionicons name="close-circle" size={22} color={Colors.danger} />
                          </Pressable>
                        </View>
                      ) : (
                        <Pressable style={styles.comparisonPlaceholder} onPress={() => pickComparisonImage("before")}>
                          <Ionicons name="images-outline" size={28} color="#6366F1" />
                          <Text style={styles.comparisonPlaceholderText}>{t("analysis.comparison.selectFromGallery")}</Text>
                        </Pressable>
                      )}
                    </View>
                    <View style={styles.comparisonArrow}>
                      <Ionicons name="arrow-forward" size={24} color={Colors.textMuted} />
                    </View>
                    <View style={styles.comparisonSlot}>
                      <View style={styles.comparisonSlotHeader}>
                        <View style={[styles.comparisonBadge, { backgroundColor: "#10B981" }]}>
                          <Text style={styles.comparisonBadgeText}>{t("analysis.comparison.afterShort")}</Text>
                        </View>
                        <Text style={styles.comparisonSlotLabel}>{t("analysis.comparison.after")}</Text>
                      </View>
                      {afterImageUri ? (
                        <View style={styles.comparisonPreview}>
                          <Image source={{ uri: afterImageUri }} style={styles.comparisonThumb} resizeMode="cover" />
                          <Pressable style={styles.multiViewRemove} onPress={() => { setAfterImageUri(null); setAfterImageBase64(null); setComparisonResult(null); }}>
                            <Ionicons name="close-circle" size={22} color={Colors.danger} />
                          </Pressable>
                        </View>
                      ) : (
                        <Pressable style={styles.comparisonPlaceholder} onPress={() => pickComparisonImage("after")}>
                          <Ionicons name="images-outline" size={28} color="#10B981" />
                          <Text style={styles.comparisonPlaceholderText}>{t("analysis.comparison.selectFromGallery")}</Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                  <Pressable
                    style={[styles.comparisonAnalyzeBtn, (!beforeImageBase64 || !afterImageBase64 || analyzingComparison) && styles.analyzeBtnDisabled]}
                    onPress={analyzeComparison}
                    disabled={!beforeImageBase64 || !afterImageBase64 || analyzingComparison}
                  >
                    {analyzingComparison ? (
                      <>
                        <ActivityIndicator size="small" color={Colors.white} />
                        <Text style={styles.comparisonAnalyzeBtnText}>{t("analysis.comparison.analyzing")}</Text>
                      </>
                    ) : (
                      <>
                        <MaterialCommunityIcons name="compare-horizontal" size={20} color={Colors.white} />
                        <Text style={styles.comparisonAnalyzeBtnText}>
                          {beforeImageBase64 && afterImageBase64 ? t("analysis.comparison.analyze") : t("analysis.comparison.selectBoth")}
                        </Text>
                      </>
                    )}
                  </Pressable>
                </View>
              )}
              {comparisonOpen && comparisonResult && (
                <View style={styles.multiViewContainer}>
                  <View style={styles.comparisonResultCard}>
                    <View style={styles.comparisonScoreRow}>
                      <View style={[styles.compositeGradeBadge, { backgroundColor: getGradeColor(comparisonResult.overallChange?.grade || "C") }]}>
                        <Text style={styles.compositeGradeText}>{comparisonResult.overallChange?.grade || "?"}</Text>
                      </View>
                      <View style={styles.compositeScoreInfo}>
                        <Text style={styles.compositeScoreValue}>{t("analysis.comparison.changeScore", { score: comparisonResult.overallChange?.score || 0 })}</Text>
                        <Text style={styles.compositeScoreLabel}>{t("analysis.comparison.changeScoreLabel")}</Text>
                      </View>
                    </View>
                    <Text style={styles.comparisonSummaryText}>{comparisonResult.overallChange?.summary}</Text>
                  </View>

                  <View style={styles.comparisonBeforeAfterImages}>
                    {beforeImageUri && (
                      <View style={styles.comparisonImageCol}>
                        <View style={[styles.comparisonBadge, { backgroundColor: "#6366F1", alignSelf: "center" as const, marginBottom: 4 }]}>
                          <Text style={styles.comparisonBadgeText}>{t("analysis.comparison.beforeShort")}</Text>
                        </View>
                        <Image source={{ uri: beforeImageUri }} style={styles.comparisonResultImage} resizeMode="cover" />
                      </View>
                    )}
                    {afterImageUri && (
                      <View style={styles.comparisonImageCol}>
                        <View style={[styles.comparisonBadge, { backgroundColor: "#10B981", alignSelf: "center" as const, marginBottom: 4 }]}>
                          <Text style={styles.comparisonBadgeText}>{t("analysis.comparison.afterShort")}</Text>
                        </View>
                        <Image source={{ uri: afterImageUri }} style={styles.comparisonResultImage} resizeMode="cover" />
                      </View>
                    )}
                  </View>

                  {comparisonResult.bodyChanges && (
                    <View style={styles.comparisonSection}>
                      <Text style={styles.comparisonSectionTitle}>{t("analysis.comparison.bodyChanges")}</Text>
                      {[
                        { key: "upperBody", label: t("analysis.comparison.upperBody"), icon: "body-outline" as const },
                        { key: "core", label: t("analysis.comparison.core"), icon: "fitness-outline" as const },
                        { key: "lowerBody", label: t("analysis.comparison.lowerBody"), icon: "walk-outline" as const },
                      ].map(({ key, label, icon }) => {
                        const change = comparisonResult.bodyChanges[key];
                        if (!change) return null;
                        const changeColor = change.change === "개선" ? Colors.success : change.change === "유지" ? Colors.info : Colors.warning;
                        return (
                          <View key={key} style={styles.comparisonChangeItem}>
                            <View style={styles.comparisonChangeHeader}>
                              <Ionicons name={icon} size={16} color={changeColor} />
                              <Text style={styles.comparisonChangeLabel}>{label}</Text>
                              <View style={[styles.comparisonChangeBadge, { backgroundColor: changeColor }]}>
                                <Text style={styles.comparisonChangeBadgeText}>{tv("analysis.change", change.change)}</Text>
                              </View>
                            </View>
                            <Text style={styles.comparisonChangeDesc}>{change.description}</Text>
                            {change.details?.map((d: string, i: number) => (
                              <View key={i} style={styles.comparisonDetailRow}>
                                <Ionicons name="checkmark" size={14} color={changeColor} />
                                <Text style={styles.comparisonDetailText}>{d}</Text>
                              </View>
                            ))}
                          </View>
                        );
                      })}
                    </View>
                  )}

                  {comparisonResult.postureChanges && (
                    <View style={styles.comparisonSection}>
                      <Text style={styles.comparisonSectionTitle}>{t("analysis.comparison.postureChanges")}</Text>
                      <Text style={styles.comparisonChangeDesc}>{comparisonResult.postureChanges.overallPosture}</Text>
                      {comparisonResult.postureChanges.improvements?.length > 0 && (
                        <View style={{ marginTop: 8 }}>
                          <Text style={[styles.comparisonChangeLabel, { marginBottom: 4 }]}>{t("analysis.comparison.improved")}</Text>
                          {comparisonResult.postureChanges.improvements.map((p: string, i: number) => (
                            <View key={i} style={styles.comparisonDetailRow}>
                              <Ionicons name="checkmark-circle" size={14} color={Colors.success} />
                              <Text style={styles.comparisonDetailText}>{p}</Text>
                            </View>
                          ))}
                        </View>
                      )}
                      {comparisonResult.postureChanges.remaining?.length > 0 && (
                        <View style={{ marginTop: 8 }}>
                          <Text style={[styles.comparisonChangeLabel, { marginBottom: 4 }]}>{t("analysis.comparison.needsImprovement")}</Text>
                          {comparisonResult.postureChanges.remaining.map((p: string, i: number) => (
                            <View key={i} style={styles.comparisonDetailRow}>
                              <Ionicons name="alert-circle" size={14} color={Colors.warning} />
                              <Text style={styles.comparisonDetailText}>{p}</Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  )}

                  {comparisonResult.bodyComposition && (
                    <View style={styles.comparisonSection}>
                      <Text style={styles.comparisonSectionTitle}>{t("analysis.comparison.compositionEstimate")}</Text>
                      <View style={styles.comparisonCompositionRow}>
                        <View style={styles.comparisonCompositionItem}>
                          <MaterialCommunityIcons name="arm-flex" size={18} color={Colors.success} />
                          <Text style={styles.comparisonCompositionLabel}>{t("analysis.comparison.muscle")}</Text>
                          <Text style={styles.comparisonCompositionValue}>{comparisonResult.bodyComposition.muscleChange}</Text>
                        </View>
                        <View style={styles.comparisonCompositionItem}>
                          <MaterialCommunityIcons name="water-percent" size={18} color={Colors.info} />
                          <Text style={styles.comparisonCompositionLabel}>{t("analysis.comparison.bodyFat")}</Text>
                          <Text style={styles.comparisonCompositionValue}>{comparisonResult.bodyComposition.fatChange}</Text>
                        </View>
                      </View>
                      <Text style={styles.comparisonChangeDesc}>{comparisonResult.bodyComposition.proportionChange}</Text>
                    </View>
                  )}

                  {comparisonResult.recommendations && (
                    <View style={styles.comparisonSection}>
                      <Text style={styles.comparisonSectionTitle}>{t("analysis.comparison.recommendations")}</Text>
                      {comparisonResult.recommendations.keepDoing?.length > 0 && (
                        <View style={{ marginBottom: 8 }}>
                          <Text style={[styles.comparisonChangeLabel, { color: Colors.success, marginBottom: 4 }]}>{t("analysis.comparison.keepDoing")}</Text>
                          {comparisonResult.recommendations.keepDoing.map((r: string, i: number) => (
                            <View key={i} style={styles.comparisonDetailRow}>
                              <Ionicons name="thumbs-up" size={14} color={Colors.success} />
                              <Text style={styles.comparisonDetailText}>{r}</Text>
                            </View>
                          ))}
                        </View>
                      )}
                      {comparisonResult.recommendations.improve?.length > 0 && (
                        <View style={{ marginBottom: 8 }}>
                          <Text style={[styles.comparisonChangeLabel, { color: Colors.accent, marginBottom: 4 }]}>{t("analysis.comparison.improve")}</Text>
                          {comparisonResult.recommendations.improve.map((r: string, i: number) => (
                            <View key={i} style={styles.comparisonDetailRow}>
                              <Ionicons name="trending-up" size={14} color={Colors.accent} />
                              <Text style={styles.comparisonDetailText}>{r}</Text>
                            </View>
                          ))}
                        </View>
                      )}
                      {comparisonResult.recommendations.nextGoal && (
                        <View style={styles.comparisonNextGoal}>
                          <Ionicons name="flag" size={16} color="#D4AF37" />
                          <Text style={styles.comparisonNextGoalText}>{comparisonResult.recommendations.nextGoal}</Text>
                        </View>
                      )}
                    </View>
                  )}

                  {comparisonResult.motivationalMessage && (
                    <View style={styles.comparisonMotivation}>
                      <MaterialCommunityIcons name="star-four-points" size={20} color="#D4AF37" />
                      <Text style={styles.comparisonMotivationText}>{comparisonResult.motivationalMessage}</Text>
                    </View>
                  )}

                  <Pressable style={styles.postureRetryBtn} onPress={resetComparison}>
                    <Ionicons name="refresh" size={18} color="#10B981" />
                    <Text style={[styles.postureRetryBtnText, { color: "#10B981" }]}>{t("analysis.comparison.compareAgain")}</Text>
                  </Pressable>
                </View>
              )}
            </View>

            <View style={styles.heightInput}>
              <Text style={styles.heightLabel}>{t("analysis.height.label")}</Text>
              <View style={styles.heightRow}>
                <TextInput
                  style={styles.heightField}
                  value={height}
                  onChangeText={setHeight}
                  placeholder="170"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="numeric"
                  maxLength={3}
                />
                <Text style={styles.heightUnit}>cm</Text>
              </View>
            </View>

            <View style={styles.medicalInput}>
              <View style={styles.medicalLabelRow}>
                <MaterialCommunityIcons name="medical-bag" size={16} color="#EF4444" />
                <Text style={styles.medicalLabel}>{t("analysis.medical.label")}</Text>
              </View>
              <Text style={styles.medicalHint}>
                {t("analysis.medical.hint")}
              </Text>
              <TextInput
                style={styles.medicalField}
                value={medicalSymptoms}
                onChangeText={setMedicalSymptoms}
                placeholder={t("analysis.medical.placeholder")}
                placeholderTextColor={Colors.textMuted}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
              {medicalSymptoms.trim().length > 0 && (
                <View style={styles.medicalWarning}>
                  <Ionicons name="information-circle" size={14} color={Colors.warning} />
                  <Text style={styles.medicalWarningText}>
                    {t("analysis.medical.warning")}
                  </Text>
                </View>
              )}
            </View>

            <Pressable
              style={[styles.analyzeBtn, (!imageBase64 || analyzing) && styles.analyzeBtnDisabled]}
              onPress={analyzeBody}
              disabled={!imageBase64 || analyzing}
              testID="analyze-btn"
            >
              {analyzing ? (
                <>
                  <ActivityIndicator size="small" color={Colors.white} />
                  <Text style={styles.analyzeBtnText}>{t("analysis.analyze.analyzing")}</Text>
                </>
              ) : (
                <>
                  <MaterialCommunityIcons name="brain" size={20} color={Colors.white} />
                  <Text style={styles.analyzeBtnText}>
                    {multiViewCount > 0
                      ? t("analysis.analyze.multiView", { count: multiViewCount + 1 })
                      : shoeImageBase64
                        ? t("analysis.analyze.withGait")
                        : t("analysis.analyze.start")}
                  </Text>
                </>
              )}
            </Pressable>
          </>
        ) : (
          <>
            <View style={styles.bodyTypeCard}>
              <View style={[styles.bodyTypeBadge, { backgroundColor: BODY_TYPE_COLORS[result.bodyType] || Colors.info }]}>
                <Text style={styles.bodyTypeLetter}>{result.bodyType}</Text>
              </View>
              <Text style={styles.bodyTypeName}>{t("analysis.result.bodyMbti")}</Text>
              <Text style={styles.bodyTypeLabel}>{t(`analysis.bodyTypeNames.${result.bodyType}`, { defaultValue: result.bodyType })}</Text>
              <Text style={styles.bodyTypeDesc}>{result.bodyTypeDescription}</Text>
              {analyzedAt && (
                <Text style={styles.analyzedDate}>
                  {t("analysis.result.analyzedDate", { date: new Date(analyzedAt).toLocaleDateString(isEnglish ? "en-US" : "ko-KR") })}
                </Text>
              )}
            </View>

            <View style={styles.ratioCard}>
              <Text style={styles.sectionTitle}>{t("analysis.result.bodyRatio")}</Text>
              <View style={styles.ratioRow}>
                <View style={styles.ratioItem}>
                  <Text style={styles.ratioLabel}>{t("analysis.result.armToHeight")}</Text>
                  <Text style={styles.ratioValue}>{result.ratios.armToHeight.toFixed(2)}</Text>
                  <View style={styles.ratioBar}>
                    <View style={styles.ratioBarBg}>
                      <View style={[styles.ratioBarMarker, { left: `${Math.min(result.ratios.armToHeight * 100, 100)}%` }]} />
                    </View>
                    <View style={styles.ratioLabelsRow}>
                      <Text style={styles.ratioMinMax}>{t("analysis.result.ratioShort")}</Text>
                      <Text style={styles.ratioMinMax}>{t("analysis.result.ratioAvg100")}</Text>
                      <Text style={styles.ratioMinMax}>{t("analysis.result.ratioLong")}</Text>
                    </View>
                  </View>
                </View>
                <View style={styles.ratioItem}>
                  <Text style={styles.ratioLabel}>{t("analysis.result.upperToLower")}</Text>
                  <Text style={styles.ratioValue}>{result.ratios.upperToLower.toFixed(2)}</Text>
                  <View style={styles.ratioBar}>
                    <View style={styles.ratioBarBg}>
                      <View style={[styles.ratioBarMarker, { left: `${Math.min(result.ratios.upperToLower * 50, 100)}%` }]} />
                    </View>
                    <View style={styles.ratioLabelsRow}>
                      <Text style={styles.ratioMinMax}>{t("analysis.result.ratioLower")}</Text>
                      <Text style={styles.ratioMinMax}>{t("analysis.result.ratioAvg10")}</Text>
                      <Text style={styles.ratioMinMax}>{t("analysis.result.ratioUpper")}</Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>{t("analysis.result.upperBody")}</Text>
              {[
                { key: "shoulderWidth", label: t("analysis.result.shoulderWidth"), icon: "resize-outline" as const },
                { key: "armLength", label: t("analysis.result.armLength"), icon: "hand-left-outline" as const },
                { key: "neckLength", label: t("analysis.result.neckLength"), icon: "body-outline" as const },
                { key: "spineAlignment", label: t("analysis.result.spineAlignment"), icon: "fitness-outline" as const },
              ].map(({ key, label, icon }) => {
                const item = result.upperBody[key as keyof typeof result.upperBody];
                return (
                  <View key={key} style={styles.measureRow}>
                    <Ionicons name={icon} size={18} color={Colors.accent} />
                    <Text style={styles.measureLabel}>{label}</Text>
                    <View style={styles.measureValueBadge}>
                      <Text style={styles.measureValue}>{item.value}</Text>
                    </View>
                    <Text style={styles.measureNote}>{item.note}</Text>
                  </View>
                );
              })}
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>{t("analysis.result.lowerBody")}</Text>
              {[
                { key: "hipWidth", label: t("analysis.result.hipWidth"), icon: "resize-outline" as const },
                { key: "legLength", label: t("analysis.result.legLength"), icon: "walk-outline" as const },
                { key: "kneeAlignment", label: t("analysis.result.kneeAlignment"), icon: "fitness-outline" as const },
              ].map(({ key, label, icon }) => {
                const item = result.lowerBody[key as keyof typeof result.lowerBody];
                return (
                  <View key={key} style={styles.measureRow}>
                    <Ionicons name={icon} size={18} color={Colors.info} />
                    <Text style={styles.measureLabel}>{label}</Text>
                    <View style={styles.measureValueBadge}>
                      <Text style={styles.measureValue}>{item.value}</Text>
                    </View>
                    <Text style={styles.measureNote}>{item.note}</Text>
                  </View>
                );
              })}
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>{t("analysis.result.postureAnalysis")}</Text>
              <ScoreBar score={result.posture.overallAlignment.score} label={t("analysis.result.overallAlignment")} note={result.posture.overallAlignment.note} />
              <ScoreBar score={result.posture.shoulderBalance.score} label={t("analysis.result.shoulderBalance")} note={result.posture.shoulderBalance.note} />
              <ScoreBar score={result.posture.hipBalance.score} label={t("analysis.result.hipBalance")} note={result.posture.hipBalance.note} />
              <ScoreBar score={result.posture.spinalCurvature.score} label={t("analysis.result.spinalCurvature")} note={result.posture.spinalCurvature.note} />
            </View>

            {result.multiViewAnalysis && (
              <View style={styles.sectionCard}>
                <View style={styles.multiViewResultHeader}>
                  <MaterialCommunityIcons name="human-male-board" size={22} color="#8B5CF6" />
                  <Text style={styles.sectionTitle}>{t("analysis.multiViewResult.title")}</Text>
                </View>
                <View style={styles.compositeScoreCard}>
                  <View style={[styles.compositeGradeBadge, { backgroundColor: getGradeColor(result.multiViewAnalysis.compositeGrade) }]}>
                    <Text style={styles.compositeGradeText}>{result.multiViewAnalysis.compositeGrade}</Text>
                  </View>
                  <View style={styles.compositeScoreInfo}>
                    <Text style={styles.compositeScoreValue}>{t("analysis.multiViewResult.compositeScore", { score: result.multiViewAnalysis.compositePostureScore })}</Text>
                    <Text style={styles.compositeScoreLabel}>{t("analysis.multiViewResult.compositeScoreLabel")}</Text>
                  </View>
                </View>
                <View style={styles.compositeBar}>
                  <View style={[styles.compositeBarFill, { width: `${result.multiViewAnalysis.compositePostureScore}%`, backgroundColor: getGradeColor(result.multiViewAnalysis.compositeGrade) }]} />
                </View>

                {result.multiViewAnalysis.sideView && (
                  <View style={styles.viewSection}>
                    <Text style={styles.viewSectionTitle}>
                      <MaterialCommunityIcons name="human-male-height" size={16} color="#8B5CF6" /> {t("analysis.multiViewResult.sideTitle")}
                    </Text>
                    {[
                      { label: t("analysis.multiViewResult.forwardHead"), data: result.multiViewAnalysis.sideView.forwardHeadPosture },
                      { label: t("analysis.multiViewResult.roundedShoulders"), data: result.multiViewAnalysis.sideView.roundedShoulders },
                      { label: t("analysis.multiViewResult.anteriorPelvicTilt"), data: result.multiViewAnalysis.sideView.anteriorPelvicTilt },
                    ].filter(i => i.data).map((item, idx) => (
                      <View key={idx} style={styles.viewDetailRow}>
                        <View style={[styles.severityBadge, { backgroundColor: getSeverityColor(item.data.severity ?? "") }]}>
                          <Text style={styles.severityText}>{tv("analysis.severity", item.data.severity)}</Text>
                        </View>
                        <Text style={styles.viewDetailLabel}>{item.label}</Text>
                        <Text style={styles.viewDetailNote}>{item.data.note}</Text>
                      </View>
                    ))}
                    {result.multiViewAnalysis.sideView.spinalCurve && (
                      <View style={styles.viewDetailRow}>
                        <View style={[styles.severityBadge, { backgroundColor: Colors.info }]}>
                          <Text style={styles.severityText}>{result.multiViewAnalysis.sideView.spinalCurve.type}</Text>
                        </View>
                        <Text style={styles.viewDetailLabel}>{t("analysis.multiViewResult.spinalCurve")}</Text>
                        <Text style={styles.viewDetailNote}>{result.multiViewAnalysis.sideView.spinalCurve.note}</Text>
                      </View>
                    )}
                  </View>
                )}

                {result.multiViewAnalysis.backView && (
                  <View style={styles.viewSection}>
                    <Text style={styles.viewSectionTitle}>
                      <MaterialCommunityIcons name="human" size={16} color="#8B5CF6" /> {t("analysis.multiViewResult.backTitle")}
                    </Text>
                    {[
                      { label: t("analysis.multiViewResult.scoliosis"), data: result.multiViewAnalysis.backView.scoliosis },
                      { label: t("analysis.multiViewResult.scapularWinging"), data: result.multiViewAnalysis.backView.scapularWinging },
                      { label: t("analysis.multiViewResult.shoulderAsymmetry"), data: result.multiViewAnalysis.backView.shoulderAsymmetry },
                      { label: t("analysis.multiViewResult.pelvicAsymmetry"), data: result.multiViewAnalysis.backView.pelvicAsymmetry },
                    ].filter(i => i.data).map((item, idx) => (
                      <View key={idx} style={styles.viewDetailRow}>
                        <View style={[styles.severityBadge, { backgroundColor: item.data.detected ? Colors.warning : Colors.success }]}>
                          <Text style={styles.severityText}>{item.data.detected ? (item.data.severity ? tv("analysis.severity", item.data.severity) : t("analysis.multiViewResult.detected")) : t("analysis.multiViewResult.normal")}</Text>
                        </View>
                        <Text style={styles.viewDetailLabel}>{item.label}</Text>
                        <Text style={styles.viewDetailNote}>{item.data.note}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {result.multiViewAnalysis.squatView && (
                  <View style={styles.viewSection}>
                    <Text style={styles.viewSectionTitle}>
                      <MaterialCommunityIcons name="human-handsdown" size={16} color="#8B5CF6" /> {t("analysis.multiViewResult.squatTitle")}
                    </Text>
                    {result.multiViewAnalysis.squatView.kneeValgus && (
                      <View style={styles.viewDetailRow}>
                        <View style={[styles.severityBadge, { backgroundColor: getSeverityColor(result.multiViewAnalysis.squatView.kneeValgus.severity ?? "") }]}>
                          <Text style={styles.severityText}>{tv("analysis.severity", result.multiViewAnalysis.squatView.kneeValgus.severity)}</Text>
                        </View>
                        <Text style={styles.viewDetailLabel}>{t("analysis.multiViewResult.kneeValgus")}</Text>
                        <Text style={styles.viewDetailNote}>{result.multiViewAnalysis.squatView.kneeValgus.note}</Text>
                      </View>
                    )}
                    {result.multiViewAnalysis.squatView.squatDepth && (
                      <View style={styles.viewDetailRow}>
                        <View style={[styles.severityBadge, { backgroundColor: Colors.info }]}>
                          <Text style={styles.severityText}>{result.multiViewAnalysis.squatView.squatDepth.value}</Text>
                        </View>
                        <Text style={styles.viewDetailLabel}>{t("analysis.multiViewResult.squatDepth")}</Text>
                        <Text style={styles.viewDetailNote}>{result.multiViewAnalysis.squatView.squatDepth.note}</Text>
                      </View>
                    )}
                    <View style={styles.mobilityRow}>
                      {result.multiViewAnalysis.squatView.hipMobility && (
                        <View style={styles.mobilityItem}>
                          <Text style={styles.mobilityLabel}>{t("analysis.multiViewResult.hipMobility")}</Text>
                          <Text style={[styles.mobilityScore, { color: getScoreColor(result.multiViewAnalysis.squatView.hipMobility.score) }]}>
                            {result.multiViewAnalysis.squatView.hipMobility.score}/5
                          </Text>
                        </View>
                      )}
                      {result.multiViewAnalysis.squatView.ankleMobility && (
                        <View style={styles.mobilityItem}>
                          <Text style={styles.mobilityLabel}>{t("analysis.multiViewResult.ankleMobility")}</Text>
                          <Text style={[styles.mobilityScore, { color: getScoreColor(result.multiViewAnalysis.squatView.ankleMobility.score) }]}>
                            {result.multiViewAnalysis.squatView.ankleMobility.score}/5
                          </Text>
                        </View>
                      )}
                      {result.multiViewAnalysis.squatView.balance && (
                        <View style={styles.mobilityItem}>
                          <Text style={styles.mobilityLabel}>{t("analysis.multiViewResult.balance")}</Text>
                          <Text style={[styles.mobilityScore, { color: getScoreColor(result.multiViewAnalysis.squatView.balance.score) }]}>
                            {result.multiViewAnalysis.squatView.balance.score}/5
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                )}

                {result.multiViewAnalysis.priorityCorrections?.length > 0 && (
                  <View style={styles.viewSection}>
                    <Text style={styles.viewSectionTitle}>{t("analysis.multiViewResult.priorityCorrections")}</Text>
                    {result.multiViewAnalysis.priorityCorrections.map((c: any, idx: number) => (
                      <View key={idx} style={styles.correctionItem}>
                        <View style={styles.correctionHeader}>
                          <View style={[styles.correctionPriority, { backgroundColor: c.priority === "높음" ? Colors.danger : c.priority === "중간" ? Colors.warning : Colors.info }]}>
                            <Text style={styles.correctionPriorityText}>{tv("analysis.priority", c.priority)}</Text>
                          </View>
                          <Text style={styles.correctionArea}>{c.issue}</Text>
                        </View>
                        <Text style={styles.correctionIssue}>{t("analysis.multiViewResult.correctionExercise", { exercise: c.exercise })}</Text>
                        <Text style={styles.correctionFix}>{c.description}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}

            {result.gaitAnalysis && (
              <>
                <View style={styles.gaitHeaderCard}>
                  <MaterialCommunityIcons name="shoe-print" size={28} color={Colors.info} />
                  <Text style={styles.gaitHeaderTitle}>{t("analysis.gait.headerTitle")}</Text>
                  <Text style={styles.gaitHeaderDesc}>{t("analysis.gait.headerDesc")}</Text>
                </View>

                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>{t("analysis.gait.wearPatternTitle")}</Text>
                  <View style={styles.wearPatternBadgeRow}>
                    <View style={[styles.wearPatternBadge, { backgroundColor: WEAR_PATTERN_COLORS[result.gaitAnalysis.wearPattern.type] || Colors.info }]}>
                      <MaterialCommunityIcons name="shoe-formal" size={16} color={Colors.white} />
                      <Text style={styles.wearPatternBadgeText}>{tv("analysis.wearPatternType", result.gaitAnalysis.wearPattern.type)}</Text>
                    </View>
                    <View style={styles.leftRightBadge}>
                      <Text style={styles.leftRightText}>{result.gaitAnalysis.wearPattern.leftRight}</Text>
                    </View>
                  </View>
                  <Text style={styles.wearPatternDesc}>{result.gaitAnalysis.wearPattern.description}</Text>
                </View>

                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>{t("analysis.gait.gaitTypeTitle")}</Text>
                  <View style={styles.gaitTypeBadge}>
                    <MaterialCommunityIcons name="walk" size={20} color={Colors.accent} />
                    <Text style={styles.gaitTypeText}>{result.gaitAnalysis.gaitType.type}</Text>
                  </View>
                  <Text style={styles.gaitTypeDesc}>{result.gaitAnalysis.gaitType.description}</Text>
                </View>

                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>{t("analysis.gait.footAlignmentTitle")}</Text>
                  <View style={styles.measureRow}>
                    <MaterialCommunityIcons name="foot-print" size={18} color={Colors.info} />
                    <Text style={styles.measureLabel}>{t("analysis.gait.archType")}</Text>
                    <View style={styles.measureValueBadge}>
                      <Text style={styles.measureValue}>{result.gaitAnalysis.footAlignment.archType}</Text>
                    </View>
                  </View>
                  <ScoreBar
                    score={result.gaitAnalysis.footAlignment.ankleAlignment.score}
                    label={t("analysis.gait.ankleAlignment")}
                    note={result.gaitAnalysis.footAlignment.ankleAlignment.note}
                  />
                  <View style={styles.measureRow}>
                    <MaterialCommunityIcons name="foot-print" size={18} color={Colors.info} />
                    <Text style={styles.measureLabel}>{t("analysis.gait.toe")}</Text>
                    <View style={styles.measureValueBadge}>
                      <Text style={styles.measureValue}>{result.gaitAnalysis.footAlignment.toeAlignment.value}</Text>
                    </View>
                    <Text style={styles.measureNote}>{result.gaitAnalysis.footAlignment.toeAlignment.note}</Text>
                  </View>
                </View>

                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>{t("analysis.gait.bodyImpactTitle")}</Text>
                  <ScoreBar score={result.gaitAnalysis.bodyImpact.kneeImpact.score} label={t("analysis.gait.kneeImpact")} note={result.gaitAnalysis.bodyImpact.kneeImpact.note} />
                  <ScoreBar score={result.gaitAnalysis.bodyImpact.hipImpact.score} label={t("analysis.gait.hipImpact")} note={result.gaitAnalysis.bodyImpact.hipImpact.note} />
                  <ScoreBar score={result.gaitAnalysis.bodyImpact.spineImpact.score} label={t("analysis.gait.spineImpact")} note={result.gaitAnalysis.bodyImpact.spineImpact.note} />
                </View>

                {result.gaitAnalysis.gaitRecommendations.length > 0 && (
                  <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>{t("analysis.gait.recommendTitle")}</Text>
                    {result.gaitAnalysis.gaitRecommendations.map((rec, i) => (
                      <View key={i} style={styles.recItem}>
                        <View style={[styles.recNumber, { backgroundColor: Colors.info }]}>
                          <Text style={styles.recNumberText}>{i + 1}</Text>
                        </View>
                        <Text style={styles.recText}>{rec}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {result.gaitAnalysis?.shoeSizeEstimate && (
                  <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>{t("analysis.shoeSize.title")}</Text>
                    <View style={styles.shoeSizeMainRow}>
                      <View style={styles.shoeSizeBigBadge}>
                        <Text style={styles.shoeSizeBigNum}>{result.gaitAnalysis.shoeSizeEstimate.estimatedSize}</Text>
                        <Text style={styles.shoeSizeBigUnit}>mm</Text>
                      </View>
                      <View style={styles.shoeSizeInfoCol}>
                        <View style={styles.shoeSizeTagRow}>
                          <View style={[styles.shoeSizeTag, { backgroundColor: result.gaitAnalysis.shoeSizeEstimate.ageGroup === "청소년" ? "#8B5CF6" : Colors.primary }]}>
                            <Text style={styles.shoeSizeTagText}>{tv("analysis.ageGroup", result.gaitAnalysis.shoeSizeEstimate.ageGroup)}</Text>
                          </View>
                          {result.gaitAnalysis.shoeSizeEstimate.gender !== "판단불가" && (
                            <View style={[styles.shoeSizeTag, { backgroundColor: result.gaitAnalysis.shoeSizeEstimate.gender === "여성" ? "#EC4899" : Colors.info }]}>
                              <Text style={styles.shoeSizeTagText}>{tv("analysis.gender", result.gaitAnalysis.shoeSizeEstimate.gender)}</Text>
                            </View>
                          )}
                          <View style={[styles.shoeSizeTag, { backgroundColor: Colors.accent }]}>
                            <Text style={styles.shoeSizeTagText}>{t("analysis.shoeSize.widthLabel", { width: result.gaitAnalysis.shoeSizeEstimate.width })}</Text>
                          </View>
                        </View>
                        <Text style={styles.shoeSizeRange}>{t("analysis.shoeSize.rangeLabel", { range: result.gaitAnalysis.shoeSizeEstimate.sizeRange })}</Text>
                        <Text style={styles.shoeSizeSystem}>{result.gaitAnalysis.shoeSizeEstimate.sizeSystem}</Text>
                      </View>
                    </View>
                    <View style={styles.shoeSizeDetailGrid}>
                      <View style={styles.shoeSizeDetailItem}>
                        <Ionicons name="resize" size={14} color={Colors.info} />
                        <Text style={styles.shoeSizeDetailLabel}>{t("analysis.shoeSize.footLength")}</Text>
                        <Text style={styles.shoeSizeDetailValue}>{result.gaitAnalysis.shoeSizeEstimate.footLength}</Text>
                      </View>
                      <View style={styles.shoeSizeDetailItem}>
                        <Ionicons name="swap-horizontal" size={14} color={Colors.info} />
                        <Text style={styles.shoeSizeDetailLabel}>{t("analysis.shoeSize.footWidth")}</Text>
                        <Text style={styles.shoeSizeDetailValue}>{result.gaitAnalysis.shoeSizeEstimate.footWidthCm}</Text>
                      </View>
                    </View>
                    <Text style={styles.shoeSizeWidthDesc}>{result.gaitAnalysis.shoeSizeEstimate.widthDescription}</Text>
                    {result.gaitAnalysis.shoeSizeEstimate.gender !== "판단불가" && (
                      <View style={styles.shoeSizeGenderReasonRow}>
                        <Ionicons name="information-circle" size={14} color={Colors.textMuted} />
                        <Text style={styles.shoeSizeGenderReason}>{result.gaitAnalysis.shoeSizeEstimate.genderReason}</Text>
                      </View>
                    )}
                  </View>
                )}

                {result.gaitAnalysis?.shoeRecommendations && (
                  <>
                    <View style={styles.shoeHeaderCard}>
                      <MaterialCommunityIcons name="shoe-sneaker" size={28} color={Colors.accent} />
                      <Text style={styles.shoeHeaderTitle}>{t("analysis.shoeRec.headerTitle")}</Text>
                      <Text style={styles.shoeHeaderDesc}>
                        {result.gaitAnalysis?.shoeSizeEstimate
                          ? `${tv("analysis.ageGroup", result.gaitAnalysis.shoeSizeEstimate.ageGroup)} · ${result.gaitAnalysis.shoeSizeEstimate.gender !== "판단불가" ? tv("analysis.gender", result.gaitAnalysis.shoeSizeEstimate.gender) + " · " : ""}${result.gaitAnalysis.shoeSizeEstimate.sizeRange}mm`
                          : t("analysis.shoeRec.headerDescFallback")}
                      </Text>
                    </View>

                    <View style={styles.sectionCard}>
                      <Text style={styles.sectionTitle}>{t("analysis.shoeRec.matchingTitle")}</Text>
                      <Text style={styles.shoeMatchingLogic}>{result.gaitAnalysis?.shoeRecommendations?.matchingLogic}</Text>
                    </View>

                    <View style={styles.shoeTabRow}>
                      <Pressable
                        style={[styles.shoeTabBtn, shoeTab === "current" && styles.shoeTabBtnActive]}
                        onPress={() => setShoeTab("current")}
                      >
                        <Ionicons name="footsteps" size={16} color={shoeTab === "current" ? Colors.white : Colors.textSecondary} />
                        <Text style={[styles.shoeTabText, shoeTab === "current" && styles.shoeTabTextActive]}>{t("analysis.shoeRec.tabCurrent")}</Text>
                      </Pressable>
                      <Pressable
                        style={[styles.shoeTabBtn, shoeTab === "after" && styles.shoeTabBtnActive]}
                        onPress={() => setShoeTab("after")}
                      >
                        <Ionicons name="trending-up" size={16} color={shoeTab === "after" ? Colors.white : Colors.textSecondary} />
                        <Text style={[styles.shoeTabText, shoeTab === "after" && styles.shoeTabTextActive]}>{t("analysis.shoeRec.tabAfter")}</Text>
                      </Pressable>
                    </View>

                    {shoeTab === "after" && result.gaitAnalysis?.shoeRecommendations?.afterCorrection && (
                      <View style={styles.correctionInfoCard}>
                        <Ionicons name="time-outline" size={16} color={Colors.info} />
                        <Text style={styles.correctionInfoText}>
                          {t("analysis.shoeRec.correctionTimeline", { timeline: result.gaitAnalysis.shoeRecommendations.afterCorrection.timeline })}
                        </Text>
                        <Text style={styles.correctionGaitText}>
                          {t("analysis.shoeRec.correctedGait", { gait: result.gaitAnalysis.shoeRecommendations.afterCorrection.correctedGaitType })}
                        </Text>
                      </View>
                    )}

                    <View style={styles.shoeCategoryRow}>
                      <Pressable
                        style={[styles.shoeCategoryBtn, shoeCategory === "daily" && styles.shoeCategoryBtnActive]}
                        onPress={() => setShoeCategory("daily")}
                      >
                        <MaterialCommunityIcons name="shoe-formal" size={16} color={shoeCategory === "daily" ? Colors.accent : Colors.textMuted} />
                        <Text style={[styles.shoeCategoryText, shoeCategory === "daily" && styles.shoeCategoryTextActive]}>{t("analysis.shoeRec.categoryDaily")}</Text>
                      </Pressable>
                      <Pressable
                        style={[styles.shoeCategoryBtn, shoeCategory === "workout" && styles.shoeCategoryBtnActive]}
                        onPress={() => setShoeCategory("workout")}
                      >
                        <MaterialCommunityIcons name="shoe-sneaker" size={16} color={shoeCategory === "workout" ? Colors.accent : Colors.textMuted} />
                        <Text style={[styles.shoeCategoryText, shoeCategory === "workout" && styles.shoeCategoryTextActive]}>{t("analysis.shoeRec.categoryWorkout")}</Text>
                      </Pressable>
                    </View>

                    {(() => {
                      const rec = result.gaitAnalysis?.shoeRecommendations;
                      if (!rec) return null;
                      const shoes = shoeTab === "current"
                        ? (shoeCategory === "daily" ? rec.current?.daily : rec.current?.workout)
                        : (shoeCategory === "daily" ? rec.afterCorrection?.daily : rec.afterCorrection?.workout);
                      if (!shoes || shoes.length === 0) return (
                        <View style={styles.sectionCard}>
                          <Text style={styles.shoeMatchingLogic}>{t("analysis.shoeRec.empty")}</Text>
                        </View>
                      );
                      return shoes.map((shoe: ShoeItem, idx: number) => (
                        <View key={idx} style={styles.shoeCard}>
                          <View style={styles.shoeCardHeader}>
                            <View style={styles.shoeBrandBadge}>
                              <Text style={styles.shoeBrandText}>{shoe.brand}</Text>
                            </View>
                            <Text style={styles.shoeModelText}>{shoe.model}</Text>
                          </View>
                          <View style={styles.shoeTypeBadge}>
                            <Text style={styles.shoeTypeText}>{shoe.type}</Text>
                            <Text style={styles.shoePriceText}>{shoe.priceRange}</Text>
                          </View>
                          <Text style={styles.shoeReasonText}>{shoe.reason}</Text>
                          <View style={styles.shoeSpecRow}>
                            {[
                              { label: t("analysis.shoeRec.archSupport"), val: shoe.archSupport },
                              { label: t("analysis.shoeRec.cushioning"), val: shoe.cushioning },
                              { label: t("analysis.shoeRec.stability"), val: shoe.stability },
                            ].map((spec, si) => (
                              <View key={si} style={styles.shoeSpecItem}>
                                <Text style={styles.shoeSpecLabel}>{spec.label}</Text>
                                <Text style={[styles.shoeSpecValue, { color: spec.val === "높음" ? Colors.success : spec.val === "보통" ? Colors.info : Colors.textSecondary }]}>{spec.val ? tv("analysis.level", spec.val) : "-"}</Text>
                              </View>
                            ))}
                          </View>
                          <View style={styles.shoeFeatureWrap}>
                            {(shoe.features || []).map((f, fi) => (
                              <View key={fi} style={styles.shoeFeatureBadge}>
                                <Text style={styles.shoeFeatureText}>{f}</Text>
                              </View>
                            ))}
                          </View>
                        </View>
                      ));
                    })()}
                  </>
                )}
              </>
            )}

            {result.prediction && (
              <>
                <View style={styles.predictionHeaderCard}>
                  <MaterialCommunityIcons name="crystal-ball" size={28} color="#8B5CF6" />
                  <Text style={styles.predictionHeaderTitle}>{t("analysis.prediction.headerTitle")}</Text>
                  {result.prediction.daysSincePhoto > 0 && (
                    <View style={styles.photoDateInfoRow}>
                      <Ionicons name="calendar-outline" size={14} color={Colors.textMuted} />
                      <Text style={styles.photoDateInfoText}>
                        {t("analysis.prediction.photoDateInfo", { date: result.prediction.photoDate, days: result.prediction.daysSincePhoto })}
                      </Text>
                    </View>
                  )}
                </View>

                {result.prediction.daysSincePhoto > 0 && (
                  <View style={styles.sectionCard}>
                    <View style={styles.predictionRow}>
                      <View style={[styles.predictionDot, { backgroundColor: Colors.info }]} />
                      <Text style={styles.predictionPeriod}>{t("analysis.prediction.currentEstimate")}</Text>
                    </View>
                    <Text style={styles.predictionText}>{result.prediction.currentEstimate}</Text>
                  </View>
                )}

                {result.prediction.exerciseImpact && (
                  <View style={[styles.sectionCard, styles.exerciseImpactCard]}>
                    <View style={styles.predictionRow}>
                      <Ionicons name="fitness" size={18} color={Colors.success} />
                      <Text style={styles.predictionPeriod}>{t("analysis.prediction.exerciseImpact")}</Text>
                    </View>
                    <Text style={styles.predictionText}>{result.prediction.exerciseImpact}</Text>
                  </View>
                )}

                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>{t("analysis.prediction.byPeriod")}</Text>
                  <View style={styles.timelineItem}>
                    <View style={styles.timelineDot}>
                      <Text style={styles.timelineDotText}>3</Text>
                    </View>
                    <View style={styles.timelineContent}>
                      <Text style={styles.timelineLabel}>{t("analysis.prediction.threeMonths")}</Text>
                      <Text style={styles.timelineText}>{result.prediction.threeMonthPrediction}</Text>
                    </View>
                  </View>
                  <View style={styles.timelineLine} />
                  <View style={styles.timelineItem}>
                    <View style={[styles.timelineDot, { backgroundColor: Colors.info }]}>
                      <Text style={styles.timelineDotText}>6</Text>
                    </View>
                    <View style={styles.timelineContent}>
                      <Text style={styles.timelineLabel}>{t("analysis.prediction.sixMonths")}</Text>
                      <Text style={styles.timelineText}>{result.prediction.sixMonthPrediction}</Text>
                    </View>
                  </View>
                  <View style={styles.timelineLine} />
                  <View style={styles.timelineItem}>
                    <View style={[styles.timelineDot, { backgroundColor: "#8B5CF6" }]}>
                      <Text style={styles.timelineDotText}>12</Text>
                    </View>
                    <View style={styles.timelineContent}>
                      <Text style={styles.timelineLabel}>{t("analysis.prediction.oneYear")}</Text>
                      <Text style={styles.timelineText}>{result.prediction.oneYearPrediction}</Text>
                    </View>
                  </View>
                </View>

                {result.prediction.milestones && result.prediction.milestones.length > 0 && (
                  <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>{t("analysis.prediction.achievableGoals")}</Text>
                    {result.prediction.milestones.map((m, i) => (
                      <View key={i} style={styles.milestoneItem}>
                        <Ionicons name="flag" size={16} color={Colors.success} />
                        <Text style={styles.milestoneText}>{m}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {result.prediction.riskFactors && result.prediction.riskFactors.length > 0 && (
                  <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>{t("analysis.prediction.riskFactors")}</Text>
                    {result.prediction.riskFactors.map((r, i) => (
                      <View key={i} style={styles.riskItem}>
                        <Ionicons name="warning" size={16} color={Colors.warning} />
                        <Text style={styles.riskText}>{r}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}

            {result.latestResearch && (
              <>
                <View style={styles.researchHeaderCard}>
                  <Ionicons name="flask" size={28} color="#059669" />
                  <Text style={styles.researchHeaderTitle}>{t("analysis.research.headerTitle")}</Text>
                  <Text style={styles.researchHeaderDesc}>{t("analysis.research.headerDesc")}</Text>
                </View>

                {result.latestResearch.techniques && result.latestResearch.techniques.length > 0 && (
                  <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>{t("analysis.research.techniquesTitle")}</Text>
                    {result.latestResearch.techniques.map((tech, i) => (
                      <View key={i} style={styles.techCard}>
                        <View style={styles.techHeader}>
                          <MaterialCommunityIcons name="lightbulb-on" size={18} color="#059669" />
                          <Text style={styles.techTitle}>{tech.title}</Text>
                        </View>
                        <Text style={styles.techDesc}>{tech.description}</Text>
                        <View style={styles.techApplyRow}>
                          <Ionicons name="checkmark-circle" size={14} color={Colors.success} />
                          <Text style={styles.techApply}>{tech.applicability}</Text>
                        </View>
                        <Text style={styles.techSource}>{tech.source}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {result.latestResearch.trendingExercises && result.latestResearch.trendingExercises.length > 0 && (
                  <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>{t("analysis.research.trendingTitle")}</Text>
                    {result.latestResearch.trendingExercises.map((ex, i) => (
                      <View key={i} style={styles.trendItem}>
                        <View style={styles.trendHeader}>
                          <MaterialCommunityIcons name="fire" size={16} color={Colors.accent} />
                          <Text style={styles.trendName}>{ex.name}</Text>
                        </View>
                        <Text style={styles.trendDesc}>{ex.description}</Text>
                        <Text style={styles.trendBenefit}>{ex.benefit}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {result.latestResearch.nutritionTips && result.latestResearch.nutritionTips.length > 0 && (
                  <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>{t("analysis.research.nutritionTitle")}</Text>
                    {result.latestResearch.nutritionTips.map((tip, i) => (
                      <View key={i} style={styles.nutritionItem}>
                        <MaterialCommunityIcons name="food-apple" size={16} color={Colors.success} />
                        <Text style={styles.nutritionText}>{tip}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}

            {result.medicalAnalysis && (
              <View style={styles.medicalResultSection}>
                <View style={styles.medicalResultHeader}>
                  <MaterialCommunityIcons name="medical-bag" size={22} color="#EF4444" />
                  <Text style={styles.medicalResultTitle}>{t("analysis.medicalResult.title")}</Text>
                </View>
                <View style={styles.medicalDisclaimer}>
                  <Ionicons name="warning" size={14} color={Colors.warning} />
                  <Text style={styles.medicalDisclaimerText}>{result.medicalAnalysis.disclaimer}</Text>
                </View>

                <View style={styles.medicalSubSection}>
                  <Text style={styles.medicalSubTitle}>{t("analysis.medicalResult.symptomAssessment")}</Text>
                  <Text style={styles.medicalBodyText}>{result.medicalAnalysis.symptomAssessment}</Text>
                </View>

                <View style={styles.medicalSubSection}>
                  <Text style={styles.medicalSubTitle}>{t("analysis.medicalResult.bodyStructureImpact")}</Text>
                  <Text style={styles.medicalBodyText}>{result.medicalAnalysis.bodyStructureImpact}</Text>
                </View>

                {result.medicalAnalysis.musculoskeletalRisks?.length > 0 && (
                  <View style={styles.medicalSubSection}>
                    <Text style={styles.medicalSubTitle}>{t("analysis.medicalResult.musculoskeletalRisks")}</Text>
                    {result.medicalAnalysis.musculoskeletalRisks.map((risk, i) => (
                      <View key={i} style={styles.medicalRiskCard}>
                        <View style={styles.medicalRiskHeader}>
                          <Text style={styles.medicalRiskArea}>{risk.area}</Text>
                          <View style={[styles.medicalRiskBadge, {
                            backgroundColor: risk.riskLevel === "높음" ? "rgba(239,68,68,0.15)" : risk.riskLevel === "중간" ? "rgba(245,158,11,0.15)" : "rgba(34,197,94,0.15)"
                          }]}>
                            <Text style={[styles.medicalRiskBadgeText, {
                              color: risk.riskLevel === "높음" ? "#EF4444" : risk.riskLevel === "중간" ? "#F59E0B" : "#22C55E"
                            }]}>{tv("analysis.priority", risk.riskLevel)}</Text>
                          </View>
                        </View>
                        <Text style={styles.medicalRiskDesc}>{risk.description}</Text>
                        <View style={styles.medicalTipRow}>
                          <Ionicons name="shield-checkmark" size={12} color={Colors.success} />
                          <Text style={styles.medicalTipText}>{risk.preventionTip}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}

                {result.medicalAnalysis.exerciseWarnings?.length > 0 && (
                  <View style={styles.medicalSubSection}>
                    <Text style={styles.medicalSubTitle}>{t("analysis.medicalResult.exerciseWarnings")}</Text>
                    {result.medicalAnalysis.exerciseWarnings.map((warn, i) => (
                      <View key={i} style={styles.medicalWarnCard}>
                        <View style={styles.medicalWarnHeader}>
                          <Ionicons name="alert-circle" size={16} color="#F59E0B" />
                          <Text style={styles.medicalWarnExercise}>{warn.exercise}</Text>
                        </View>
                        <Text style={styles.medicalWarnReason}>{warn.reason}</Text>
                        <View style={styles.medicalTipRow}>
                          <Ionicons name="swap-horizontal" size={12} color={Colors.info} />
                          <Text style={styles.medicalAlternativeText}>{t("analysis.medicalResult.alternative", { alternative: warn.alternative })}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}

                {result.medicalAnalysis.rehabExercises?.length > 0 && (
                  <View style={styles.medicalSubSection}>
                    <Text style={styles.medicalSubTitle}>{t("analysis.medicalResult.rehabExercises")}</Text>
                    {result.medicalAnalysis.rehabExercises.map((rehab, i) => (
                      <View key={i} style={styles.medicalRehabCard}>
                        <View style={styles.medicalRehabHeader}>
                          <View style={styles.medicalRehabNumber}>
                            <Text style={styles.medicalRehabNumberText}>{i + 1}</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.medicalRehabName}>{rehab.name}</Text>
                            <Text style={styles.medicalRehabTarget}>{rehab.targetArea} · {rehab.frequency}</Text>
                          </View>
                        </View>
                        <Text style={styles.medicalRehabDesc}>{rehab.description}</Text>
                        <View style={styles.medicalTipRow}>
                          <Ionicons name="warning" size={12} color={Colors.warning} />
                          <Text style={styles.medicalPrecautionText}>{rehab.precaution}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}

                {result.medicalAnalysis.lifestyleAdvice?.length > 0 && (
                  <View style={styles.medicalSubSection}>
                    <Text style={styles.medicalSubTitle}>{t("analysis.medicalResult.lifestyleAdvice")}</Text>
                    {result.medicalAnalysis.lifestyleAdvice.map((advice, i) => (
                      <View key={i} style={styles.medicalAdviceItem}>
                        <Ionicons name="leaf" size={14} color={Colors.success} />
                        <Text style={styles.medicalAdviceText}>{advice}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {result.medicalAnalysis.referralSuggestion && (
                  <View style={styles.medicalReferral}>
                    <Ionicons name="medkit" size={16} color="#EF4444" />
                    <Text style={styles.medicalReferralText}>{result.medicalAnalysis.referralSuggestion}</Text>
                  </View>
                )}
              </View>
            )}

            {result.recommendations.length > 0 && (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>{t("analysis.result.recommendations")}</Text>
                {result.recommendations.map((rec, i) => (
                  <View key={i} style={styles.recItem}>
                    <View style={styles.recNumber}>
                      <Text style={styles.recNumberText}>{i + 1}</Text>
                    </View>
                    <Text style={styles.recText}>{rec}</Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.summaryCard}>
              <Ionicons name="document-text" size={20} color={Colors.accent} />
              <Text style={styles.summaryTitle}>{t("analysis.result.summaryTitle")}</Text>
              <Text style={styles.summaryText}>{result.summary}</Text>
            </View>

            <Pressable style={styles.retryBtn} onPress={resetAnalysis}>
              <Ionicons name="refresh" size={20} color={Colors.accent} />
              <Text style={styles.retryBtnText}>{t("analysis.result.newAnalysis")}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 12,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text },
  scrollView: { flex: 1 },

  infoCard: {
    marginHorizontal: 16, marginBottom: 16, padding: 24, borderRadius: 16,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
    alignItems: "center",
  },
  infoTitle: { fontSize: 20, fontFamily: "Pretendard-Medium", color: Colors.text, marginTop: 12 },
  infoDesc: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, textAlign: "center", marginTop: 8, lineHeight: 22 },
  tipList: { marginTop: 16, alignSelf: "stretch" },
  tipItem: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  tipText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary },

  exerciseDataBanner: {
    marginHorizontal: 16, marginBottom: 12, paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: 10, backgroundColor: "#ECFDF5", borderWidth: 1, borderColor: "#A7F3D0",
    flexDirection: "row", alignItems: "center", gap: 8,
  },
  exerciseDataText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: "#065F46" },

  photoSection: {
    marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  photoSectionTitle: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 8 },
  photoSectionDesc: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginBottom: 12 },

  previewCard: {
    marginBottom: 12, borderRadius: 12, overflow: "hidden",
    backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.inputBorder,
  },
  previewImage: { width: "100%", height: 300 },
  previewImageSmall: { width: "100%", height: 200 },
  removeImageBtn: { position: "absolute", top: 8, right: 8 },
  photoDateBadge: {
    position: "absolute", bottom: 8, left: 8,
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "rgba(0,0,0,0.6)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12,
  },
  photoDateText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.white },

  actionRow: { flexDirection: "row", gap: 12 },
  pickBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    height: 44, borderRadius: 12, backgroundColor: Colors.accent,
  },
  pickBtnSecondary: { backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.accent },
  pickBtnShoe: { backgroundColor: Colors.info },
  pickBtnShoeSecondary: { backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.info },
  pickBtnText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.white },

  shoeTipList: { marginTop: 10 },
  shoeTipText: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted },

  heightInput: { marginHorizontal: 16, marginBottom: 16 },
  heightLabel: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary, marginBottom: 6 },
  heightRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  heightField: {
    flex: 1, height: 44, borderRadius: 10, backgroundColor: Colors.inputBg,
    borderWidth: 1, borderColor: Colors.inputBorder, paddingHorizontal: 12,
    fontSize: 16, fontFamily: "Pretendard-Regular", color: Colors.text,
  },
  heightUnit: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary },

  analyzeBtn: {
    marginHorizontal: 16, height: 52, borderRadius: 14, backgroundColor: Colors.primary,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
  },
  analyzeBtnDisabled: { opacity: 0.5 },
  analyzeBtnText: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.white },

  bodyTypeCard: {
    marginHorizontal: 16, marginBottom: 16, padding: 24, borderRadius: 16,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
    alignItems: "center",
  },
  bodyTypeBadge: {
    width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center",
  },
  bodyTypeLetter: { fontSize: 28, fontFamily: "Pretendard-Medium", color: Colors.white },
  bodyTypeName: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.textMuted, marginTop: 12, letterSpacing: 1 },
  bodyTypeLabel: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text, marginTop: 4 },
  bodyTypeDesc: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, textAlign: "center", marginTop: 8, lineHeight: 22 },
  analyzedDate: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 12 },

  ratioCard: {
    marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  ratioRow: { gap: 16 },
  ratioItem: { marginTop: 12 },
  ratioLabel: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary },
  ratioValue: { fontSize: 22, fontFamily: "Pretendard-Medium", color: Colors.text, marginTop: 4 },
  ratioBar: { marginTop: 8 },
  ratioBarBg: { height: 8, borderRadius: 4, backgroundColor: Colors.divider },
  ratioBarMarker: { position: "absolute", top: -2, width: 12, height: 12, borderRadius: 6, backgroundColor: Colors.accent, marginLeft: -6 },
  ratioLabelsRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
  ratioMinMax: { fontSize: 10, fontFamily: "Pretendard-Regular", color: Colors.textMuted },

  sectionCard: {
    marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  sectionTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 12 },

  measureRow: {
    flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  measureLabel: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text, width: 60 },
  measureValueBadge: {
    paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8,
    backgroundColor: Colors.inputBg,
  },
  measureValue: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.accent },
  measureNote: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, flex: 1 },

  scoreRow: { marginBottom: 16 },
  scoreLabel: { marginBottom: 4 },
  scoreLabelText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text },
  scoreBarContainer: { flexDirection: "row", alignItems: "center", gap: 8 },
  scoreBarBg: { flex: 1, height: 8, borderRadius: 4, backgroundColor: Colors.divider },
  scoreBarFill: { height: 8, borderRadius: 4 },
  scoreValue: { fontSize: 13, fontFamily: "Pretendard-Medium", width: 30, textAlign: "right" },
  scoreNote: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 4 },

  gaitHeaderCard: {
    marginHorizontal: 16, marginBottom: 16, padding: 20, borderRadius: 16,
    backgroundColor: Colors.card, borderWidth: 2, borderColor: Colors.info,
    alignItems: "center",
  },
  gaitHeaderTitle: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text, marginTop: 8 },
  gaitHeaderDesc: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 4 },

  wearPatternBadgeRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  wearPatternBadge: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
  },
  wearPatternBadgeText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.white },
  leftRightBadge: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8,
    backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.inputBorder,
  },
  leftRightText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  wearPatternDesc: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 22 },

  gaitTypeBadge: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12,
    backgroundColor: Colors.inputBg, alignSelf: "flex-start", marginBottom: 10,
  },
  gaitTypeText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text },
  gaitTypeDesc: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 22 },

  predictionHeaderCard: {
    marginHorizontal: 16, marginBottom: 16, padding: 20, borderRadius: 16,
    backgroundColor: Colors.card, borderWidth: 2, borderColor: "#8B5CF6",
    alignItems: "center",
  },
  predictionHeaderTitle: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text, marginTop: 8 },
  photoDateInfoRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  photoDateInfoText: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted },

  predictionRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  predictionDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#8B5CF6" },
  predictionPeriod: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text },
  predictionText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 22 },

  exerciseImpactCard: { borderColor: "#A7F3D0", borderWidth: 1.5 },

  timelineItem: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  timelineDot: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.accent,
    alignItems: "center", justifyContent: "center", marginTop: 2,
  },
  timelineDotText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.white },
  timelineContent: { flex: 1 },
  timelineLabel: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 4 },
  timelineText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20 },
  timelineLine: { width: 2, height: 16, backgroundColor: Colors.divider, marginLeft: 15, marginVertical: 2 },

  milestoneItem: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 10 },
  milestoneText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1, lineHeight: 20 },
  riskItem: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 10 },
  riskText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1, lineHeight: 20 },

  researchHeaderCard: {
    marginHorizontal: 16, marginBottom: 16, padding: 20, borderRadius: 16,
    backgroundColor: Colors.card, borderWidth: 2, borderColor: "#059669",
    alignItems: "center",
  },
  researchHeaderTitle: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text, marginTop: 8 },
  researchHeaderDesc: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 4 },

  techCard: {
    marginBottom: 16, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  techHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  techTitle: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text },
  techDesc: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20, marginBottom: 6 },
  techApplyRow: { flexDirection: "row", alignItems: "flex-start", gap: 6, marginBottom: 4 },
  techApply: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.success, flex: 1 },
  techSource: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted, fontStyle: "italic" },

  trendItem: {
    marginBottom: 14, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  trendHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 },
  trendName: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text },
  trendDesc: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20, marginBottom: 4 },
  trendBenefit: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.info },

  nutritionItem: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 10 },
  nutritionText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1, lineHeight: 20 },

  recItem: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 12 },
  recNumber: {
    width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.accent,
    alignItems: "center", justifyContent: "center",
  },
  recNumberText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.white },
  recText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1, lineHeight: 20 },

  summaryCard: {
    marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  summaryTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text, marginTop: 8 },
  summaryText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 8, lineHeight: 22 },

  retryBtn: {
    marginHorizontal: 16, marginBottom: 16, height: 48, borderRadius: 12,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.accent,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
  },
  retryBtnText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.accent },

  pickBtnVideo: { backgroundColor: "#8B5CF6" },
  pickBtnVideoSecondary: { backgroundColor: Colors.card, borderWidth: 1, borderColor: "#8B5CF6" },
  videoBadge: {
    position: "absolute", bottom: 8, left: 8,
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "rgba(139,92,246,0.8)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12,
  },
  videoBadgeText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.white },
  postureAnalyzeBtn: {
    marginTop: 12, height: 48, borderRadius: 12, backgroundColor: "#8B5CF6",
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
  },
  postureAnalyzeBtnText: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.white },
  postureResultContainer: { marginTop: 16 },
  postureGradeCard: {
    padding: 20, borderRadius: 16, backgroundColor: Colors.card,
    borderWidth: 1, borderColor: Colors.cardBorder, alignItems: "center", marginBottom: 12,
  },
  postureGradeBadge: {
    width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center",
  },
  postureGradeText: { fontSize: 22, fontFamily: "Pretendard-Medium", color: Colors.white },
  postureExerciseName: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text, marginTop: 12 },
  postureAccuracyScore: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: "#8B5CF6", marginTop: 4 },
  postureAccuracySummary: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, textAlign: "center", marginTop: 8, lineHeight: 20 },
  postureSection: {
    padding: 16, borderRadius: 16, backgroundColor: Colors.card,
    borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: 12,
  },
  postureSectionTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 12 },
  injuryRiskRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 },
  injuryRiskBadge: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 10 },
  injuryRiskBadgeText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.white },
  injuryRiskScore: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text },
  injuryRiskDetails: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20, marginBottom: 8 },
  vulnerableAreasRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  vulnerableAreaTag: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8,
    backgroundColor: "rgba(245,158,11,0.1)",
  },
  vulnerableAreaText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.warning },
  correctionItem: {
    marginBottom: 14, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  correctionHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  correctionPriority: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  correctionPriorityText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.white },
  correctionArea: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text },
  correctionIssue: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.danger, marginBottom: 4 },
  correctionFix: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20 },
  goodPointItem: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 8 },
  goodPointText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1, lineHeight: 20 },
  postureSummaryText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 22 },
  postureRetryBtn: {
    height: 44, borderRadius: 12, backgroundColor: Colors.card,
    borderWidth: 1, borderColor: "#8B5CF6",
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
  },
  postureRetryBtnText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: "#8B5CF6" },
  postureFeedbackSection: {
    marginTop: 16, gap: 10, paddingTop: 16,
    borderTopWidth: 1, borderTopColor: Colors.separator,
  },
  postureFeedbackTitle: {
    fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 4,
  },
  postureFeedbackTrainerBtn: {
    height: 48, borderRadius: 14, backgroundColor: Colors.primary,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
  },
  postureFeedbackBtnText: {
    fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.white,
  },
  postureFeedbackAIBtn: {
    height: 48, borderRadius: 14, backgroundColor: "rgba(212,175,55,0.12)",
    borderWidth: 1.5, borderColor: "#D4AF37",
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
  },
  postureFeedbackAIBtnText: {
    fontSize: 15, fontFamily: "Pretendard-SemiBold", color: "#D4AF37",
  },

  medicalInput: {
    marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 14,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  medicalLabelRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  medicalLabel: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  medicalHint: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginBottom: 10, lineHeight: 18 },
  medicalField: {
    backgroundColor: Colors.background, borderRadius: 10, padding: 12,
    fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text,
    borderWidth: 1, borderColor: Colors.cardBorder, minHeight: 72, textAlignVertical: "top",
  },
  medicalWarning: {
    flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10,
    padding: 10, borderRadius: 8, backgroundColor: "rgba(245,158,11,0.08)",
  },
  medicalWarningText: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.warning, flex: 1 },

  medicalResultSection: {
    marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: "rgba(239,68,68,0.2)",
  },
  medicalResultHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  medicalResultTitle: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text },
  medicalDisclaimer: {
    flexDirection: "row", alignItems: "flex-start", gap: 8, padding: 12, borderRadius: 10,
    backgroundColor: "rgba(245,158,11,0.08)", marginBottom: 16,
  },
  medicalDisclaimerText: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.warning, flex: 1, lineHeight: 18 },
  medicalSubSection: { marginBottom: 16 },
  medicalSubTitle: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 8 },
  medicalBodyText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 21 },
  medicalRiskCard: {
    padding: 12, borderRadius: 10, backgroundColor: Colors.background,
    borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: 8,
  },
  medicalRiskHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  medicalRiskArea: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  medicalRiskBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  medicalRiskBadgeText: { fontSize: 11, fontFamily: "Pretendard-Medium" },
  medicalRiskDesc: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20, marginBottom: 6 },
  medicalTipRow: { flexDirection: "row", alignItems: "flex-start", gap: 6, marginTop: 4 },
  medicalTipText: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.success, flex: 1, lineHeight: 18 },
  medicalWarnCard: {
    padding: 12, borderRadius: 10, backgroundColor: "rgba(245,158,11,0.05)",
    borderWidth: 1, borderColor: "rgba(245,158,11,0.15)", marginBottom: 8,
  },
  medicalWarnHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  medicalWarnExercise: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  medicalWarnReason: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20, marginBottom: 4 },
  medicalAlternativeText: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.info, flex: 1, lineHeight: 18 },
  medicalRehabCard: {
    padding: 12, borderRadius: 10, backgroundColor: Colors.background,
    borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: 8,
  },
  medicalRehabHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  medicalRehabNumber: {
    width: 26, height: 26, borderRadius: 13, backgroundColor: "#EF4444",
    alignItems: "center", justifyContent: "center",
  },
  medicalRehabNumberText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.white },
  medicalRehabName: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  medicalRehabTarget: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 2 },
  medicalRehabDesc: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20, marginBottom: 4 },
  medicalPrecautionText: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.warning, flex: 1, lineHeight: 18 },
  medicalAdviceItem: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 8 },
  medicalAdviceText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, flex: 1, lineHeight: 20 },
  medicalReferral: {
    flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 14, borderRadius: 12,
    backgroundColor: "rgba(239,68,68,0.06)", borderWidth: 1, borderColor: "rgba(239,68,68,0.15)",
  },
  medicalReferralText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1, lineHeight: 20 },

  shoeSizeMainRow: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 14 },
  shoeSizeBigBadge: {
    width: 80, height: 80, borderRadius: 20,
    backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center",
  },
  shoeSizeBigNum: { fontSize: 24, fontFamily: "Pretendard-Medium", color: Colors.white },
  shoeSizeBigUnit: { fontSize: 11, fontFamily: "Pretendard-Medium", color: "rgba(255,255,255,0.7)", marginTop: -2 },
  shoeSizeInfoCol: { flex: 1, gap: 6 },
  shoeSizeTagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  shoeSizeTag: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6,
  },
  shoeSizeTagText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.white },
  shoeSizeRange: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  shoeSizeSystem: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  shoeSizeDetailGrid: { flexDirection: "row", gap: 10, marginBottom: 10 },
  shoeSizeDetailItem: {
    flex: 1, flexDirection: "row", alignItems: "center", gap: 6,
    padding: 10, borderRadius: 10, backgroundColor: Colors.inputBg,
  },
  shoeSizeDetailLabel: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textMuted },
  shoeSizeDetailValue: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.text, marginLeft: "auto" as const },
  shoeSizeWidthDesc: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20, marginBottom: 8 },
  shoeSizeGenderReasonRow: { flexDirection: "row", alignItems: "flex-start", gap: 6, marginTop: 4 },
  shoeSizeGenderReason: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, flex: 1, lineHeight: 18 },

  shoeHeaderCard: {
    marginHorizontal: 16, marginBottom: 16, padding: 20, borderRadius: 16,
    backgroundColor: Colors.card, borderWidth: 2, borderColor: Colors.accent,
    alignItems: "center",
  },
  shoeHeaderTitle: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text, marginTop: 8 },
  shoeHeaderDesc: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 4 },
  shoeMatchingLogic: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 22 },

  shoeTabRow: {
    flexDirection: "row", marginHorizontal: 16, marginBottom: 12, gap: 8,
  },
  shoeTabBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: 10, borderRadius: 12,
    backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.inputBorder,
  },
  shoeTabBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  shoeTabText: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary },
  shoeTabTextActive: { color: Colors.white },

  correctionInfoCard: {
    marginHorizontal: 16, marginBottom: 12, padding: 12, borderRadius: 12,
    backgroundColor: "rgba(59,130,246,0.08)", borderWidth: 1, borderColor: "rgba(59,130,246,0.2)",
    flexDirection: "column", gap: 4,
  },
  correctionInfoText: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.info },
  correctionGaitText: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginLeft: 22 },

  shoeCategoryRow: {
    flexDirection: "row", marginHorizontal: 16, marginBottom: 12, gap: 8,
  },
  shoeCategoryBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: 8, borderRadius: 10,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  shoeCategoryBtnActive: { borderColor: Colors.accent, backgroundColor: "rgba(255,107,53,0.06)" },
  shoeCategoryText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.textMuted },
  shoeCategoryTextActive: { color: Colors.accent, fontFamily: "Pretendard-SemiBold" },

  shoeCard: {
    marginHorizontal: 16, marginBottom: 12, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  shoeCardHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  shoeBrandBadge: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8,
    backgroundColor: Colors.primary,
  },
  shoeBrandText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.white },
  shoeModelText: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text, flex: 1 },
  shoeTypeBadge: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    marginBottom: 8,
  },
  shoeTypeText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.info },
  shoePriceText: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.accent },
  shoeReasonText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20, marginBottom: 10 },
  shoeSpecRow: { flexDirection: "row", gap: 12, marginBottom: 10 },
  shoeSpecItem: {
    flex: 1, alignItems: "center", padding: 8, borderRadius: 10,
    backgroundColor: Colors.inputBg,
  },
  shoeSpecLabel: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.textMuted, marginBottom: 4 },
  shoeSpecValue: { fontSize: 13, fontFamily: "Pretendard-Medium" },
  shoeFeatureWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  shoeFeatureBadge: {
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6,
    backgroundColor: "rgba(255,107,53,0.08)", borderWidth: 1, borderColor: "rgba(255,107,53,0.15)",
  },
  shoeFeatureText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.accent },

  multiViewToggle: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingVertical: 4,
  },
  multiViewToggleLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  multiViewToggleText: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  multiViewBadge: {
    width: 20, height: 20, borderRadius: 10, backgroundColor: "#8B5CF6",
    alignItems: "center", justifyContent: "center",
  },
  multiViewBadgeText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.white },
  multiViewContainer: { marginTop: 12, gap: 12 },
  multiViewItem: {
    padding: 12, borderRadius: 12, backgroundColor: Colors.inputBg,
  },
  multiViewItemHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 },
  multiViewItemLabel: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.text, flex: 1 },
  multiViewDesc: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginBottom: 8 },
  multiViewBtnRow: { flexDirection: "row", gap: 8 },
  multiViewBtn: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8,
    backgroundColor: "#8B5CF6", alignItems: "center", justifyContent: "center",
  },
  multiViewBtnOutline: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8,
    borderWidth: 1, borderColor: "#8B5CF6", alignItems: "center", justifyContent: "center",
  },
  multiViewPreview: { flexDirection: "row", alignItems: "center", gap: 10 },
  multiViewThumb: { width: 60, height: 80, borderRadius: 8 },
  multiViewRemove: { position: "absolute", top: -8, right: -8 },

  multiViewResultHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  compositeScoreCard: {
    flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 12,
  },
  compositeGradeBadge: {
    width: 56, height: 56, borderRadius: 28,
    alignItems: "center", justifyContent: "center",
  },
  compositeGradeText: { fontSize: 24, fontFamily: "Pretendard-Medium", color: Colors.white },
  compositeScoreInfo: { flex: 1 },
  compositeScoreValue: { fontSize: 28, fontFamily: "Pretendard-Medium", color: Colors.text },
  compositeScoreLabel: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  compositeBar: {
    height: 8, borderRadius: 4, backgroundColor: Colors.inputBg, marginBottom: 16, overflow: "hidden" as const,
  },
  compositeBarFill: { height: 8, borderRadius: 4 },
  viewSection: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.cardBorder },
  viewSectionTitle: { fontSize: 14, fontFamily: "Pretendard-Medium", color: "#8B5CF6", marginBottom: 10 },
  viewDetailRow: {
    flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap" as const,
  },
  severityBadge: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6,
  },
  severityText: { fontSize: 11, fontFamily: "Pretendard-SemiBold", color: Colors.white },
  viewDetailLabel: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.text, minWidth: 80 },
  viewDetailNote: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, flex: 1, flexShrink: 1 },
  mobilityRow: { flexDirection: "row", gap: 16, marginTop: 8 },
  mobilityItem: { flex: 1, alignItems: "center", padding: 10, borderRadius: 10, backgroundColor: Colors.inputBg },
  mobilityLabel: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textMuted, marginBottom: 4 },
  mobilityScore: { fontSize: 18, fontFamily: "Pretendard-Medium" },

  comparisonRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  comparisonSlot: { flex: 1 },
  comparisonSlotHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  comparisonBadge: {
    width: 24, height: 24, borderRadius: 12,
    alignItems: "center", justifyContent: "center",
  },
  comparisonBadgeText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.white },
  comparisonSlotLabel: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary },
  comparisonPreview: { position: "relative" as const },
  comparisonThumb: { width: "100%" as const, height: 140, borderRadius: 12 },
  comparisonPlaceholder: {
    height: 140, borderRadius: 12, borderWidth: 2, borderStyle: "dashed" as const,
    borderColor: Colors.cardBorder, alignItems: "center", justifyContent: "center", gap: 6,
  },
  comparisonPlaceholderText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textMuted, textAlign: "center" as const },
  comparisonArrow: { paddingTop: 24 },
  comparisonAnalyzeBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    marginTop: 14, paddingVertical: 14, borderRadius: 14,
    backgroundColor: "#10B981",
  },
  comparisonAnalyzeBtnText: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.white },
  comparisonResultCard: {
    padding: 16, borderRadius: 16, backgroundColor: Colors.card,
    marginBottom: 12,
    ...Platform.select({
      web: { boxShadow: "0px 1px 8px rgba(0,0,0,0.08)" },
      default: { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 8 },
    }),
  },
  comparisonScoreRow: { flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 12 },
  comparisonSummaryText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 22 },
  comparisonBeforeAfterImages: { flexDirection: "row", gap: 10, marginBottom: 12 },
  comparisonImageCol: { flex: 1 },
  comparisonResultImage: { width: "100%" as const, height: 160, borderRadius: 12 },
  comparisonSection: {
    padding: 16, borderRadius: 16, backgroundColor: Colors.card, marginBottom: 12,
    ...Platform.select({
      web: { boxShadow: "0px 1px 8px rgba(0,0,0,0.08)" },
      default: { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 8 },
    }),
  },
  comparisonSectionTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 12 },
  comparisonChangeItem: { marginBottom: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  comparisonChangeHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  comparisonChangeLabel: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text, flex: 1 },
  comparisonChangeBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  comparisonChangeBadgeText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.white },
  comparisonChangeDesc: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20, marginBottom: 4 },
  comparisonDetailRow: { flexDirection: "row", alignItems: "flex-start", gap: 6, marginBottom: 4, paddingLeft: 4 },
  comparisonDetailText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, flex: 1, lineHeight: 20 },
  comparisonCompositionRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  comparisonCompositionItem: {
    flex: 1, alignItems: "center", padding: 12, borderRadius: 12,
    backgroundColor: Colors.inputBg, gap: 4,
  },
  comparisonCompositionLabel: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textMuted },
  comparisonCompositionValue: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.text, textAlign: "center" as const, lineHeight: 18 },
  comparisonNextGoal: {
    flexDirection: "row", alignItems: "flex-start", gap: 8, padding: 12, borderRadius: 12,
    backgroundColor: "rgba(212,175,55,0.08)", borderWidth: 1, borderColor: "rgba(212,175,55,0.2)",
  },
  comparisonNextGoalText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1, lineHeight: 20 },
  comparisonMotivation: {
    flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 16, borderRadius: 16,
    backgroundColor: "rgba(212,175,55,0.06)", borderWidth: 1, borderColor: "rgba(212,175,55,0.15)",
    marginBottom: 12,
  },
  comparisonMotivationText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text, flex: 1, lineHeight: 22 },
});
