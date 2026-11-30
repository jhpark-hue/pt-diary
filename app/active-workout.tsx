import { Ionicons } from "@/lib/icons";
import React, { useState, useEffect, useRef, useCallback } from "react";
import ParallaxBackground from "@/components/ParallaxBackground";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Alert,
  Platform,
  ActivityIndicator,
  AppState,
  Image,
  type AppStateStatus,
} from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { navGoBack, navReplace, navCanGoBack } from "@/src/navigation/navigationRef";
import { GLOBAL_TAB_BAR_CONTENT_H } from "@/components/GlobalTabBar";
import { Camera, useCameraPermission, useCameraDevice } from "@/lib/camera-compat";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from "react-native-reanimated";
import * as Speech from "@/lib/tts";
import Colors, { iosShadow, iosShadowLight } from "@/constants/colors";
import { RECOMMENDED_ROUTINES, type WorkoutRoutine } from "@/lib/routines";
import { getActiveRoutine } from "@/lib/active-routine-store";
import { apiRequest, getApiUrl } from "@/lib/query-client";
import { EXERCISE_VOICE_GUIDES, getVoiceGuideText } from "@/lib/exercise-guides";
import { generateId, getTodayString, getDayOfWeek } from "@/lib/helpers";
import { savePersonalExercise } from "@/lib/storage";
import type { PersonalExercise, ExerciseEntry, CardioData } from "@/lib/types";
import * as VideoThumbnails from "@/lib/video-thumbnails";
import { readFileAsBase64 } from "@/lib/fs";
import { t } from "@/lib/i18n";

const ICONS = {
  pause: require("../assets/icons/pause.png") as number,
  play:  require("../assets/icons/play.png") as number,
  stop:  require("../assets/icons/stop.png") as number,
};

const isWeb = Platform.OS === ("web" as string);

const goBack = () => {
  if (navCanGoBack()) navGoBack();
  else navReplace("MemberTabs");
};

export default function ActiveWorkoutScreen() {
  const insets = useSafeAreaInsets();
  const { routineId, isAI } = ((useRoute<any>().params ?? {}) as any);

  const [routine, setRoutine] = useState<WorkoutRoutine | null>(
    isAI === "true" ? null : (RECOMMENDED_ROUTINES.find((r) => r.id === routineId) || null)
  );
  const [loading, setLoading] = useState(isAI === "true");

  useEffect(() => {
    if (isAI === "true") {
      getActiveRoutine().then((data) => {
        if (data) {
          setRoutine(data);
          setCompletedSteps(data.steps.map(() => false));
        }
        setLoading(false);
      });
    }
  }, [isAI]);

  const [countdown, setCountdown] = useState(3);
  const [countdownDone, setCountdownDone] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const pausedAtRef = useRef<number>(0);
  const [completedSteps, setCompletedSteps] = useState<boolean[]>(
    routine ? routine.steps.map(() => false) : []
  );
  const [speakingStep, setSpeakingStep] = useState<number>(-1);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingCountdown, setRecordingCountdown] = useState(30);
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [currentVideoStep, setCurrentVideoStep] = useState(-1);
  const { hasPermission, requestPermission } = useCameraPermission();
  const backDevice = useCameraDevice("back");
  const [analyzingPosture, setAnalyzingPosture] = useState(false);
  const [postureResult, setPostureResult] = useState<any>(null);
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // typed as any: Camera from camera-compat is a platform-specific type
  const cameraRef = useRef<any>(null);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const workoutStartTimeRef = useRef<number>(0);

  const pulseOpacity = useSharedValue(1);

  useEffect(() => {
    pulseOpacity.value = withRepeat(
      withTiming(0.3, { duration: 800, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, []);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.value,
  }));

  const countdownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (countdownDone) return;
    if (countdown <= 0) {
      setCountdownDone(true);
      return;
    }
    countdownTimerRef.current = setTimeout(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);
    return () => {
      if (countdownTimerRef.current) clearTimeout(countdownTimerRef.current);
    };
  }, [countdown, countdownDone]);

  useEffect(() => {
    if (!countdownDone) return;
    workoutStartTimeRef.current = Date.now();
    timerRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - workoutStartTimeRef.current) / 1000));
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [countdownDone]);

  useEffect(() => {
    if (!countdownDone) return;
    const handleAppState = (nextState: AppStateStatus) => {
      if (nextState === "active" && workoutStartTimeRef.current > 0) {
        setElapsed(Math.floor((Date.now() - workoutStartTimeRef.current) / 1000));
      }
    };
    const sub = AppState.addEventListener("change", handleAppState);
    return () => sub.remove();
  }, [countdownDone]);

  const formatTimer = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const formatElapsedKorean = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (hours > 0 && mins > 0) return t("workout.duration.hoursMinutes", { hours, minutes: mins });
    if (hours > 0) return t("workout.duration.hours", { hours });
    if (mins > 0) return t("workout.duration.minutes", { minutes: mins });
    return t("workout.duration.lessThanMinute");
  };

  const toggleStep = (index: number) => {
    setCompletedSteps((prev) => {
      const next = [...prev];
      next[index] = !next[index];
      return next;
    });
  };

  const handleVoiceGuide = useCallback(async (stepIndex: number, exerciseName: string) => {
    if (speakingStep === stepIndex) {
      Speech.stop();
      setSpeakingStep(-1);
      return;
    }
    const guideText = getVoiceGuideText(exerciseName);
    if (!guideText) {
      Alert.alert(t("workout.voiceGuide.unavailableTitle"), t("workout.voiceGuide.unavailableMessage"));
      return;
    }
    Speech.stop();
    setSpeakingStep(stepIndex);
    Speech.speak(guideText, {
      language: "ko-KR",
      pitch: 0.95,
      rate: 0.88,
      onDone: () => setSpeakingStep(-1),
      onStopped: () => setSpeakingStep(-1),
      onError: () => setSpeakingStep(-1),
    });
  }, [speakingStep]);

  useEffect(() => {
    return () => {
      Speech.stop();
    };
  }, []);

  const handleRecordVideo = (stepIndex: number) => {
    if (isWeb) {
      Alert.alert(t("workout.video.mobileOnlyTitle"), t("workout.video.mobileOnlyMessage"));
      return;
    }
    setCurrentVideoStep(stepIndex);
    setVideoUri(null);
    setCameraOpen(true);
  };

  const startRecording = () => {
    if (!cameraRef.current) return;
    setRecording(true);
    setRecordingCountdown(30);

    recordingTimerRef.current = setInterval(() => {
      setRecordingCountdown((prev) => {
        if (prev <= 1) {
          stopRecording();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    // react-native-vision-camera uses a callback-based API instead of a promise
    cameraRef.current.startRecording({
      onRecordingFinished: (video: any) => {
        setVideoUri(video.path);
      },
      onRecordingError: (error: any) => {
        console.error("Recording error:", error);
        setRecording(false);
      },
    });
  };

  const stopRecording = async () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (cameraRef.current) {
      try {
        await cameraRef.current.stopRecording();
      } catch {}
    }
    setRecording(false);
  };

  const extractFrameBase64 = async (uri: string): Promise<string | null> => {
    try {
      const frameTimes = [500, 1500, 2500];
      const thumbnails = await Promise.all(
        frameTimes.map((t) =>
          VideoThumbnails.getThumbnailAsync(uri, { time: t, quality: 0.7 })
            .catch(() => null)
        )
      );
      const validThumbnails = thumbnails.filter((t): t is NonNullable<typeof t> => t !== null);
      if (validThumbnails.length === 0) return null;

      if (isWeb) {
        const toBase64Web = async (thumbUri: string): Promise<string> => {
          const resp = await fetch(thumbUri);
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
        const base64Frames = await Promise.all(validThumbnails.map((t) => toBase64Web(t.uri)));
        return base64Frames.join("|||FRAME_SEP|||");
      } else {
        const base64Frames = await Promise.all(
          validThumbnails.map((t) => readFileAsBase64(t.uri))
        );
        return base64Frames.join("|||FRAME_SEP|||");
      }
    } catch (err) {
      console.error("Frame extraction error:", err);
      return null;
    }
  };

  const handleTrainerReview = async () => {
    if (!routine || !videoUri) return;
    const stepName = currentVideoStep >= 0 && routine.steps[currentVideoStep]
      ? routine.steps[currentVideoStep].name
      : routine.label;

    setSubmittingFeedback(true);
    try {
      const frameBase64 = await extractFrameBase64(videoUri);
      const singleFrame = frameBase64 && frameBase64.includes("|||FRAME_SEP|||")
        ? frameBase64.split("|||FRAME_SEP|||")[Math.floor(frameBase64.split("|||FRAME_SEP|||").length / 2)]
        : frameBase64;
      await apiRequest("POST", "/api/video-feedback", {
        exerciseName: stepName,
        memberMessage: t("workout.message.trainerReviewRequest", { routine: routine.label, step: stepName }),
        frameBase64: singleFrame,
        feedbackType: "trainer",
      });
      Alert.alert(
        t("workout.trainer.requestDoneTitle"),
        t("workout.trainer.requestDoneMessage"),
        [{ text: t("workout.trainer.confirm"), onPress: () => { setCameraOpen(false); setVideoUri(null); setCurrentVideoStep(-1); } }]
      );
    } catch (err: any) {
      const msg = err?.message || t("workout.trainer.requestFailed");
      Alert.alert(t("workout.trainer.errorTitle"), msg.includes("연결된 트레이너") ? t("workout.trainer.noTrainer") : msg);
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const handleAIPostureCheck = async () => {
    if (!routine || !videoUri) return;
    const stepName = currentVideoStep >= 0 && routine.steps[currentVideoStep]
      ? routine.steps[currentVideoStep].name
      : routine.label;

    setAnalyzingPosture(true);
    setPostureResult(null);
    try {
      const frameBase64 = await extractFrameBase64(videoUri);
      if (!frameBase64) {
        Alert.alert(t("workout.posture.errorTitle"), isWeb
          ? t("workout.posture.frameWebUnsupported")
          : t("workout.posture.frameFailed"));
        setAnalyzingPosture(false);
        return;
      }
      const res = await apiRequest("POST", "/api/ai/posture-analysis", { frameBase64 });
      const data = await res.json();
      if (data.success && data.analysis) {
        setPostureResult(data.analysis);
        const singleFrame = frameBase64.includes("|||FRAME_SEP|||")
          ? frameBase64.split("|||FRAME_SEP|||")[Math.floor(frameBase64.split("|||FRAME_SEP|||").length / 2)]
          : frameBase64;
        try {
          await apiRequest("POST", "/api/video-feedback", {
            exerciseName: stepName,
            memberMessage: t("workout.message.aiPostureAnalysis", { step: stepName }),
            frameBase64: singleFrame,
            feedbackType: "ai",
            aiAnalysis: JSON.stringify(data.analysis),
          });
        } catch (_e) {}
      } else {
        Alert.alert(t("workout.posture.errorTitle"), t("workout.posture.noResult"));
      }
    } catch {
      Alert.alert(t("workout.posture.errorTitle"), t("workout.posture.analysisFailed"));
    } finally {
      setAnalyzingPosture(false);
    }
  };

  const handleReRecord = () => {
    setVideoUri(null);
    setPostureResult(null);
  };

  const handleKeepVideo = () => {
    setCameraOpen(false);
    setVideoUri(null);
    setPostureResult(null);
    setCurrentVideoStep(-1);
  };

  const handlePauseResume = () => {
    if (isPaused) {
      workoutStartTimeRef.current += (Date.now() - pausedAtRef.current);
      timerRef.current = setInterval(() => {
        setElapsed(Math.floor((Date.now() - workoutStartTimeRef.current) / 1000));
      }, 1000);
      setIsPaused(false);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      pausedAtRef.current = Date.now();
      setIsPaused(true);
    }
  };

  const handleEndWorkout = () => {
    if (isWeb) {
      if ((window as any).confirm(t("workout.end.confirmMessage"))) saveAndExit();
      return;
    }
    Alert.alert(t("workout.end.title"), t("workout.end.confirmMessage"), [
      { text: t("workout.end.close"), style: "cancel" },
      { text: t("workout.end.end"), style: "destructive", onPress: saveAndExit },
    ]);
  };

  const parseRepsFromDetail = (detail: string): { reps: number; sets: number } => {
    const repsMatch = detail.match(/(\d+)회/);
    const setsMatch = detail.match(/(\d+)세트/);
    const reps = repsMatch ? parseInt(repsMatch[1], 10) : 0;
    const sets = setsMatch ? parseInt(setsMatch[1], 10) : 1;
    return { reps, sets };
  };

  const parseSecondsFromDetail = (detail: string): number => {
    const secMatch = detail.match(/(\d+)초/);
    return secMatch ? parseInt(secMatch[1], 10) : 0;
  };

  const saveAndExit = async () => {
    if (!routine) return;

    const today = getTodayString();
    const exerciseTime = formatElapsedKorean(elapsed);
    const isHome = routine.location === "home";
    const locationDisplay = isHome ? t("workout.location.home") : t("workout.location.gym");
    const completedCount = completedSteps.filter(Boolean).length;

    const exercises: ExerciseEntry[] = routine.steps
      .filter((step, idx) => step.type === "strength" && completedSteps[idx])
      .map((step) => {
        const { reps, sets: setCount } = parseRepsFromDetail(step.detail);
        const seconds = parseSecondsFromDetail(step.detail);
        const actualSets = step.sets || setCount;
        const setsData = Array.from({ length: actualSets }, () => ({
          weight: isHome ? 0 : 0,
          reps: reps > 0 ? reps : (seconds > 0 ? seconds : 0),
        }));
        const totalVolume = setsData.reduce((sum, s) => sum + s.weight * s.reps, 0);
        return {
          name: step.name,
          sets: setsData,
          restTime: step.restAfter || "",
          rir: "",
          volume: totalVolume,
          lbWeight: 0,
          estimated1RM: 0,
          maxWeight: 0,
        };
      });

    let treadmill = 0;
    let cycle = 0;
    let cardioMinutes = 0;
    routine.steps.forEach((step, idx) => {
      if (step.type === "cardio" && completedSteps[idx]) {
        const minuteMatch = step.detail.match(/(\d+)분/);
        const minutes = minuteMatch ? parseInt(minuteMatch[1], 10) : 0;
        cardioMinutes += minutes;
        if (step.name.includes("러닝머신")) treadmill += minutes;
        if (step.name.includes("사이클")) cycle += minutes;
      }
    });

    const estimatedSteps = isHome ? cardioMinutes * 120 : 0;

    const cardio: CardioData = {
      steps: estimatedSteps,
      treadmill,
      cycle,
      stairClimber: 0,
    };

    const record: PersonalExercise = {
      id: generateId(),
      date: today,
      dayOfWeek: getDayOfWeek(today),
      cardio,
      exerciseTime,
      sleep: "",
      condition: "",
      activityLevel: isHome ? "홈트레이닝" : "헬스장",
      bodyComp: {
        morningWeight: 0,
        eveningWeight: 0,
        skeletalMuscle: 0,
        bodyFat: 0,
        bodyFatPercent: 0,
      },
      meals: ["", "", "", ""],
      exercises,
      dailyReport: t("workout.report.routineSummary", {
        location: locationDisplay,
        label: routine.label,
        duration: routine.duration,
        completed: completedCount,
        total: routine.steps.length,
      }),
      createdAt: Date.now(),
    };

    await savePersonalExercise(record);

    try {
      const rType = (routine as any).trainerId ? "trainer" : (isAI === "true" ? "ai" : "standard");
      await apiRequest("POST", "/api/routine-usage", {
        routineId: routine.id,
        routineType: rType,
        routineName: routine.label || routine.id,
        duration: exerciseTime,
      });
    } catch (_e) {}

    goBack();

    setTimeout(() => {
      Alert.alert(
        t("workout.saved.title"),
        t("workout.saved.message", {
          location: locationDisplay,
          label: routine.label,
          time: exerciseTime,
          completed: completedCount,
          total: routine.steps.length,
          count: exercises.length,
        })
      );
    }, 300);
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered, { paddingTop: isWeb ? 115 : insets.top + 48 }]}>
        <ActivityIndicator size="large" color={Colors.accent} />
        <Text style={[styles.errorText, { marginTop: 16 }]}>{t("workout.loading")}</Text>
      </View>
    );
  }

  if (!routine) {
    return (
      <View style={[styles.container, { paddingTop: isWeb ? 115 : insets.top + 48 }]}>
        <Text style={styles.errorText}>{t("workout.notFound")}</Text>
        <Pressable onPress={() => goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </Pressable>
      </View>
    );
  }

  if (cameraOpen && !isWeb) {
    if (!hasPermission) {
      return (
        <View style={[styles.container, styles.centered, { paddingTop: isWeb ? 115 : insets.top + 48 }]}>
          <Ionicons name="videocam-outline" size={48} color={Colors.textMuted} />
          <Text style={styles.permissionText}>{t("workout.camera.permissionRequired")}</Text>
          <Pressable style={styles.permissionBtn} onPress={() => requestPermission()}>
            <Text style={styles.permissionBtnText}>{t("workout.camera.allowPermission")}</Text>
          </Pressable>
          <Pressable style={styles.cancelBtn} onPress={() => setCameraOpen(false)}>
            <Text style={styles.cancelBtnText}>{t("workout.camera.cancel")}</Text>
          </Pressable>
        </View>
      );
    }

    if (videoUri) {
      const stepName = currentVideoStep >= 0 && routine?.steps[currentVideoStep]
        ? routine.steps[currentVideoStep].name
        : routine?.label || t("workout.video.fallbackName");
      return (
        <ScrollView style={[styles.container, { paddingTop: isWeb ? 115 : insets.top + 48 }]}
          contentContainerStyle={{ paddingBottom: isWeb ? 34 : insets.bottom + 16 }}>
          <View style={[styles.previewHeader, { paddingTop: 16 }]}>
            <Text style={styles.previewTitle}>{t("workout.video.completedTitle", { name: stepName })}</Text>
          </View>
          <View style={styles.previewContent}>
            <View style={styles.previewPlaceholder}>
              <Ionicons name="checkmark-circle" size={64} color={Colors.success} />
              <Text style={styles.previewPlaceholderText}>{t("workout.video.recorded")}</Text>
            </View>
          </View>

          <View style={styles.feedbackSection}>
            <Text style={styles.feedbackSectionTitle}>{t("workout.feedback.sectionTitle")}</Text>

            <Pressable
              style={[styles.aiFeedbackBtn, analyzingPosture && styles.btnDisabled]}
              onPress={handleAIPostureCheck}
              disabled={analyzingPosture || !!postureResult}
            >
              {analyzingPosture ? (
                <ActivityIndicator size="small" color="#D4AF37" />
              ) : (
                <Ionicons name="sparkles" size={18} color="#D4AF37" />
              )}
              <Text style={styles.aiFeedbackBtnText}>
                {analyzingPosture ? t("workout.feedback.aiAnalyzing") : postureResult ? t("workout.feedback.aiDone") : t("workout.feedback.aiBtn")}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.trainerBtn, submittingFeedback && styles.btnDisabled]}
              onPress={handleTrainerReview}
              disabled={submittingFeedback}
            >
              {submittingFeedback ? (
                <ActivityIndicator size="small" color={Colors.white} />
              ) : (
                <Ionicons name="person-outline" size={18} color={Colors.white} />
              )}
              <Text style={styles.trainerBtnText}>
                {submittingFeedback ? t("workout.trainer.submitting") : t("workout.trainer.btn")}
              </Text>
            </Pressable>
          </View>

          {postureResult && (
            <View style={styles.postureResultCard}>
              <View style={styles.postureResultHeader}>
                <Ionicons name="sparkles" size={18} color="#D4AF37" />
                <Text style={styles.postureResultTitle}>{t("workout.posture.resultTitle")}</Text>
              </View>
              {postureResult.exerciseIdentified && (
                <Text style={styles.postureExercise}>
                  {t("workout.posture.exerciseDetected", { name: postureResult.exerciseIdentified })}
                </Text>
              )}
              {postureResult.overallScore !== undefined && (
                <View style={styles.postureScoreRow}>
                  <Text style={styles.postureScoreLabel}>{t("workout.posture.accuracy")}</Text>
                  <Text style={[styles.postureScoreValue, {
                    color: postureResult.overallScore >= 7 ? Colors.success :
                           postureResult.overallScore >= 5 ? Colors.warning : Colors.danger
                  }]}>{postureResult.overallScore}/10 ({postureResult.grade || ""})</Text>
                </View>
              )}
              {postureResult.corrections && postureResult.corrections.length > 0 && (
                <View style={styles.postureSection}>
                  <Text style={styles.postureSectionLabel}>{t("workout.posture.corrections")}</Text>
                  {postureResult.corrections.map((c: any, i: number) => (
                    <View key={i} style={styles.postureItem}>
                      <View style={[styles.priorityDot, {
                        backgroundColor: c.priority === "높음" ? Colors.danger :
                                        c.priority === "중간" ? Colors.warning : Colors.info
                      }]} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.postureItemTitle}>{c.area || c.part}</Text>
                        <Text style={styles.postureItemDesc}>{c.correction || c.description}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
              {postureResult.goodPoints && postureResult.goodPoints.length > 0 && (
                <View style={styles.postureSection}>
                  <Text style={styles.postureSectionLabel}>{t("workout.posture.goodPoints")}</Text>
                  {postureResult.goodPoints.map((p: string, i: number) => (
                    <View key={i} style={styles.postureGoodItem}>
                      <Ionicons name="checkmark-circle" size={14} color={Colors.success} />
                      <Text style={styles.postureGoodText}>{p}</Text>
                    </View>
                  ))}
                </View>
              )}
              {postureResult.injuryRisk && (
                <View style={styles.postureSection}>
                  <Text style={styles.postureSectionLabel}>{t("workout.posture.injuryRisk")}</Text>
                  <Text style={[styles.postureRiskText, {
                    color: postureResult.injuryRisk.level === "높음" ? Colors.danger :
                           postureResult.injuryRisk.level === "중간" ? Colors.warning : Colors.success
                  }]}>
                    {t("workout.posture.riskLevel", { level: postureResult.injuryRisk.level, score: postureResult.injuryRisk.score })}
                  </Text>
                </View>
              )}
            </View>
          )}

          <View style={styles.previewActions}>
            <View style={styles.previewRow}>
              <Pressable style={styles.reRecordBtn} onPress={handleReRecord}>
                <Ionicons name="refresh" size={18} color={Colors.accent} />
                <Text style={styles.reRecordBtnText}>{t("workout.camera.reRecord")}</Text>
              </Pressable>
              <Pressable style={styles.keepBtn} onPress={handleKeepVideo}>
                <Ionicons name="checkmark" size={18} color={Colors.white} />
                <Text style={styles.keepBtnText}>{t("workout.camera.confirm")}</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      );
    }

    return (
      <View style={styles.cameraContainer}>
        {backDevice ? (
          <Camera
            ref={cameraRef}
            style={styles.camera}
            device={backDevice}
            isActive={cameraOpen}
            video={true}
          />
        ) : (
          <View style={[styles.camera, { backgroundColor: "#000", alignItems: "center", justifyContent: "center" }]}>
            <Text style={{ color: "#fff" }}>{t("workout.camera.notFound")}</Text>
          </View>
        )}
        <View style={[styles.cameraOverlay, StyleSheet.absoluteFillObject, { paddingTop: isWeb ? 115 : insets.top + 48 }]}>
          <Pressable style={styles.cameraCloseBtn} onPress={() => { stopRecording(); setCameraOpen(false); }}>
            <Ionicons name="close" size={28} color={Colors.white} />
          </Pressable>
          {recording && (
            <View style={styles.countdownBadge}>
              <View style={styles.recordingDot} />
              <Text style={styles.countdownText}>{recordingCountdown}s</Text>
            </View>
          )}
        </View>
        <View style={[styles.cameraBottom, StyleSheet.absoluteFillObject, { paddingBottom: isWeb ? 34 : insets.bottom + 20, top: undefined }]}>
          {!recording ? (
            <Pressable style={styles.recordBtn} onPress={startRecording}>
              <View style={styles.recordBtnInner} />
            </Pressable>
          ) : (
            <Pressable style={styles.stopBtn} onPress={stopRecording}>
              <View style={styles.stopBtnInner} />
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: isWeb ? 115 : insets.top + 48 }]}>
      <ParallaxBackground />
      {countdownDone && (
        <View style={styles.timerBar}>
          <Text style={styles.timerBarText}>{formatTimer(elapsed)}</Text>
          <View style={styles.timerBarRight}>
            <Pressable onPress={handlePauseResume}>
              <Image source={isPaused ? ICONS.play : ICONS.pause} style={styles.workoutIcon} resizeMode="contain" />
            </Pressable>
            <Pressable style={styles.timerBarClose} testID="end-workout" onPress={handleEndWorkout}>
              <Ionicons name="close" size={20} color="#fff" />
            </Pressable>
          </View>
        </View>
      )}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: isWeb ? 34 + GLOBAL_TAB_BAR_CONTENT_H + 16 : insets.bottom + GLOBAL_TAB_BAR_CONTENT_H + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.stepsCard}>
          <Text style={styles.stepsTitle}>{t("workout.steps.title")}</Text>
          {routine.steps.map((step, idx) => {
            const isCompleted = completedSteps[idx];
            const iconName =
              step.type === "cardio"
                ? "walk"
                : step.type === "stretch"
                ? "body"
                : "barbell";
            const iconColor =
              step.type === "cardio"
                ? Colors.info
                : step.type === "stretch"
                ? Colors.success
                : Colors.accent;

            const isLast = idx === routine.steps.length - 1;
            const typeLabel = step.type === "cardio" ? t("workout.steps.typeCardio") : step.type === "stretch" ? t("workout.steps.typeStretch") : t("workout.steps.typeStrength");
            const hasActions = (step.type !== "cardio" && EXERCISE_VOICE_GUIDES[step.name]) || step.type === "strength";

            return (
              <React.Fragment key={idx}>
                <View style={styles.stepRow}>
                  {/* 왼쪽: 체크박스 + 연결선 */}
                  <View style={styles.stepLeft}>
                    <Pressable
                      testID={`step-checkbox-${idx}`}
                      style={[styles.checkbox, isCompleted && styles.checkboxChecked]}
                      onPress={() => toggleStep(idx)}
                    >
                      {isCompleted && (
                        <Ionicons name="checkmark" size={14} color={Colors.white} />
                      )}
                    </Pressable>
                    {!isLast && <View style={styles.stepLine} />}
                  </View>

                  {/* 오른쪽: 내용 */}
                  <View style={[styles.stepContent, isLast && { paddingBottom: 0 }]}>
                    <View style={styles.stepTopRow}>
                      <Text style={[styles.stepName, isCompleted && styles.stepNameCompleted]}>
                        {step.name}
                      </Text>
                      <Text style={[styles.stepDetailRight, isCompleted && styles.stepDetailCompleted]}>
                        {step.detail}
                      </Text>
                    </View>

                    <View style={[styles.stepTypeTag, { backgroundColor: iconColor + "18" }]}>
                      <Ionicons name={iconName as any} size={11} color={iconColor} />
                      <Text style={[styles.stepTypeTagText, { color: iconColor }]}>{typeLabel}</Text>
                    </View>

                    {hasActions && (
                      <View style={styles.stepActions}>
                        {step.type !== "cardio" && EXERCISE_VOICE_GUIDES[step.name] && (
                          <Pressable
                            testID={`voice-guide-${idx}`}
                            style={[styles.voiceBtn, speakingStep === idx && styles.voiceBtnActive]}
                            onPress={() => handleVoiceGuide(idx, step.name)}
                          >
                            <Ionicons
                              name={speakingStep === idx ? "volume-high" : "mic"}
                              size={14}
                              color={speakingStep === idx ? "#fff" : "#D4AF37"}
                            />
                            <Text style={[styles.voiceBtnText, speakingStep === idx && styles.voiceBtnTextActive]}>
                              {speakingStep === idx ? t("workout.voiceGuide.playing") : t("workout.voiceGuide.label")}
                            </Text>
                          </Pressable>
                        )}
                        {step.type === "strength" && (
                          <Pressable
                            testID={`record-video-${idx}`}
                            style={styles.videoBtn}
                            onPress={() => handleRecordVideo(idx)}
                          >
                            <Ionicons name="videocam" size={14} color={Colors.info} />
                            <Text style={styles.videoBtnText}>{t("workout.video.recordBtn")}</Text>
                          </Pressable>
                        )}
                      </View>
                    )}
                  </View>
                </View>

                {step.restAfter && (
                  <View style={styles.restRow}>
                    <Ionicons name="cafe-outline" size={12} color="#F59E0B" />
                    <Text style={styles.restText}>
                      {step.sets
                        ? t("workout.steps.restBetweenSets", { rest: step.restAfter, sets: step.sets })
                        : t("workout.steps.rest", { rest: step.restAfter })}
                    </Text>
                  </View>
                )}
              </React.Fragment>
            );
          })}
        </View>
      </ScrollView>


      {/* 카운트다운 오버레이 */}
      {!countdownDone && (
        <View style={styles.countdownOverlay}>
          <View style={styles.countdownContent}>
            <Text style={styles.countdownLabel}>{routine.label}</Text>
            <View style={styles.countdownCircle}>
              <Text style={styles.countdownNumber}>{countdown}</Text>
            </View>
            <Text style={styles.countdownReady}>{t("workout.countdown.ready")}</Text>
            <Pressable
              style={styles.countdownSkipBtn}
              onPress={() => {
                if (countdownTimerRef.current) clearTimeout(countdownTimerRef.current);
                setCountdown(0);
                setCountdownDone(true);
              }}
            >
              <Text style={styles.countdownSkipText}>{t("workout.countdown.skip")}</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  countdownOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.8)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
  },
  countdownContent: {
    alignItems: "center",
    gap: 12,
  },
  countdownLabel: {
    fontSize: 16,
    fontFamily: "Pretendard-Medium",
    color: "rgba(255,255,255,0.7)",
  },
  countdownCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#fff",
  },
  countdownNumber: {
    fontSize: 42,
    fontFamily: "Pretendard-Medium",
    color: Colors.white,
  },
  countdownReady: {
    fontSize: 16,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.accent,
  },
  countdownSkipBtn: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.15)",
  },
  countdownSkipText: {
    fontSize: 13,
    fontFamily: "Pretendard-Medium",
    color: "rgba(255,255,255,0.8)",
  },
  centered: {
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  errorText: {
    fontSize: 16,
    fontFamily: "Pretendard-Medium",
    color: Colors.textSecondary,
    textAlign: "center",
    marginTop: 100,
  },
  backBtn: {
    alignSelf: "center",
    marginTop: 20,
    padding: 10,
  },
  activeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#fff",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 0,
    gap: 16,
  },
  stepsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 24,
    ...iosShadow,
    gap: 14,
  },
  stepsTitle: {
    fontSize: 17,
    fontFamily: "Pretendard-Regular",
    color: Colors.text,
    marginBottom: 2,
  },
  stepRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  stepLeft: {
    alignItems: "center",
    alignSelf: "stretch",
    width: 24,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.inputBorder,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  checkboxChecked: {
    backgroundColor: Colors.success,
    borderColor: Colors.success,
  },
  stepLine: {
    width: 2,
    flex: 1,
    backgroundColor: "#E8EAF0",
    marginVertical: 4,
    minHeight: 14,
  },
  stepContent: {
    flex: 1,
    paddingBottom: 24,
  },
  stepTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  stepName: {
    fontSize: 14,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
    flex: 1,
  },
  stepNameCompleted: {
    color: Colors.textMuted,
    textDecorationLine: "line-through" as const,
  },
  stepDetailRight: {
    fontSize: 13,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.accent,
    flexShrink: 0,
  },
  stepDetailCompleted: {
    color: Colors.textMuted,
  },
  stepTypeTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 100,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: "flex-start",
    marginTop: 8,
  },
  stepTypeTagText: {
    fontSize: 11,
    fontFamily: "Pretendard-Regular",
  },
  stepActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
  },
  voiceBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#D4AF37" + "18",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  voiceBtnActive: {
    backgroundColor: "#D4AF37",
  },
  voiceBtnText: {
    fontSize: 11,
    fontFamily: "Pretendard-Medium",
    color: "#D4AF37",
  },
  voiceBtnTextActive: {
    color: "#fff",
  },
  videoBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.info + "14",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  videoBtnText: {
    fontSize: 11,
    fontFamily: "Pretendard-Medium",
    color: Colors.info,
  },
  restRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingLeft: 36,
    paddingVertical: 4,
  },
  restText: {
    fontSize: 11,
    fontFamily: "Pretendard-Medium",
    color: "#F59E0B",
  },
  timerBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.8)",
    borderRadius: 16,
    height: 70,
    paddingHorizontal: 24,
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 16,
  },
  timerBarText: {
    flex: 1,
    fontSize: 28,
    fontFamily: "Pretendard-Medium",
    color: "#fff",
    letterSpacing: 2,
  },
  timerBarRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  timerBarClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  workoutIcon: {
    width: 32,
    height: 32,
  },
  permissionText: {
    fontSize: 15,
    fontFamily: "Pretendard-Medium",
    color: Colors.textSecondary,
  },
  permissionBtn: {
    backgroundColor: Colors.accent,
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  permissionBtnText: {
    fontSize: 15,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.white,
  },
  cancelBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  cancelBtnText: {
    fontSize: 15,
    fontFamily: "Pretendard-Medium",
    color: Colors.textSecondary,
  },
  cameraContainer: {
    flex: 1,
    backgroundColor: "#000",
  },
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  cameraCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  countdownBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  recordingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.danger,
  },
  countdownText: {
    fontSize: 16,
    fontFamily: "Pretendard-Medium",
    color: Colors.white,
  },
  cameraBottom: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
    paddingBottom: 40,
  },
  recordBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  recordBtnInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.danger,
  },
  stopBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  stopBtnInner: {
    width: 28,
    height: 28,
    borderRadius: 4,
    backgroundColor: Colors.danger,
  },
  previewHeader: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: Colors.card,
    ...iosShadowLight,
  },
  previewTitle: {
    fontSize: 17,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
    textAlign: "center",
  },
  previewContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  previewPlaceholder: {
    alignItems: "center",
    gap: 12,
  },
  previewPlaceholderText: {
    fontSize: 15,
    fontFamily: "Pretendard-Medium",
    color: Colors.textSecondary,
  },
  previewActions: {
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: Colors.card,
    gap: 10,
    ...iosShadow,
  },
  trainerBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  trainerBtnText: {
    fontSize: 14,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.white,
  },
  previewRow: {
    flexDirection: "row",
    gap: 10,
  },
  reRecordBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.accent,
  },
  reRecordBtnText: {
    fontSize: 14,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.accent,
  },
  keepBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: Colors.success,
  },
  keepBtnText: {
    fontSize: 14,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.white,
  },
  feedbackSection: {
    marginHorizontal: 16, marginTop: 16, gap: 10,
  },
  feedbackSectionTitle: {
    fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 4,
  },
  aiFeedbackBtn: {
    backgroundColor: "#D4AF3718",
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    gap: 8,
    borderWidth: 1,
    borderColor: "#D4AF37",
  },
  aiFeedbackBtnText: {
    fontSize: 14, fontFamily: "Pretendard-SemiBold", color: "#D4AF37",
  },
  btnDisabled: { opacity: 0.5 },
  postureResultCard: {
    margin: 16, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: "#D4AF3740",
  },
  postureResultHeader: {
    flexDirection: "row" as const, alignItems: "center" as const, gap: 8, marginBottom: 12,
  },
  postureResultTitle: {
    fontSize: 16, fontFamily: "Pretendard-Medium", color: "#D4AF37",
  },
  postureExercise: {
    fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 8,
  },
  postureScoreRow: {
    flexDirection: "row" as const, justifyContent: "space-between" as const,
    alignItems: "center" as const, marginBottom: 12,
    paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10,
    backgroundColor: Colors.inputBg,
  },
  postureScoreLabel: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  postureScoreValue: { fontSize: 18, fontFamily: "Pretendard-Medium" },
  postureSection: { marginBottom: 12 },
  postureSectionLabel: {
    fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.textSecondary, marginBottom: 6,
  },
  postureItem: {
    flexDirection: "row" as const, alignItems: "flex-start" as const, gap: 8, marginBottom: 6,
  },
  priorityDot: {
    width: 8, height: 8, borderRadius: 4, marginTop: 5,
  },
  postureItemTitle: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  postureItemDesc: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary },
  postureGoodItem: {
    flexDirection: "row" as const, alignItems: "center" as const, gap: 6, marginBottom: 4,
  },
  postureGoodText: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1 },
  postureRiskText: { fontSize: 13, fontFamily: "Pretendard-SemiBold" },
});
