import { Ionicons, MaterialCommunityIcons } from "@/lib/icons";
import React, { useState, useMemo } from "react";
import {
  StyleSheet, Text, View, ScrollView, Pressable, Platform,
  ActivityIndicator, Image, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navGoBack } from "@/src/navigation/navigationRef";
import * as ImagePicker from "@/lib/image-picker";
import { readFileAsBase64 } from "@/lib/fs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Colors from "@/constants/colors";
import { apiRequest, getApiUrl } from "@/lib/query-client";
import ParallaxBackground from "@/components/ParallaxBackground";
import { t } from "@/lib/i18n";

type MealType = "breakfast" | "lunch" | "dinner" | "snack";

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: t("meal.mealType.breakfast"),
  lunch: t("meal.mealType.lunch"),
  dinner: t("meal.mealType.dinner"),
  snack: t("meal.mealType.snack"),
};

const MEAL_ICONS: Record<MealType, string> = {
  breakfast: "sunny-outline",
  lunch: "restaurant-outline",
  dinner: "moon-outline",
  snack: "cafe-outline",
};

function getDefaultMealType(): MealType {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 10) return "breakfast";
  if (hour >= 10 && hour < 14) return "lunch";
  if (hour >= 14 && hour < 18) return "snack";
  if (hour >= 18 && hour < 22) return "dinner";
  return "snack";
}

function extractExifTimestamp(exif: any): Date | null {
  if (!exif) return null;
  const dateStr = exif.DateTimeOriginal || exif.DateTime || exif.DateTimeDigitized;
  if (!dateStr || typeof dateStr !== "string") return null;
  const match = dateStr.match(/(\d{4})[:\-/](\d{2})[:\-/](\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
  if (!match) return null;
  const [, yr, mo, dy, hr, mn, sc] = match;
  const d = new Date(parseInt(yr), parseInt(mo) - 1, parseInt(dy), parseInt(hr), parseInt(mn), parseInt(sc));
  return isNaN(d.getTime()) ? null : d;
}

function formatEatingDuration(minutes: number): string {
  if (minutes < 1) return t("meal.duration.lessThanMinute");
  if (minutes >= 60) {
    const h = Math.floor(minutes / 60);
    const m = Math.round(minutes % 60);
    return m > 0 ? t("meal.duration.hourMinute", { h, m }) : t("meal.duration.hour", { h });
  }
  return t("meal.duration.minute", { m: Math.round(minutes) });
}

function getGradeColor(grade: string): string {
  const colors: Record<string, string> = { S: "#AF52DE", A: "#34C759", B: "#007AFF", C: "#FF9500", D: "#FF6B35", F: "#FF3B30" };
  return colors[grade] || Colors.info;
}

type ScreenTab = "analysis" | "guide";

export default function MealAnalysisScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<ScreenTab>("analysis");
  const [mealType, setMealType] = useState<MealType>(getDefaultMealType());
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [afterImageUri, setAfterImageUri] = useState<string | null>(null);
  const [afterImageBase64, setAfterImageBase64] = useState<string | null>(null);
  const [beforeExifTime, setBeforeExifTime] = useState<Date | null>(null);
  const [afterExifTime, setAfterExifTime] = useState<Date | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [dietGuide, setDietGuide] = useState<any>(null);
  const [loadingGuide, setLoadingGuide] = useState(false);

  const eatingDurationMinutes = useMemo(() => {
    if (!beforeExifTime || !afterExifTime) return null;
    const diff = (afterExifTime.getTime() - beforeExifTime.getTime()) / (1000 * 60);
    return diff > 0 && diff < 300 ? diff : null;
  }, [beforeExifTime, afterExifTime]);

  const today = new Date().toISOString().split("T")[0];

  const { data: dailySummary } = useQuery({
    queryKey: ["/api/meal-records/daily-summary", today],
    queryFn: async () => {
      const res = await fetch(new URL(`/api/meal-records/daily-summary?date=${today}`, getApiUrl()).toString(), {
        headers: { "Authorization": `Bearer ${await getToken()}` },
      });
      return res.json();
    },
  });

  const { data: todayRecords } = useQuery({
    queryKey: ["/api/meal-records", today],
    queryFn: async () => {
      const res = await fetch(new URL(`/api/meal-records?date=${today}`, getApiUrl()).toString(), {
        headers: { "Authorization": `Bearer ${await getToken()}` },
      });
      return res.json();
    },
  });

  const pickImage = async (useCamera: boolean, target: "before" | "after" = "before") => {
    try {
      const isWeb = Platform.OS === "web";
      const actualUseCamera = useCamera && !isWeb;

      if (actualUseCamera) {
        const permResult = await ImagePicker.requestCameraPermissionsAsync();
        if (!permResult.granted) {
          Alert.alert(t("meal.permission.title"), t("meal.permission.camera"));
          return;
        }
      } else {
        const permResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permResult.granted) {
          Alert.alert(t("meal.permission.title"), t("meal.permission.photo"));
          return;
        }
      }

      const pickerOpts: ImagePicker.ImagePickerOptions = {
        mediaTypes: ["images"],
        quality: 0.7,
        base64: true,
        exif: true,
      };

      let pickerResult: ImagePicker.ImagePickerResult;
      if (actualUseCamera) {
        try {
          pickerResult = await ImagePicker.launchCameraAsync({ ...pickerOpts, quality: 0.6, allowsEditing: true });
        } catch (cameraErr) {
          console.error("Camera launch failed:", cameraErr);
          Alert.alert(
            t("meal.alert.cameraErrorTitle"),
            t("meal.alert.cameraErrorMsg"),
            [
              { text: t("meal.alert.openGallery"), onPress: () => pickImage(false, target) },
              { text: t("meal.alert.close"), style: "cancel" },
            ]
          );
          return;
        }
      } else {
        pickerResult = await ImagePicker.launchImageLibraryAsync(pickerOpts);
      }

      if (!pickerResult.canceled && pickerResult.assets[0]) {
        const asset = pickerResult.assets[0];
        let base64Data = asset.base64 || null;

        if (!base64Data && asset.uri) {
          try {
            if (Platform.OS === "web") {
              const resp = await fetch(asset.uri);
              const blob = await resp.blob();
              base64Data = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve((reader.result as string).split(",")[1]);
                reader.onerror = reject;
                reader.readAsDataURL(blob);
              });
            } else {
              base64Data = await readFileAsBase64(asset.uri);
            }
          } catch (convErr) {
            console.error("Base64 conversion error:", convErr);
          }
        }

        if (!base64Data) {
          Alert.alert(t("meal.alert.error"), t("meal.alert.photoProcessError"));
          return;
        }

        const exifTime = extractExifTimestamp((asset as any).exif);

        if (target === "after") {
          setAfterImageUri(asset.uri);
          setAfterImageBase64(base64Data);
          setAfterExifTime(exifTime);
        } else {
          setImageUri(asset.uri);
          setImageBase64(base64Data);
          setBeforeExifTime(exifTime);
        }
        setAnalysisResult(null);
      }
    } catch (err) {
      Alert.alert(t("meal.alert.error"), t("meal.alert.photoPickError"));
    }
  };

  const analyzeMeal = async () => {
    if (!imageBase64) {
      Alert.alert(t("meal.alert.notice"), t("meal.alert.selectBeforePhoto"));
      return;
    }
    setAnalyzing(true);
    try {
      const payload: any = { imageBase64, mealType };
      if (afterImageBase64) {
        payload.afterImageBase64 = afterImageBase64;
      }
      if (eatingDurationMinutes != null && imageBase64 && afterImageBase64) {
        payload.eatingDurationMinutes = Math.round(eatingDurationMinutes);
      }
      const res = await apiRequest("POST", "/api/ai/meal-analysis", payload);
      const data = await res.json();
      if (data.success) {
        setAnalysisResult(data.analysis);
      } else {
        Alert.alert(t("meal.alert.analysisFailTitle"), data.message || t("meal.alert.analysisFailMsg"));
      }
    } catch (err: any) {
      console.error("Meal analysis error:", err);
      let errorMsg = t("meal.alert.analysisError");
      try {
        const parsed = JSON.parse(err.message?.split(": ").slice(1).join(": ") || "{}");
        if (parsed.message) errorMsg = parsed.message;
      } catch {}
      Alert.alert(t("meal.alert.analysisFailTitle"), errorMsg);
    } finally {
      setAnalyzing(false);
    }
  };

  const saveRecord = async () => {
    if (!analysisResult) return;
    setSaving(true);
    try {
      await apiRequest("POST", "/api/meal-records", {
        mealType,
        analysisResult,
        totalCalories: analysisResult.totalCalories || 0,
        protein: Math.round(analysisResult.totalProtein || 0),
        carbs: Math.round(analysisResult.totalCarbs || 0),
        fat: Math.round(analysisResult.totalFat || 0),
        fiber: Math.round(analysisResult.totalFiber || 0),
        sodium: Math.round(analysisResult.totalSodium || 0),
        mealDate: today,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/meal-records"] });
      queryClient.invalidateQueries({ queryKey: ["/api/meal-records/daily-summary"] });
      Alert.alert(t("meal.alert.saveDoneTitle"), t("meal.alert.saveDoneMsg"));
      setImageUri(null);
      setImageBase64(null);
      setAfterImageUri(null);
      setAfterImageBase64(null);
      setBeforeExifTime(null);
      setAfterExifTime(null);
      setAnalysisResult(null);
    } catch {
      Alert.alert(t("meal.alert.error"), t("meal.alert.saveError"));
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setImageUri(null);
    setImageBase64(null);
    setAfterImageUri(null);
    setAfterImageBase64(null);
    setBeforeExifTime(null);
    setAfterExifTime(null);
    setAnalysisResult(null);
  };

  const generateDietGuide = async () => {
    setLoadingGuide(true);
    setDietGuide(null);
    try {
      const records = Array.isArray(todayRecords) ? todayRecords : [];
      const res = await apiRequest("POST", "/api/ai/diet-guide", { mealRecords: records });
      const data = await res.json();
      if (data.success) setDietGuide(data.guide);
      else Alert.alert(t("meal.alert.guideFailTitle"), data.message || t("meal.alert.guideFailMsg"));
    } catch {
      Alert.alert(t("meal.alert.error"), t("meal.alert.guideError"));
    } finally {
      setLoadingGuide(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 }]}>
      <ParallaxBackground />
      <View style={styles.header}>
        <Pressable onPress={() => navGoBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.title}>{t("meal.title")}</Text>
        <View style={styles.backBtn} />
      </View>

      <View style={styles.tabBar}>
        <Pressable
          style={[styles.tabBtn, activeTab === "analysis" && styles.tabBtnActive]}
          onPress={() => setActiveTab("analysis")}
        >
          <Ionicons name={activeTab === "analysis" ? "camera" : "camera-outline"} size={16} color={activeTab === "analysis" ? Colors.accent : Colors.textMuted} />
          <Text style={[styles.tabBtnText, activeTab === "analysis" && styles.tabBtnTextActive]}>{t("meal.tabs.analysis")}</Text>
        </Pressable>
        <Pressable
          style={[styles.tabBtn, activeTab === "guide" && styles.tabBtnActive]}
          onPress={() => setActiveTab("guide")}
        >
          <MaterialCommunityIcons name={activeTab === "guide" ? "food-apple" : "food-apple-outline"} size={16} color={activeTab === "guide" ? Colors.accent : Colors.textMuted} />
          <Text style={[styles.tabBtnText, activeTab === "guide" && styles.tabBtnTextActive]}>{t("meal.tabs.guide")}</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 20 : insets.bottom + 20 }}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === "analysis" && (
        <View>
        {dailySummary && dailySummary.mealCount > 0 && (
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>{t("meal.summary.title")}</Text>
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryValue}>{dailySummary.totalCalories}</Text>
                <Text style={styles.summaryLabel}>kcal</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryValue, { color: "#34C759" }]}>{dailySummary.totalProtein}g</Text>
                <Text style={styles.summaryLabel}>{t("meal.summary.protein")}</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryValue, { color: "#007AFF" }]}>{dailySummary.totalCarbs}g</Text>
                <Text style={styles.summaryLabel}>{t("meal.summary.carbs")}</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryValue, { color: "#FF9500" }]}>{dailySummary.totalFat}g</Text>
                <Text style={styles.summaryLabel}>{t("meal.summary.fat")}</Text>
              </View>
            </View>
            <Text style={styles.summaryMealCount}>{t("meal.summary.mealCount", { count: dailySummary.mealCount })}</Text>
          </View>
        )}

        <View style={styles.mealTypeRow}>
          {(Object.keys(MEAL_LABELS) as MealType[]).map((type) => (
            <Pressable
              key={type}
              style={[styles.mealTypeBtn, mealType === type && styles.mealTypeBtnActive]}
              onPress={() => setMealType(type)}
            >
              <Ionicons name={MEAL_ICONS[type] as any} size={18} color={mealType === type ? Colors.white : Colors.textSecondary} />
              <Text style={[styles.mealTypeText, mealType === type && styles.mealTypeTextActive]}>
                {MEAL_LABELS[type]}
              </Text>
            </Pressable>
          ))}
        </View>

        {!analysisResult ? (
          <>
            <View style={styles.photoSection}>
              <View style={styles.dualPhotoRow}>
                <View style={styles.dualPhotoCol}>
                  <View style={styles.photoLabelRow}>
                    <Ionicons name="restaurant" size={16} color={Colors.accent} />
                    <Text style={styles.photoLabelSmall}>{t("meal.photo.before")}</Text>
                    <Text style={styles.photoRequired}>{t("meal.photo.required")}</Text>
                  </View>
                  {imageUri ? (
                    <View style={styles.dualPreviewCard}>
                      <Image source={{ uri: imageUri }} style={styles.dualPreviewImage} resizeMode="cover" />
                      <Pressable style={styles.dualRemoveBtn} onPress={() => { setImageUri(null); setImageBase64(null); setBeforeExifTime(null); setAnalysisResult(null); }}>
                        <Ionicons name="close-circle" size={22} color={Colors.danger} />
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable style={styles.dualEmptyPhoto} onPress={() => pickImage(false, "before")}>
                      <Ionicons name="camera-outline" size={32} color={Colors.textMuted} />
                      <Text style={styles.dualEmptyText}>{t("meal.photo.add")}</Text>
                    </Pressable>
                  )}
                  <View style={styles.dualActionRow}>
                    <Pressable style={styles.dualPickBtn} onPress={() => pickImage(true, "before")}>
                      <Ionicons name="camera" size={16} color={Colors.white} />
                    </Pressable>
                    <Pressable style={styles.dualPickBtnOutline} onPress={() => pickImage(false, "before")}>
                      <Ionicons name="images" size={16} color={Colors.accent} />
                    </Pressable>
                  </View>
                </View>

                <View style={styles.dualDivider}>
                  <Ionicons name="arrow-forward" size={18} color={Colors.textMuted} />
                </View>

                <View style={styles.dualPhotoCol}>
                  <View style={styles.photoLabelRow}>
                    <Ionicons name="checkmark-done" size={16} color={Colors.info} />
                    <Text style={styles.photoLabelSmall}>{t("meal.photo.after")}</Text>
                    <Text style={styles.photoOptional}>{t("meal.photo.optional")}</Text>
                  </View>
                  {afterImageUri ? (
                    <View style={styles.dualPreviewCard}>
                      <Image source={{ uri: afterImageUri }} style={styles.dualPreviewImage} resizeMode="cover" />
                      <Pressable style={styles.dualRemoveBtn} onPress={() => { setAfterImageUri(null); setAfterImageBase64(null); setAfterExifTime(null); setAnalysisResult(null); }}>
                        <Ionicons name="close-circle" size={22} color={Colors.danger} />
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable style={styles.dualEmptyPhoto} onPress={() => pickImage(false, "after")}>
                      <Ionicons name="camera-outline" size={32} color={Colors.textMuted} />
                      <Text style={styles.dualEmptyText}>{t("meal.photo.add")}</Text>
                    </Pressable>
                  )}
                  <View style={styles.dualActionRow}>
                    <Pressable style={[styles.dualPickBtn, { backgroundColor: Colors.info }]} onPress={() => pickImage(true, "after")}>
                      <Ionicons name="camera" size={16} color={Colors.white} />
                    </Pressable>
                    <Pressable style={[styles.dualPickBtnOutline, { borderColor: Colors.info }]} onPress={() => pickImage(false, "after")}>
                      <Ionicons name="images" size={16} color={Colors.info} />
                    </Pressable>
                  </View>
                </View>
              </View>

              {!imageUri && !afterImageUri && (
                <Text style={styles.dualHelpText}>{t("meal.photo.help")}</Text>
              )}
            </View>

            {eatingDurationMinutes != null && (
              <View style={styles.durationCard}>
                <Ionicons name="timer-outline" size={20} color={eatingDurationMinutes < 10 ? Colors.danger : eatingDurationMinutes < 15 ? "#FF9500" : Colors.success} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.durationTitle}>{t("meal.durationCard.title")}</Text>
                  <Text style={[styles.durationValue, { color: eatingDurationMinutes < 10 ? Colors.danger : eatingDurationMinutes < 15 ? "#FF9500" : Colors.success }]}>
                    {formatEatingDuration(eatingDurationMinutes)}
                  </Text>
                </View>
                <Text style={styles.durationHint}>
                  {eatingDurationMinutes < 10 ? t("meal.durationCard.tooFast") : eatingDurationMinutes < 15 ? t("meal.durationCard.aBitFast") : eatingDurationMinutes < 30 ? t("meal.durationCard.proper") : t("meal.durationCard.enough")}
                </Text>
              </View>
            )}

            <Pressable
              style={[styles.analyzeBtn, (!imageBase64 || analyzing) && styles.analyzeBtnDisabled]}
              onPress={analyzeMeal}
              disabled={!imageBase64 || analyzing}
            >
              {analyzing ? (
                <>
                  <ActivityIndicator size="small" color={Colors.white} />
                  <Text style={styles.analyzeBtnText}>{t("meal.analyze.analyzing")}</Text>
                </>
              ) : (
                <>
                  <MaterialCommunityIcons name="food-apple" size={20} color={Colors.white} />
                  <Text style={styles.analyzeBtnText}>
                    {afterImageBase64 ? t("meal.analyze.compare") : t("meal.analyze.single")}
                  </Text>
                </>
              )}
            </Pressable>
          </>
        ) : (
          <>
            <View style={styles.resultCard}>
              <View style={styles.resultHeader}>
                <MaterialCommunityIcons name="food-variant" size={24} color={Colors.accent} />
                <Text style={styles.resultTitle}>{t("meal.result.title")}</Text>
              </View>

              <View style={styles.calorieCard}>
                <Text style={styles.calorieValue}>{analysisResult.totalCalories}</Text>
                <Text style={styles.calorieUnit}>kcal</Text>
              </View>

              <View style={styles.macroRow}>
                <View style={[styles.macroItem, { borderLeftColor: "#34C759" }]}>
                  <Text style={styles.macroValue}>{Math.round(analysisResult.totalProtein || 0)}g</Text>
                  <Text style={styles.macroLabel}>{t("meal.result.protein")}</Text>
                </View>
                <View style={[styles.macroItem, { borderLeftColor: "#007AFF" }]}>
                  <Text style={styles.macroValue}>{Math.round(analysisResult.totalCarbs || 0)}g</Text>
                  <Text style={styles.macroLabel}>{t("meal.result.carbs")}</Text>
                </View>
                <View style={[styles.macroItem, { borderLeftColor: "#FF9500" }]}>
                  <Text style={styles.macroValue}>{Math.round(analysisResult.totalFat || 0)}g</Text>
                  <Text style={styles.macroLabel}>{t("meal.result.fat")}</Text>
                </View>
              </View>

              {analysisResult.mealBalance && (
                <View style={styles.balanceCard}>
                  <View style={styles.balanceHeader}>
                    <Text style={styles.balanceSectionTitle}>{t("meal.result.balanceTitle")}</Text>
                    <View style={[styles.gradeBadge, { backgroundColor: getGradeColor(analysisResult.mealBalance.grade) }]}>
                      <Text style={styles.gradeText}>{analysisResult.mealBalance.grade}</Text>
                    </View>
                    <Text style={styles.balanceScore}>{t("meal.result.score", { score: analysisResult.mealBalance.score })}</Text>
                  </View>
                  <Text style={styles.balanceFeedback}>{analysisResult.mealBalance.feedback}</Text>
                </View>
              )}
            </View>

            {analysisResult.foods?.length > 0 && (
              <View style={styles.foodsCard}>
                <Text style={styles.foodsSectionTitle}>{t("meal.result.recognizedFoods")}</Text>
                {analysisResult.foods.map((food: any, idx: number) => (
                  <View key={idx} style={styles.foodItem}>
                    <View style={styles.foodHeader}>
                      <Text style={styles.foodName}>{food.name}</Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        {food.consumptionRate != null && (
                          <View style={[styles.consumptionBadge, { backgroundColor: food.consumptionRate >= 80 ? "#34C759" : food.consumptionRate >= 50 ? "#FF9500" : "#FF3B30" }]}>
                            <Text style={styles.consumptionText}>{food.consumptionRate}%</Text>
                          </View>
                        )}
                        <Text style={styles.foodCalories}>{t("meal.result.calorieUnit", { cal: food.calories })}</Text>
                      </View>
                    </View>
                    <View style={styles.foodNutrients}>
                      <Text style={styles.foodNutrient}>{t("meal.result.proteinShort", { value: Math.round(food.protein || 0) })}</Text>
                      <Text style={styles.foodNutrient}>{t("meal.result.carbsShort", { value: Math.round(food.carbs || 0) })}</Text>
                      <Text style={styles.foodNutrient}>{t("meal.result.fatShort", { value: Math.round(food.fat || 0) })}</Text>
                      {food.estimatedWeight && (
                        <Text style={styles.foodWeight}>{food.estimatedWeight}</Text>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            )}

            {analysisResult.exerciseToOffset && (
              <View style={styles.exerciseCard}>
                <Text style={styles.exerciseSectionTitle}>{t("meal.result.exerciseTitle")}</Text>
                <View style={styles.exerciseRow}>
                  <View style={styles.exerciseItem}>
                    <MaterialCommunityIcons name="walk" size={24} color={Colors.info} />
                    <Text style={styles.exerciseTime}>{t("meal.result.minutes", { value: analysisResult.exerciseToOffset.walking })}</Text>
                    <Text style={styles.exerciseLabel}>{t("meal.result.walking")}</Text>
                  </View>
                  <View style={styles.exerciseItem}>
                    <MaterialCommunityIcons name="run" size={24} color={Colors.accent} />
                    <Text style={styles.exerciseTime}>{t("meal.result.minutes", { value: analysisResult.exerciseToOffset.running })}</Text>
                    <Text style={styles.exerciseLabel}>{t("meal.result.running")}</Text>
                  </View>
                  <View style={styles.exerciseItem}>
                    <MaterialCommunityIcons name="bike" size={24} color="#8B5CF6" />
                    <Text style={styles.exerciseTime}>{t("meal.result.minutes", { value: analysisResult.exerciseToOffset.cycling })}</Text>
                    <Text style={styles.exerciseLabel}>{t("meal.result.cycling")}</Text>
                  </View>
                </View>
              </View>
            )}

            {analysisResult.dietaryAdvice?.length > 0 && (
              <View style={styles.adviceCard}>
                <Text style={styles.adviceSectionTitle}>{t("meal.result.adviceTitle")}</Text>
                {analysisResult.dietaryAdvice.map((advice: string, idx: number) => (
                  <View key={idx} style={styles.adviceItem}>
                    <Ionicons name="bulb-outline" size={16} color={Colors.accent} />
                    <Text style={styles.adviceText}>{advice}</Text>
                  </View>
                ))}
              </View>
            )}

            {analysisResult.eatingSpeedAnalysis && (
              <View style={styles.eatingSpeedCard}>
                <View style={styles.eatingSpeedHeader}>
                  <Ionicons name="speedometer-outline" size={20} color={analysisResult.eatingSpeedAnalysis.grade === "fast" ? Colors.danger : analysisResult.eatingSpeedAnalysis.grade === "moderate" ? "#FF9500" : Colors.success} />
                  <Text style={styles.eatingSpeedTitle}>{t("meal.result.eatingSpeedTitle")}</Text>
                  <View style={[styles.speedBadge, { backgroundColor: analysisResult.eatingSpeedAnalysis.grade === "fast" ? Colors.danger : analysisResult.eatingSpeedAnalysis.grade === "moderate" ? "#FF9500" : Colors.success }]}>
                    <Text style={styles.speedBadgeText}>
                      {analysisResult.eatingSpeedAnalysis.grade === "fast" ? t("meal.result.speedFast") : analysisResult.eatingSpeedAnalysis.grade === "moderate" ? t("meal.result.speedModerate") : t("meal.result.speedProper")}
                    </Text>
                  </View>
                </View>
                <Text style={styles.eatingSpeedDuration}>
                  {t("meal.result.eatingTime", { duration: formatEatingDuration(analysisResult.eatingSpeedAnalysis.durationMinutes || eatingDurationMinutes || 0) })}
                </Text>
                <Text style={styles.eatingSpeedAdvice}>{analysisResult.eatingSpeedAnalysis.advice}</Text>
                {analysisResult.eatingSpeedAnalysis.healthRisks && (
                  <View style={styles.healthRisksWrap}>
                    {analysisResult.eatingSpeedAnalysis.healthRisks.map((risk: string, idx: number) => (
                      <View key={idx} style={styles.healthRiskItem}>
                        <Ionicons name="warning-outline" size={14} color={Colors.danger} />
                        <Text style={styles.healthRiskText}>{risk}</Text>
                      </View>
                    ))}
                  </View>
                )}
                {analysisResult.eatingSpeedAnalysis.tips && (
                  <View style={styles.speedTipsWrap}>
                    {analysisResult.eatingSpeedAnalysis.tips.map((tip: string, idx: number) => (
                      <View key={idx} style={styles.speedTipItem}>
                        <Ionicons name="checkmark-circle" size={14} color={Colors.success} />
                        <Text style={styles.speedTipText}>{tip}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}

            {analysisResult.summary && (
              <View style={styles.summaryResultCard}>
                <Text style={styles.summaryResultText}>{analysisResult.summary}</Text>
              </View>
            )}

            <View style={styles.actionBtnRow}>
              <Pressable
                style={[styles.saveBtn, saving && styles.analyzeBtnDisabled]}
                onPress={saveRecord}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color={Colors.white} />
                ) : (
                  <Ionicons name="save-outline" size={20} color={Colors.white} />
                )}
                <Text style={styles.saveBtnText}>{t("meal.result.saveRecord")}</Text>
              </Pressable>
              <Pressable style={styles.retryBtn} onPress={reset}>
                <Ionicons name="refresh" size={20} color={Colors.accent} />
                <Text style={styles.retryBtnText}>{t("meal.result.retry")}</Text>
              </Pressable>
            </View>
          </>
        )}

        {todayRecords && Array.isArray(todayRecords) && todayRecords.length > 0 && (
          <View style={styles.historySection}>
            <Text style={styles.historyTitle}>{t("meal.history.title")}</Text>
            {todayRecords.map((record: any) => (
              <View key={record.id} style={styles.historyItem}>
                <View style={styles.historyItemHeader}>
                  <Ionicons name={MEAL_ICONS[record.meal_type as MealType] as any || "restaurant-outline"} size={18} color={Colors.accent} />
                  <Text style={styles.historyMealType}>{MEAL_LABELS[record.meal_type as MealType] || record.meal_type}</Text>
                  <Text style={styles.historyCalories}>{t("meal.result.calorieUnit", { cal: record.total_calories })}</Text>
                </View>
                <View style={styles.historyNutrients}>
                  <Text style={styles.historyNutrient}>{t("meal.history.proteinShort", { value: record.protein })}</Text>
                  <Text style={styles.historyNutrient}>{t("meal.history.carbsShort", { value: record.carbs })}</Text>
                  <Text style={styles.historyNutrient}>{t("meal.history.fatShort", { value: record.fat })}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
        </View>)}

        {activeTab === "guide" && (
          <DietGuideTab
            todayRecords={Array.isArray(todayRecords) ? todayRecords : []}
            dailySummary={dailySummary}
            guide={dietGuide}
            loading={loadingGuide}
            onGenerate={generateDietGuide}
          />
        )}
      </ScrollView>
    </View>
  );
}

async function getToken(): Promise<string> {
  try {
    const AsyncStorage = (await import("@react-native-async-storage/async-storage")).default;
    return (await AsyncStorage.getItem("auth_token")) || "";
  } catch {
    return "";
  }
}

function DietGuideTab({
  todayRecords,
  dailySummary,
  guide,
  loading,
  onGenerate,
}: {
  todayRecords: any[];
  dailySummary: any;
  guide: any;
  loading: boolean;
  onGenerate: () => void;
}) {
  if (loading) {
    return (
      <View style={[styles.guideCta, { marginHorizontal: 16, marginBottom: 16 }]}>
        <ActivityIndicator size="large" color={Colors.accent} />
        <Text style={styles.guideLoadingText}>{t("meal.guide.loading")}</Text>
      </View>
    );
  }

  if (!guide) {
    return (
      <View style={[styles.guideCta, { marginHorizontal: 16, marginBottom: 16 }]}>
        <MaterialCommunityIcons name="food-apple" size={52} color={Colors.accent} />
        <Text style={styles.guideCtaTitle}>{t("meal.guide.ctaTitle")}</Text>
        <Text style={styles.guideCtaDesc}>
          {todayRecords.length > 0
            ? t("meal.guide.ctaDescWithRecords", { count: todayRecords.length })
            : t("meal.guide.ctaDescEmpty")}
        </Text>
        <Pressable style={styles.guideCtaBtn} onPress={onGenerate}>
          <MaterialCommunityIcons name="robot" size={20} color={Colors.white} />
          <Text style={styles.guideCtaBtnText}>
            {todayRecords.length > 0 ? t("meal.guide.ctaBtnGenerate") : t("meal.guide.ctaBtnPreview")}
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.guideContainer}>
      {guide.overallAssessment && (
        <View style={styles.guideCard}>
          <View style={styles.guideCardHeader}>
            <MaterialCommunityIcons name="star-circle" size={24} color={Colors.accent} />
            <Text style={styles.guideCardTitle}>{t("meal.guide.overallTitle")}</Text>
          </View>
          <Text style={styles.guideOverallText}>{guide.overallAssessment}</Text>
        </View>
      )}

      {guide.macroTargets && (
        <View style={styles.guideCard}>
          <View style={styles.guideCardHeader}>
            <Ionicons name="pie-chart" size={22} color="#007AFF" />
            <Text style={styles.guideCardTitle}>{t("meal.guide.macroTitle")}</Text>
          </View>
          <View style={styles.guideMacroRow}>
            <View style={styles.guideMacroPill}>
              <Text style={[styles.guideMacroValue, { color: Colors.accent }]}>{guide.macroTargets.calories}</Text>
              <Text style={styles.guideMacroLabel}>{t("meal.guide.macroCalories")}</Text>
            </View>
            <View style={styles.guideMacroPill}>
              <Text style={[styles.guideMacroValue, { color: "#34C759" }]}>{guide.macroTargets.protein}g</Text>
              <Text style={styles.guideMacroLabel}>{t("meal.guide.macroProtein")}</Text>
            </View>
            <View style={styles.guideMacroPill}>
              <Text style={[styles.guideMacroValue, { color: "#007AFF" }]}>{guide.macroTargets.carbs}g</Text>
              <Text style={styles.guideMacroLabel}>{t("meal.guide.macroCarbs")}</Text>
            </View>
            <View style={styles.guideMacroPill}>
              <Text style={[styles.guideMacroValue, { color: "#FF9500" }]}>{guide.macroTargets.fat}g</Text>
              <Text style={styles.guideMacroLabel}>{t("meal.guide.macroFat")}</Text>
            </View>
          </View>
        </View>
      )}

      {guide.mealPlan && guide.mealPlan.length > 0 && (
        <View style={styles.guideCard}>
          <View style={styles.guideCardHeader}>
            <Ionicons name="restaurant" size={22} color={Colors.accent} />
            <Text style={styles.guideCardTitle}>{t("meal.guide.mealPlanTitle")}</Text>
          </View>
          {guide.mealPlan.map((meal: any, i: number) => (
            <View key={i} style={[styles.guideMealRow, i === guide.mealPlan.length - 1 && { borderBottomWidth: 0 }]}>
              <Text style={styles.guideMealName}>{meal.mealName}</Text>
              <Text style={styles.guideMealItems}>{meal.foods?.join(", ")}</Text>
              {meal.calories && <Text style={styles.guideMealCal}>{t("meal.result.calorieUnit", { cal: meal.calories })}</Text>}
            </View>
          ))}
        </View>
      )}

      {guide.tips && guide.tips.length > 0 && (
        <View style={styles.guideCard}>
          <View style={styles.guideCardHeader}>
            <Ionicons name="bulb" size={22} color="#FF9500" />
            <Text style={styles.guideCardTitle}>{t("meal.guide.tipsTitle")}</Text>
          </View>
          {guide.tips.map((tip: string, i: number) => (
            <View key={i} style={styles.guideTipItem}>
              <Text style={{ fontSize: 14, color: Colors.accent }}>✓</Text>
              <Text style={styles.guideTipText}>{tip}</Text>
            </View>
          ))}
        </View>
      )}

      <Pressable style={styles.guideRegenBtn} onPress={onGenerate}>
        <Ionicons name="refresh" size={18} color={Colors.accent} />
        <Text style={styles.guideRegenText}>{t("meal.guide.regen")}</Text>
      </Pressable>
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

  summaryCard: {
    marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card,
    ...(Platform.OS === "web" ? { boxShadow: "0px 1px 8px rgba(0,0,0,0.08)" } : { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 2 }),
  },
  summaryTitle: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 12 },
  summaryRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-around" },
  summaryItem: { alignItems: "center" },
  summaryValue: { fontSize: 20, fontFamily: "Pretendard-Medium", color: Colors.text },
  summaryLabel: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 2 },
  summaryDivider: { width: 1, height: 32, backgroundColor: Colors.cardBorder },
  summaryMealCount: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textMuted, textAlign: "center", marginTop: 10 },

  mealTypeRow: {
    flexDirection: "row", marginHorizontal: 16, marginBottom: 16, gap: 8,
  },
  mealTypeBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4,
    paddingVertical: 10, borderRadius: 12, backgroundColor: Colors.card,
    ...(Platform.OS === "web" ? { boxShadow: "0px 1px 4px rgba(0,0,0,0.06)" } : { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 1 }),
  },
  mealTypeBtnActive: { backgroundColor: Colors.accent },
  mealTypeText: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary },
  mealTypeTextActive: { color: Colors.white },

  photoSection: {
    marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card,
    ...(Platform.OS === "web" ? { boxShadow: "0px 1px 8px rgba(0,0,0,0.08)" } : { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 2 }),
  },
  previewCard: { position: "relative", marginBottom: 12 },
  previewImage: { width: "100%", height: 200, borderRadius: 12 },
  removeBtn: { position: "absolute", top: 4, right: 4 },
  emptyPhoto: {
    alignItems: "center", justifyContent: "center", paddingVertical: 40,
    borderRadius: 12, borderWidth: 2, borderColor: Colors.cardBorder, borderStyle: "dashed",
    marginBottom: 12,
  },
  emptyPhotoText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.textMuted, marginTop: 8 },

  photoLabelRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 8 },
  photoLabelSmall: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.text, flex: 1 },
  photoRequired: {
    fontSize: 10, fontFamily: "Pretendard-SemiBold", color: Colors.white,
    backgroundColor: Colors.accent, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, overflow: "hidden",
  },
  photoOptional: {
    fontSize: 10, fontFamily: "Pretendard-SemiBold", color: Colors.info,
    backgroundColor: "rgba(0,122,255,0.1)", paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, overflow: "hidden",
  },

  dualPhotoRow: { flexDirection: "row", alignItems: "flex-start", gap: 0 },
  dualPhotoCol: { flex: 1 },
  dualDivider: { alignItems: "center", justifyContent: "center", paddingTop: 60, width: 28 },
  dualPreviewCard: { position: "relative", marginBottom: 8, borderRadius: 12, overflow: "hidden" },
  dualPreviewImage: { width: "100%", height: 140, borderRadius: 12 },
  dualRemoveBtn: { position: "absolute", top: 2, right: 2 },
  dualEmptyPhoto: {
    alignItems: "center", justifyContent: "center", height: 140,
    borderRadius: 12, borderWidth: 2, borderColor: Colors.cardBorder, borderStyle: "dashed",
    marginBottom: 8,
  },
  dualEmptyText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textMuted, marginTop: 4 },
  dualActionRow: { flexDirection: "row", gap: 6 },
  dualPickBtn: {
    flex: 1, alignItems: "center", justifyContent: "center",
    paddingVertical: 8, borderRadius: 10, backgroundColor: Colors.accent,
  },
  dualPickBtnOutline: {
    flex: 1, alignItems: "center", justifyContent: "center",
    paddingVertical: 8, borderRadius: 10, borderWidth: 1.5, borderColor: Colors.accent,
  },
  dualHelpText: {
    fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted,
    textAlign: "center", marginTop: 12, lineHeight: 18,
  },

  consumptionBadge: {
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8,
  },
  consumptionText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.white },

  actionRow: { flexDirection: "row", gap: 10 },
  pickBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: 12, borderRadius: 12, backgroundColor: Colors.accent,
  },
  pickBtnOutline: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: 12, borderRadius: 12, borderWidth: 1.5, borderColor: Colors.accent,
  },
  pickBtnText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.white },

  analyzeBtn: {
    marginHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    paddingVertical: 16, borderRadius: 14, backgroundColor: Colors.primary, marginBottom: 16,
  },
  analyzeBtnDisabled: { opacity: 0.5 },
  analyzeBtnText: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.white },

  resultCard: {
    marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card,
    ...(Platform.OS === "web" ? { boxShadow: "0px 1px 8px rgba(0,0,0,0.08)" } : { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 2 }),
  },
  resultHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 },
  resultTitle: { fontSize: 17, fontFamily: "Pretendard-Medium", color: Colors.text },

  calorieCard: {
    flexDirection: "row", alignItems: "baseline", justifyContent: "center", gap: 4, marginBottom: 16,
  },
  calorieValue: { fontSize: 48, fontFamily: "Pretendard-Medium", color: Colors.accent },
  calorieUnit: { fontSize: 18, fontFamily: "Pretendard-SemiBold", color: Colors.textMuted },

  macroRow: { flexDirection: "row", gap: 10, marginBottom: 16 },
  macroItem: {
    flex: 1, padding: 12, borderRadius: 12, backgroundColor: Colors.inputBg, borderLeftWidth: 3,
  },
  macroValue: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text },
  macroLabel: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 2 },

  balanceCard: { padding: 12, borderRadius: 12, backgroundColor: Colors.inputBg },
  balanceHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  balanceSectionTitle: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text, flex: 1 },
  gradeBadge: {
    width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center",
  },
  gradeText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.white },
  balanceScore: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary },
  balanceFeedback: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20 },

  foodsCard: {
    marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card,
    ...(Platform.OS === "web" ? { boxShadow: "0px 1px 8px rgba(0,0,0,0.08)" } : { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 2 }),
  },
  foodsSectionTitle: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 12 },
  foodItem: {
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.cardBorder,
  },
  foodHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  foodName: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  foodCalories: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.accent },
  foodNutrients: { flexDirection: "row", gap: 12, marginTop: 4 },
  foodNutrient: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  foodWeight: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted },

  exerciseCard: {
    marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card,
    ...(Platform.OS === "web" ? { boxShadow: "0px 1px 8px rgba(0,0,0,0.08)" } : { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 2 }),
  },
  exerciseSectionTitle: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 12 },
  exerciseRow: { flexDirection: "row", justifyContent: "space-around" },
  exerciseItem: { alignItems: "center", gap: 4 },
  exerciseTime: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text },
  exerciseLabel: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted },

  adviceCard: {
    marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card,
    ...(Platform.OS === "web" ? { boxShadow: "0px 1px 8px rgba(0,0,0,0.08)" } : { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 2 }),
  },
  adviceSectionTitle: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 12 },
  adviceItem: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 8 },
  adviceText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, flex: 1, lineHeight: 20 },

  summaryResultCard: {
    marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 16,
    backgroundColor: "rgba(255,107,53,0.06)", borderWidth: 1, borderColor: "rgba(255,107,53,0.15)",
  },
  summaryResultText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text, lineHeight: 22 },

  actionBtnRow: { flexDirection: "row", marginHorizontal: 16, gap: 10, marginBottom: 16 },
  saveBtn: {
    flex: 2, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    paddingVertical: 14, borderRadius: 14, backgroundColor: Colors.primary,
  },
  saveBtnText: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.white },
  retryBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: 14, borderRadius: 14, borderWidth: 1.5, borderColor: Colors.accent,
  },
  retryBtnText: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.accent },

  historySection: {
    marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card,
    ...(Platform.OS === "web" ? { boxShadow: "0px 1px 8px rgba(0,0,0,0.08)" } : { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 2 }),
  },
  historyTitle: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 12 },
  historyItem: {
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.cardBorder,
  },
  historyItemHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  historyMealType: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text, flex: 1 },
  historyCalories: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.accent },
  historyNutrients: { flexDirection: "row", gap: 12, marginTop: 4, paddingLeft: 26 },
  historyNutrient: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted },

  durationCard: {
    flexDirection: "row", alignItems: "center", gap: 10,
    marginHorizontal: 16, marginBottom: 12, padding: 12, borderRadius: 12,
    backgroundColor: Colors.card,
    ...(Platform.OS === "web" ? { boxShadow: "0px 1px 6px rgba(0,0,0,0.06)" } : { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 1 }),
  },
  durationTitle: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textMuted },
  durationValue: { fontSize: 16, fontFamily: "Pretendard-Medium" },
  durationHint: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary },

  eatingSpeedCard: {
    marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card,
    ...(Platform.OS === "web" ? { boxShadow: "0px 1px 8px rgba(0,0,0,0.08)" } : { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 2 }),
  },
  eatingSpeedHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  eatingSpeedTitle: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text, flex: 1 },
  speedBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  speedBadgeText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.white },
  eatingSpeedDuration: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary, marginBottom: 8 },
  eatingSpeedAdvice: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.text, lineHeight: 20, marginBottom: 8 },
  healthRisksWrap: { marginBottom: 8 },
  healthRiskItem: { flexDirection: "row", alignItems: "flex-start", gap: 6, marginBottom: 4 },
  healthRiskText: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.danger, flex: 1, lineHeight: 18 },
  speedTipsWrap: {},
  speedTipItem: { flexDirection: "row", alignItems: "flex-start", gap: 6, marginBottom: 4 },
  speedTipText: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.success, flex: 1, lineHeight: 18 },

  tabBar: {
    flexDirection: "row", marginHorizontal: 16, marginBottom: 12, borderRadius: 14,
    backgroundColor: Colors.card, padding: 4,
    ...(Platform.OS === "web" ? { boxShadow: "0px 1px 6px rgba(0,0,0,0.06)" } : { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 1 }),
  },
  tabBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, paddingVertical: 8, borderRadius: 10,
  },
  tabBtnActive: { backgroundColor: Colors.primary },
  tabBtnText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.textMuted },
  tabBtnTextActive: { color: Colors.accent },

  guideContainer: { marginHorizontal: 16, marginBottom: 16 },
  guideCta: {
    padding: 24, borderRadius: 20, alignItems: "center", gap: 12,
    backgroundColor: Colors.card,
    ...(Platform.OS === "web" ? { boxShadow: "0px 2px 12px rgba(0,0,0,0.08)" } : { shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 3 }),
  },
  guideCtaTitle: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text, textAlign: "center" },
  guideCtaDesc: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, textAlign: "center", lineHeight: 22 },
  guideCtaBtn: {
    flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 14,
    paddingHorizontal: 28, borderRadius: 14, backgroundColor: Colors.accent,
    marginTop: 4,
  },
  guideCtaBtnText: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.white },
  guideLoadingText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 8 },

  guideCard: {
    padding: 20, borderRadius: 20, backgroundColor: Colors.card, marginBottom: 12,
    ...(Platform.OS === "web" ? { boxShadow: "0px 2px 12px rgba(0,0,0,0.08)" } : { shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 3 }),
  },
  guideCardHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  guideCardTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text, flex: 1 },
  guideOverallText: { fontSize: 15, fontFamily: "Pretendard-Regular", color: Colors.text, lineHeight: 24 },
  guideSectionLabel: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textMuted, marginBottom: 6, marginTop: 4 },
  guideMacroRow: { flexDirection: "row", gap: 10, marginBottom: 4 },
  guideMacroPill: {
    flex: 1, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, alignItems: "center",
    backgroundColor: Colors.primaryLight,
  },
  guideMacroValue: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text },
  guideMacroLabel: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 2 },
  guideMealRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Colors.cardBorder },
  guideMealName: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text, marginBottom: 3 },
  guideMealItems: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 19 },
  guideMealCal: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.accent, marginTop: 2 },
  guideTipItem: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 6 },
  guideTipText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1, lineHeight: 20 },
  guideRegenBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    paddingVertical: 12, borderRadius: 12, backgroundColor: Colors.primaryLight, marginTop: 4,
  },
  guideRegenText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.accent },
});
