import { Ionicons, MaterialCommunityIcons } from "@/lib/icons";
import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Image,
  Alert,
  ActivityIndicator,
  Platform,
  Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navGoBack } from "@/src/navigation/navigationRef";
import * as ImagePicker from "@/lib/image-picker";
import { readFileAsBase64 } from "@/lib/fs";
import { useQuery, useMutation } from "@tanstack/react-query";
import Colors, { iosShadow, gradeColors } from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient, getQueryFn } from "@/lib/query-client";
import { t } from "@/lib/i18n";

type Tab = "photos" | "predict" | "style";
type PredictMonths = 1 | 3 | 6;

export default function MyBodyStyleScreen() {
  const insets = useSafeAreaInsets();
  const { user, updateProfile } = useAuth();

  const [activeTab, setActiveTab] = useState<Tab>("photos");
  const [savingPhoto, setSavingPhoto] = useState<"profile" | "body" | null>(null);
  const [selectedMonths, setSelectedMonths] = useState<PredictMonths>(3);
  const [prediction, setPrediction] = useState<any>(null);
  const [predicting, setPredicting] = useState(false);
  const [styleResult, setStyleResult] = useState<any>(null);
  const [loadingStyle, setLoadingStyle] = useState(false);

  const { data: analysisRecords } = useQuery<{ success: boolean; records: any[] }>({
    queryKey: ["/api/analysis-records"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!user,
  });
  const latestBodyAnalysis = analysisRecords?.records?.find(
    (r: any) => r.analysis_type === "body" || r.analysisType === "body"
  );

  const toBase64 = async (uri: string): Promise<string> => {
    if (Platform.OS === "web") {
      const res = await fetch(uri);
      const blob = await res.blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const b64 = (reader.result as string).split(",")[1];
          resolve(b64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }
    if (uri.startsWith("data:")) return uri.split(",")[1];
    const b64 = await readFileAsBase64(uri);
    return b64;
  };

  const pickImage = async (type: "profile" | "body", source: "camera" | "gallery") => {
    try {
      let result: ImagePicker.ImagePickerResult;
      const opts: ImagePicker.ImagePickerOptions = {
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.7,
        aspect: type === "profile" ? [1, 1] : [3, 4],
        exif: false,
      };

      if (source === "camera" && Platform.OS !== "web") {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== "granted") {
          Alert.alert(t("body.alert.cameraPermissionTitle"), t("body.alert.cameraPermissionMsg"));
          return;
        }
        result = await ImagePicker.launchCameraAsync(opts);
      } else {
        result = await ImagePicker.launchImageLibraryAsync(opts);
      }

      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];
      setSavingPhoto(type);
      try {
        const b64 = await toBase64(asset.uri);
        const dataUri = `data:image/jpeg;base64,${b64}`;
        if (type === "profile") {
          await updateProfile({ profileImage: dataUri });
        } else {
          await updateProfile({ bodyImage: dataUri });
        }
        queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      } catch (err) {
        Alert.alert(t("body.alert.saveFailTitle"), t("body.alert.saveFailMsg"));
      } finally {
        setSavingPhoto(null);
      }
    } catch (e) {
      setSavingPhoto(null);
      Alert.alert(t("body.alert.error"), t("body.alert.photoLoadError"));
    }
  };

  const runBodyPrediction = async () => {
    if (!user?.bodyImage) {
      Alert.alert(t("body.alert.bodyPhotoNeededTitle"), t("body.alert.bodyPhotoNeededMsg"));
      setActiveTab("photos");
      return;
    }
    setPredicting(true);
    setPrediction(null);
    try {
      const bodyBase64 = user.bodyImage.includes("base64,")
        ? user.bodyImage.split(",")[1]
        : user.bodyImage;
      const res = await apiRequest("POST", "/api/ai/predict-body", {
        bodyImage: bodyBase64,
        months: selectedMonths,
      });
      const data = await res.json();
      if (data.success) {
        setPrediction(data.prediction);
      } else {
        Alert.alert(t("body.alert.predictFailTitle"), data.message || t("body.alert.predictFailMsg"));
      }
    } catch {
      Alert.alert(t("body.alert.error"), t("body.alert.predictError"));
    } finally {
      setPredicting(false);
    }
  };

  const runStyleRecommendation = async () => {
    setLoadingStyle(true);
    setStyleResult(null);
    try {
      const bodyAnalysisData = latestBodyAnalysis?.data || latestBodyAnalysis?.analysis_data || null;
      const res = await apiRequest("POST", "/api/ai/style-recommendation", {
        bodyAnalysis: bodyAnalysisData,
        bodyType: bodyAnalysisData?.bodyType || bodyAnalysisData?.body_type || null,
      });
      const data = await res.json();
      if (data.success) {
        setStyleResult(data.recommendation);
      } else {
        Alert.alert(t("body.alert.styleFailTitle"), data.message || t("body.alert.styleFailMsg"));
      }
    } catch {
      Alert.alert(t("body.alert.error"), t("body.alert.styleError"));
    } finally {
      setLoadingStyle(false);
    }
  };

  const openShoppingLink = (keyword: string) => {
    const encoded = encodeURIComponent(keyword);
    const url = `https://search.shopping.naver.com/search/all?query=${encoded}`;
    Linking.openURL(url);
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <Pressable onPress={() => navGoBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{t("body.title")}</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.tabBar}>
        {(["photos", "predict", "style"] as Tab[]).map((tab) => {
          const labels: Record<Tab, string> = {
            photos: t("body.tabs.photos"),
            predict: t("body.tabs.predict"),
            style: t("body.tabs.style"),
          };
          return (
            <Pressable
              key={tab}
              style={[styles.tab, activeTab === tab && styles.tabActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                {labels[tab]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 60 }}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === "photos" && (
          <PhotosTab
            user={user}
            savingPhoto={savingPhoto}
            onPickImage={pickImage}
          />
        )}

        {activeTab === "predict" && (
          <PredictTab
            selectedMonths={selectedMonths}
            setSelectedMonths={setSelectedMonths}
            predicting={predicting}
            prediction={prediction}
            onPredict={runBodyPrediction}
            hasBodyPhoto={!!user?.bodyImage}
          />
        )}

        {activeTab === "style" && (
          <StyleTab
            loading={loadingStyle}
            result={styleResult}
            onRecommend={runStyleRecommendation}
            hasBodyAnalysis={!!latestBodyAnalysis}
            onShoppingLink={openShoppingLink}
          />
        )}
      </ScrollView>
    </View>
  );
}

function PhotosTab({ user, savingPhoto, onPickImage }: {
  user: any;
  savingPhoto: "profile" | "body" | null;
  onPickImage: (type: "profile" | "body", source: "camera" | "gallery") => void;
}) {
  return (
    <View style={{ gap: 16, paddingTop: 16 }}>
      <View style={[styles.card, iosShadow]}>
        <Text style={styles.cardTitle}>{t("body.photos.profileTitle")}</Text>
        <Text style={styles.cardSubtitle}>{t("body.photos.profileSubtitle")}</Text>
        <View style={styles.photoRow}>
          <View style={styles.photoPreviewBox}>
            {user?.profileImage ? (
              <Image source={{ uri: user.profileImage }} style={styles.profilePreview} />
            ) : (
              <View style={styles.photoPlaceholder}>
                <Ionicons name="person" size={40} color={Colors.textMuted} />
                <Text style={styles.placeholderText}>{t("body.photos.unregistered")}</Text>
              </View>
            )}
          </View>
          <View style={styles.photoActions}>
            {savingPhoto === "profile" ? (
              <ActivityIndicator color={Colors.primary} />
            ) : (
              <>
                {Platform.OS !== "web" && (
                  <Pressable style={styles.photoBtn} onPress={() => onPickImage("profile", "camera")}>
                    <Ionicons name="camera" size={20} color={Colors.primary} />
                    <Text style={styles.photoBtnText}>{t("body.photos.camera")}</Text>
                  </Pressable>
                )}
                <Pressable style={styles.photoBtn} onPress={() => onPickImage("profile", "gallery")}>
                  <Ionicons name="image" size={20} color={Colors.primary} />
                  <Text style={styles.photoBtnText}>{t("body.photos.gallery")}</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </View>

      <View style={[styles.card, iosShadow]}>
        <Text style={styles.cardTitle}>{t("body.photos.bodyTitle")}</Text>
        <Text style={styles.cardSubtitle}>{t("body.photos.bodySubtitle")}</Text>
        <View style={styles.photoRow}>
          <View style={styles.photoPreviewBox}>
            {user?.bodyImage ? (
              <Image source={{ uri: user.bodyImage }} style={styles.bodyPreview} />
            ) : (
              <View style={[styles.photoPlaceholder, { height: 160 }]}>
                <MaterialCommunityIcons name="human" size={44} color={Colors.textMuted} />
                <Text style={styles.placeholderText}>{t("body.photos.unregistered")}</Text>
              </View>
            )}
          </View>
          <View style={styles.photoActions}>
            {savingPhoto === "body" ? (
              <ActivityIndicator color={Colors.primary} />
            ) : (
              <>
                {Platform.OS !== "web" && (
                  <Pressable style={styles.photoBtn} onPress={() => onPickImage("body", "camera")}>
                    <Ionicons name="camera" size={20} color={Colors.primary} />
                    <Text style={styles.photoBtnText}>{t("body.photos.camera")}</Text>
                  </Pressable>
                )}
                <Pressable style={styles.photoBtn} onPress={() => onPickImage("body", "gallery")}>
                  <Ionicons name="image" size={20} color={Colors.primary} />
                  <Text style={styles.photoBtnText}>{t("body.photos.gallery")}</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </View>

      <View style={[styles.tipCard]}>
        <Ionicons name="information-circle" size={18} color={Colors.info} />
        <Text style={styles.tipText}>
          {t("body.photos.tip")}
        </Text>
      </View>
    </View>
  );
}

function PredictTab({ selectedMonths, setSelectedMonths, predicting, prediction, onPredict, hasBodyPhoto }: {
  selectedMonths: PredictMonths;
  setSelectedMonths: (m: PredictMonths) => void;
  predicting: boolean;
  prediction: any;
  onPredict: () => void;
  hasBodyPhoto: boolean;
}) {
  return (
    <View style={{ gap: 16, paddingTop: 16 }}>
      {!hasBodyPhoto && (
        <View style={[styles.warnCard]}>
          <Ionicons name="warning" size={18} color={Colors.warning} />
          <Text style={styles.warnText}>{t("body.predict.noBodyPhoto")}</Text>
        </View>
      )}

      <View style={[styles.card, iosShadow]}>
        <Text style={styles.cardTitle}>{t("body.predict.periodTitle")}</Text>
        <View style={styles.monthsRow}>
          {([1, 3, 6] as PredictMonths[]).map((m) => (
            <Pressable
              key={m}
              style={[styles.monthBtn, selectedMonths === m && styles.monthBtnActive]}
              onPress={() => setSelectedMonths(m)}
            >
              <Text style={[styles.monthBtnText, selectedMonths === m && styles.monthBtnTextActive]}>
                {t("body.predict.monthsLater", { count: m })}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          style={[styles.actionBtn, (!hasBodyPhoto || predicting) && styles.actionBtnDisabled]}
          onPress={onPredict}
          disabled={!hasBodyPhoto || predicting}
        >
          {predicting ? (
            <ActivityIndicator color={Colors.white} size="small" />
          ) : (
            <>
              <MaterialCommunityIcons name="crystal-ball" size={18} color={Colors.white} />
              <Text style={styles.actionBtnText}>{t("body.predict.startBtn")}</Text>
            </>
          )}
        </Pressable>
        {predicting && (
          <Text style={styles.loadingHint}>{t("body.predict.loadingHint")}</Text>
        )}
      </View>

      {prediction && <PredictionResult prediction={prediction} months={selectedMonths} />}
    </View>
  );
}

function PredictionResult({ prediction, months }: { prediction: any; months: number }) {
  return (
    <View style={{ gap: 12 }}>
      <View style={[styles.card, iosShadow]}>
        <View style={styles.resultHeader}>
          <MaterialCommunityIcons name="crystal-ball" size={22} color={Colors.info} />
          <Text style={styles.resultTitle}>{t("body.predict.resultTitle", { count: months })}</Text>
          <View style={[styles.confidenceBadge]}>
            <Text style={styles.confidenceText}>{t("body.predict.confidence", { score: prediction.confidenceScore ?? 70 })}</Text>
          </View>
        </View>
        <Text style={styles.currentAssessment}>{prediction.currentAssessment}</Text>
      </View>

      <View style={[styles.card, iosShadow]}>
        <Text style={styles.sectionLabel}>{t("body.predict.changesTitle")}</Text>
        {[
          { key: "upperBody", label: t("body.predict.upperBody"), icon: "human-handsup" },
          { key: "core", label: t("body.predict.core"), icon: "circle-half-full" },
          { key: "lowerBody", label: t("body.predict.lowerBody"), icon: "human" },
        ].map(({ key, label, icon }) =>
          prediction.predictedChanges?.[key] ? (
            <View key={key} style={styles.changeRow}>
              <MaterialCommunityIcons name={icon as any} size={20} color={Colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.changeLabel}>{label}</Text>
                <Text style={styles.changeText}>{prediction.predictedChanges[key]}</Text>
              </View>
            </View>
          ) : null
        )}
        {prediction.predictedChanges?.overall && (
          <View style={styles.overallBox}>
            <Text style={styles.changeLabel}>{t("body.predict.overall")}</Text>
            <Text style={styles.changeText}>{prediction.predictedChanges.overall}</Text>
          </View>
        )}
      </View>

      {prediction.muscleGrowthAreas?.length > 0 && (
        <View style={[styles.card, iosShadow]}>
          <Text style={styles.sectionLabel}>{t("body.predict.muscleGrowthTitle")}</Text>
          <View style={styles.tagRow}>
            {prediction.muscleGrowthAreas.map((a: string, i: number) => (
              <View key={i} style={[styles.tag, { backgroundColor: "rgba(52,199,89,0.12)" }]}>
                <Text style={[styles.tagText, { color: Colors.success }]}>{a}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {prediction.fatReductionAreas?.length > 0 && (
        <View style={[styles.card, iosShadow]}>
          <Text style={styles.sectionLabel}>{t("body.predict.fatReductionTitle")}</Text>
          <View style={styles.tagRow}>
            {prediction.fatReductionAreas.map((a: string, i: number) => (
              <View key={i} style={[styles.tag, { backgroundColor: "rgba(255,149,0,0.12)" }]}>
                <Text style={[styles.tagText, { color: Colors.warning }]}>{a}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {prediction.posturalImprovements && (
        <View style={[styles.card, iosShadow]}>
          <Text style={styles.sectionLabel}>{t("body.predict.posturalTitle")}</Text>
          <Text style={styles.changeText}>{prediction.posturalImprovements}</Text>
        </View>
      )}

      {prediction.recommendations?.length > 0 && (
        <View style={[styles.card, iosShadow]}>
          <Text style={styles.sectionLabel}>{t("body.predict.recommendationsTitle")}</Text>
          {prediction.recommendations.map((r: string, i: number) => (
            <View key={i} style={styles.recRow}>
              <View style={styles.recDot} />
              <Text style={styles.recText}>{r}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function StyleTab({ loading, result, onRecommend, hasBodyAnalysis, onShoppingLink }: {
  loading: boolean;
  result: any;
  onRecommend: () => void;
  hasBodyAnalysis: boolean;
  onShoppingLink: (keyword: string) => void;
}) {
  return (
    <View style={{ gap: 16, paddingTop: 16 }}>
      {!hasBodyAnalysis && (
        <View style={styles.warnCard}>
          <Ionicons name="information-circle" size={18} color={Colors.info} />
          <Text style={styles.warnText}>
            {t("body.style.noBodyAnalysis")}
          </Text>
        </View>
      )}

      <View style={[styles.card, iosShadow]}>
        <View style={styles.resultHeader}>
          <MaterialCommunityIcons name="hanger" size={22} color={Colors.accent} />
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{t("body.style.cardTitle")}</Text>
            <Text style={styles.cardSubtitle}>{t("body.style.cardSubtitle")}</Text>
          </View>
        </View>
        <Pressable
          style={[styles.actionBtn, { backgroundColor: Colors.accent }, loading && styles.actionBtnDisabled]}
          onPress={onRecommend}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={Colors.white} size="small" />
          ) : (
            <>
              <MaterialCommunityIcons name="auto-fix" size={18} color={Colors.white} />
              <Text style={styles.actionBtnText}>{t("body.style.analyzeBtn")}</Text>
            </>
          )}
        </Pressable>
        {loading && (
          <Text style={styles.loadingHint}>{t("body.style.loadingHint")}</Text>
        )}
      </View>

      {result && <StyleResult result={result} onShoppingLink={onShoppingLink} />}
    </View>
  );
}

function StyleResult({ result, onShoppingLink }: { result: any; onShoppingLink: (k: string) => void }) {
  return (
    <View style={{ gap: 12 }}>
      {result.bodyTypeDescription && (
        <View style={[styles.card, iosShadow]}>
          <View style={styles.bodyTypeHeader}>
            <MaterialCommunityIcons name="human" size={32} color={Colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.bodyTypeLabel}>{t("body.style.bodyTypeLabel")}</Text>
              <Text style={styles.bodyTypeValue}>{result.bodyTypeDescription}</Text>
            </View>
          </View>
        </View>
      )}

      {result.styleGuide?.recommended?.length > 0 && (
        <View style={[styles.card, iosShadow]}>
          <View style={styles.guideHeader}>
            <Ionicons name="checkmark-circle" size={18} color={Colors.success} />
            <Text style={styles.sectionLabel}>{t("body.style.recommendedTitle")}</Text>
          </View>
          {result.styleGuide.recommended.map((item: string, i: number) => (
            <View key={i} style={styles.guideRow}>
              <View style={[styles.guideDot, { backgroundColor: Colors.success }]} />
              <Text style={styles.guideText}>{item}</Text>
            </View>
          ))}
        </View>
      )}

      {result.styleGuide?.avoid?.length > 0 && (
        <View style={[styles.card, iosShadow]}>
          <View style={styles.guideHeader}>
            <Ionicons name="close-circle" size={18} color={Colors.danger} />
            <Text style={styles.sectionLabel}>{t("body.style.avoidTitle")}</Text>
          </View>
          {result.styleGuide.avoid.map((item: string, i: number) => (
            <View key={i} style={styles.guideRow}>
              <View style={[styles.guideDot, { backgroundColor: Colors.danger }]} />
              <Text style={styles.guideText}>{item}</Text>
            </View>
          ))}
        </View>
      )}

      {(result.styleGuide?.colors?.length > 0 || result.styleGuide?.patterns?.length > 0) && (
        <View style={[styles.card, iosShadow]}>
          <Text style={styles.sectionLabel}>{t("body.style.colorPatternTitle")}</Text>
          {result.styleGuide?.colors?.length > 0 && (
            <View style={{ marginBottom: 8 }}>
              <Text style={styles.subLabel}>{t("body.style.colorLabel")}</Text>
              <View style={styles.tagRow}>
                {result.styleGuide.colors.map((c: string, i: number) => (
                  <View key={i} style={[styles.tag, { backgroundColor: "rgba(0,122,255,0.10)" }]}>
                    <Text style={[styles.tagText, { color: Colors.info }]}>{c}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
          {result.styleGuide?.patterns?.length > 0 && (
            <View>
              <Text style={styles.subLabel}>{t("body.style.patternLabel")}</Text>
              <View style={styles.tagRow}>
                {result.styleGuide.patterns.map((p: string, i: number) => (
                  <View key={i} style={[styles.tag, { backgroundColor: "rgba(175,82,222,0.10)" }]}>
                    <Text style={[styles.tagText, { color: "#AF52DE" }]}>{p}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>
      )}

      {result.outfits?.length > 0 && (
        <View style={[styles.card, iosShadow]}>
          <Text style={styles.sectionLabel}>{t("body.style.outfitTitle")}</Text>
          {result.outfits.map((outfit: any, i: number) => (
            <View key={i} style={styles.outfitCard}>
              <View style={styles.outfitHeader}>
                <MaterialCommunityIcons name="tshirt-crew" size={18} color={Colors.accent} />
                <Text style={styles.outfitName}>{outfit.name}</Text>
              </View>
              <Text style={styles.outfitDesc}>{outfit.description}</Text>
              {outfit.items?.length > 0 && (
                <View style={styles.itemsRow}>
                  {outfit.items.map((item: any, j: number) => (
                    <Pressable
                      key={j}
                      style={styles.shopBtn}
                      onPress={() => onShoppingLink(item.keyword)}
                    >
                      <Ionicons name="bag-handle" size={13} color={Colors.white} />
                      <Text style={styles.shopBtnText}>{item.label}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          ))}
          <Text style={styles.naverNote}>
            <Ionicons name="open-outline" size={12} color={Colors.textMuted} />{t("body.style.naverNote")}
          </Text>
        </View>
      )}

      {result.tips?.length > 0 && (
        <View style={[styles.card, iosShadow]}>
          <Text style={styles.sectionLabel}>{t("body.style.tipsTitle")}</Text>
          {result.tips.map((tip: string, i: number) => (
            <View key={i} style={styles.recRow}>
              <MaterialCommunityIcons name="star-four-points" size={14} color={Colors.warning} />
              <Text style={styles.recText}>{tip}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: Colors.primary,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "600" as const, color: Colors.white },

  tabBar: {
    flexDirection: "row",
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingBottom: 0,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderBottomWidth: 3,
    borderBottomColor: "transparent",
  },
  tabActive: { borderBottomColor: Colors.accent },
  tabText: { fontSize: 13, fontWeight: "500" as const, color: "rgba(255,255,255,0.55)" },
  tabTextActive: { color: Colors.white, fontWeight: "700" as const },

  content: { flex: 1 },

  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: "600" as const, color: Colors.text },
  cardSubtitle: { fontSize: 13, color: Colors.textMuted, marginTop: -4 },

  photoRow: { flexDirection: "row", gap: 16, alignItems: "flex-start" },
  photoPreviewBox: { flex: 1 },
  profilePreview: { width: "100%", aspectRatio: 1, borderRadius: 12, backgroundColor: Colors.systemGray5 },
  bodyPreview: { width: "100%", aspectRatio: 3 / 4, borderRadius: 12, backgroundColor: Colors.systemGray5 },
  photoPlaceholder: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: Colors.systemGray6,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  placeholderText: { fontSize: 12, color: Colors.textMuted },
  photoActions: { gap: 10, justifyContent: "center", paddingTop: 4 },
  photoBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: Colors.systemGray6,
    borderRadius: 10,
  },
  photoBtnText: { fontSize: 13, fontWeight: "500" as const, color: Colors.primary },

  tipCard: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
    backgroundColor: "rgba(0,122,255,0.08)",
    borderRadius: 12,
    padding: 12,
  },
  tipText: { fontSize: 12, color: Colors.info, flex: 1, lineHeight: 18 },
  warnCard: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
    backgroundColor: "rgba(255,149,0,0.10)",
    borderRadius: 12,
    padding: 12,
  },
  warnText: { fontSize: 12, color: Colors.warning, flex: 1, lineHeight: 18 },

  monthsRow: { flexDirection: "row", gap: 10 },
  monthBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.systemGray6,
    alignItems: "center",
  },
  monthBtnActive: { backgroundColor: Colors.primary },
  monthBtnText: { fontSize: 14, fontWeight: "500" as const, color: Colors.textSecondary },
  monthBtnTextActive: { color: Colors.white, fontWeight: "700" as const },

  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 13,
    marginTop: 4,
  },
  actionBtnDisabled: { opacity: 0.5 },
  actionBtnText: { fontSize: 15, fontWeight: "600" as const, color: Colors.white },
  loadingHint: { fontSize: 12, color: Colors.textMuted, textAlign: "center", marginTop: 4 },

  resultHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  resultTitle: { flex: 1, fontSize: 16, fontWeight: "600" as const, color: Colors.text },
  confidenceBadge: {
    backgroundColor: "rgba(0,122,255,0.10)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  confidenceText: { fontSize: 11, fontWeight: "600" as const, color: Colors.info },
  currentAssessment: { fontSize: 14, color: Colors.textSecondary, lineHeight: 20 },
  sectionLabel: { fontSize: 15, fontWeight: "600" as const, color: Colors.text, marginBottom: 4 },
  subLabel: { fontSize: 12, color: Colors.textMuted, marginBottom: 6 },
  changeRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.separator,
  },
  changeLabel: { fontSize: 12, fontWeight: "600" as const, color: Colors.textMuted, marginBottom: 2 },
  changeText: { fontSize: 14, color: Colors.textSecondary, lineHeight: 20 },
  overallBox: {
    backgroundColor: Colors.systemGray6,
    borderRadius: 10,
    padding: 12,
    marginTop: 4,
  },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  tagText: { fontSize: 13, fontWeight: "500" as const },
  recRow: { flexDirection: "row", gap: 10, alignItems: "flex-start", paddingVertical: 5 },
  recDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.primary, marginTop: 6 },
  recText: { fontSize: 13, color: Colors.textSecondary, flex: 1, lineHeight: 19 },

  bodyTypeHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  bodyTypeLabel: { fontSize: 12, color: Colors.textMuted, marginBottom: 2 },
  bodyTypeValue: { fontSize: 14, color: Colors.text, lineHeight: 20 },
  guideHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  guideRow: { flexDirection: "row", gap: 10, alignItems: "flex-start", paddingVertical: 4 },
  guideDot: { width: 6, height: 6, borderRadius: 3, marginTop: 6 },
  guideText: { fontSize: 13, color: Colors.textSecondary, flex: 1, lineHeight: 19 },

  outfitCard: {
    backgroundColor: Colors.systemGray6,
    borderRadius: 12,
    padding: 12,
    gap: 6,
    marginBottom: 8,
  },
  outfitHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  outfitName: { fontSize: 14, fontWeight: "600" as const, color: Colors.text },
  outfitDesc: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },
  itemsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  shopBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  shopBtnText: { fontSize: 12, fontWeight: "600" as const, color: Colors.white },
  naverNote: { fontSize: 11, color: Colors.textMuted, textAlign: "center", marginTop: 4 },
});
