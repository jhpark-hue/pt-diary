import { Ionicons, MaterialCommunityIcons } from "@/lib/icons";
import React, { useState, useEffect } from "react";
import {
  StyleSheet, Text, View, ScrollView, Pressable, Platform,
  ActivityIndicator, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navGoBack } from "@/src/navigation/navigationRef";
import Svg, { Circle } from "react-native-svg";
import Animated, { useSharedValue, useAnimatedProps, withTiming, Easing } from "react-native-reanimated";
import Colors from "@/constants/colors";
import { apiRequest } from "@/lib/query-client";
import { getPTLessons, getPersonalExercises, getConditionChecks } from "@/lib/storage";
import ParallaxBackground from "@/components/ParallaxBackground";
import { t, isEnglish } from "@/lib/i18n";
import type { StateVectorResult } from "@/types/analysis";

/** Translate a stored/AI-returned Korean value for display only (falls back to original). */
function tv(namespace: string, value: string | null | undefined): string {
  if (!value) return value ?? "";
  if (!isEnglish) return value;
  return t(`${namespace}.${value}`, { defaultValue: value });
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const GRADE_COLORS: Record<string, string> = {
  S: "#8B5CF6", A: "#22C55E", B: "#3B82F6", C: "#F59E0B", D: "#EF4444", F: "#991B1B",
};

const GAUGE_SIZE = 140;
const GAUGE_STROKE = 10;
const GAUGE_RADIUS = (GAUGE_SIZE - GAUGE_STROKE) / 2;
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;

function CircularGauge({ score, grade, color }: { score: number; grade: string; color: string }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(Math.min(score, 100) / 100, {
      duration: 1200,
      easing: Easing.out(Easing.cubic),
    });
  }, [score]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: GAUGE_CIRCUMFERENCE * (1 - progress.value),
  }));

  return (
    <View style={s.gaugeContainer}>
      <Svg width={GAUGE_SIZE} height={GAUGE_SIZE} viewBox={`0 0 ${GAUGE_SIZE} ${GAUGE_SIZE}`}>
        <Circle
          cx={GAUGE_SIZE / 2}
          cy={GAUGE_SIZE / 2}
          r={GAUGE_RADIUS}
          stroke={Colors.systemGray5}
          strokeWidth={GAUGE_STROKE}
          fill="none"
        />
        <AnimatedCircle
          cx={GAUGE_SIZE / 2}
          cy={GAUGE_SIZE / 2}
          r={GAUGE_RADIUS}
          stroke={color}
          strokeWidth={GAUGE_STROKE}
          fill="none"
          strokeDasharray={`${GAUGE_CIRCUMFERENCE}`}
          animatedProps={animatedProps}
          strokeLinecap="round"
          rotation="-90"
          origin={`${GAUGE_SIZE / 2}, ${GAUGE_SIZE / 2}`}
        />
      </Svg>
      <View style={s.gaugeCenter}>
        <Text style={[s.gaugeGrade, { color }]}>{grade}</Text>
        <Text style={s.gaugeScore}>{t("analysis.fitness.scoreUnit", { score })}</Text>
      </View>
    </View>
  );
}

const DAYS_EN = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

function ScoreBar({ label, score, color }: { label: string; score: number; color?: string }) {
  const barColor = color || (score >= 80 ? Colors.success : score >= 60 ? Colors.info : score >= 40 ? Colors.warning : Colors.danger);
  return (
    <View style={s.scoreBarRow}>
      <Text style={s.scoreBarLabel}>{label}</Text>
      <View style={s.scoreBarTrack}>
        <View style={[s.scoreBarFill, { width: `${Math.min(score, 100)}%`, backgroundColor: barColor }]} />
      </View>
      <Text style={[s.scoreBarValue, { color: barColor }]}>{score}</Text>
    </View>
  );
}

function RadarSection({ breakdown }: { breakdown: Record<string, number> }) {
  const labels: Record<string, string> = {
    bodyShape: t("analysis.fitness.radarBodyShape"),
    posture: t("analysis.fitness.radarPosture"),
    fitness: t("analysis.fitness.radarFitness"),
    condition: t("analysis.fitness.radarCondition"),
    balance: t("analysis.fitness.radarBalance"),
  };
  return (
    <View style={s.radarSection}>
      {Object.entries(breakdown).map(([key, val]) => (
        <ScoreBar key={key} label={labels[key] || key} score={val as number} />
      ))}
    </View>
  );
}

export default function FitnessStateScreen() {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<StateVectorResult | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "weekly" | "correction" | "prediction">("overview");
  const [dataAvailability, setDataAvailability] = useState<Record<string, boolean>>({});

  const analyzeState = async () => {
    setLoading(true);
    try {
      const [ptLessons, personalExercises, conditionData] = await Promise.all([
        getPTLessons(), getPersonalExercises(), getConditionChecks(),
      ]);
      const res = await apiRequest("POST", "/api/ai/fitness-state-vector", {
        exerciseHistory: { ptLessons: ptLessons.slice(0, 10), personalExercises: personalExercises.slice(0, 10) },
        conditionData: conditionData.slice(0, 7),
      });
      const data = await res.json();
      if (data.success) {
        setResult(data.stateVector);
        setDataAvailability(data.dataAvailability || {});
      } else {
        Alert.alert(t("analysis.fitness.alertErrorTitle"), data.message || t("analysis.fitness.analysisFailed"));
      }
    } catch (err: any) {
      Alert.alert(t("analysis.fitness.alertErrorTitle"), t("analysis.fitness.serverFailed"));
    } finally {
      setLoading(false);
    }
  };

  const gradeColor = result ? (GRADE_COLORS[result.compositeScore.grade] || Colors.textSecondary) : Colors.textSecondary;

  const topInset = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={s.container}>
      <ParallaxBackground />

      <View style={[s.header, { paddingTop: topInset + 8 }]}>
        <Pressable onPress={() => navGoBack()} hitSlop={12}>
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </Pressable>
        <Text style={s.headerTitle}>{t("analysis.fitness.screenTitle")}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={s.body} contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {!result && !loading && (
          <View style={s.introSection}>
            <View style={s.introIconWrap}>
              <MaterialCommunityIcons name="brain" size={40} color="#D4AF37" />
            </View>
            <Text style={s.introTitle}>{t("analysis.fitness.introTitle")}</Text>
            <Text style={s.introDesc}>
              {t("analysis.fitness.introDesc")}
            </Text>

            <View style={s.dataCheckSection}>
              <Text style={s.dataCheckTitle}>{t("analysis.fitness.dataCheckTitle")}</Text>
              <DataCheckItem label={t("analysis.fitness.dataBodyAnalysis")} icon="body" done={dataAvailability.bodyAnalysis} />
              <DataCheckItem label={t("analysis.fitness.dataPostureAnalysis")} icon="videocam" done={dataAvailability.postureAnalysis} />
              <DataCheckItem label={t("analysis.fitness.dataExerciseHistory")} icon="barbell" done={dataAvailability.exerciseHistory} />
              <DataCheckItem label={t("analysis.fitness.dataConditionCheck")} icon="heart" done={dataAvailability.conditionData} />
              <DataCheckItem label={t("analysis.fitness.dataTrainerLinked")} icon="people" done={dataAvailability.trainerLinked} />
              <Text style={s.dataCheckNote}>
                {t("analysis.fitness.dataCheckNote")}
              </Text>
            </View>

            <Pressable style={s.analyzeBtn} onPress={analyzeState}>
              <MaterialCommunityIcons name="chart-timeline-variant-shimmer" size={20} color={Colors.white} />
              <Text style={s.analyzeBtnText}>{t("analysis.fitness.startAnalysis")}</Text>
            </Pressable>
          </View>
        )}

        {loading && (
          <View style={s.loadingSection}>
            <ActivityIndicator size="large" color="#D4AF37" />
            <Text style={s.loadingText}>{t("analysis.fitness.loading")}</Text>
            <Text style={s.loadingSubText}>{t("analysis.fitness.loadingSub")}</Text>
          </View>
        )}

        {result && !loading && (
          <>
            <View style={s.gradeCard}>
              <CircularGauge
                score={result.compositeScore.total}
                grade={result.compositeScore.grade}
                color={gradeColor}
              />
              <Text style={s.summaryText}>{result.summary}</Text>
            </View>

            <View style={s.tabRow}>
              {([
                { key: "overview", label: t("analysis.fitness.tabOverview"), icon: "chart-box-outline" },
                { key: "weekly", label: t("analysis.fitness.tabWeekly"), icon: "calendar" },
                { key: "correction", label: t("analysis.fitness.tabCorrection"), icon: "fitness" },
                { key: "prediction", label: t("analysis.fitness.tabPrediction"), icon: "trending-up" },
              ] as const).map((tab) => (
                <Pressable
                  key={tab.key}
                  style={[s.tabItem, activeTab === tab.key && s.tabItemActive]}
                  onPress={() => setActiveTab(tab.key)}
                >
                  <Ionicons name={tab.icon as any} size={16} color={activeTab === tab.key ? Colors.white : Colors.textSecondary} />
                  <Text style={[s.tabLabel, activeTab === tab.key && s.tabLabelActive]}>{tab.label}</Text>
                </Pressable>
              ))}
            </View>

            {activeTab === "overview" && (
              <View style={s.tabContent}>
                <View style={s.sectionCard}>
                  <Text style={s.sectionTitle}>{t("analysis.fitness.compositeScore")}</Text>
                  <RadarSection breakdown={result.compositeScore.breakdown} />
                </View>

                <View style={s.sectionCard}>
                  <Text style={s.sectionTitle}>{t("analysis.fitness.bodyAnalysis")}</Text>
                  <View style={s.bodyTypeRow}>
                    <View style={[s.bodyTypeBadge, { borderColor: gradeColor }]}>
                      <Text style={[s.bodyTypeLetter, { color: gradeColor }]}>{result.stateVector.bodyShape.type}</Text>
                    </View>
                    <View style={s.bodyTypeInfo}>
                      <ScoreBar label={t("analysis.fitness.bodyScore")} score={result.stateVector.bodyShape.score} />
                    </View>
                  </View>
                  {result.stateVector.bodyShape.strengths.length > 0 && (
                    <View style={s.tagRow}>
                      <Ionicons name="checkmark-circle" size={14} color={Colors.success} />
                      <Text style={s.tagText}>{result.stateVector.bodyShape.strengths.join(", ")}</Text>
                    </View>
                  )}
                  {result.stateVector.bodyShape.weaknesses.length > 0 && (
                    <View style={s.tagRow}>
                      <Ionicons name="alert-circle" size={14} color={Colors.warning} />
                      <Text style={s.tagText}>{result.stateVector.bodyShape.weaknesses.join(", ")}</Text>
                    </View>
                  )}
                </View>

                <View style={s.sectionCard}>
                  <Text style={s.sectionTitle}>{t("analysis.fitness.postureState")}</Text>
                  <ScoreBar label={t("analysis.fitness.overallPosture")} score={result.stateVector.posture.overallScore} />
                  <ScoreBar label={t("analysis.fitness.spineAlignment")} score={result.stateVector.posture.spineAlignment} />
                  <ScoreBar label={t("analysis.fitness.shoulderBalance")} score={result.stateVector.posture.shoulderBalance} />
                  <ScoreBar label={t("analysis.fitness.hipBalance")} score={result.stateVector.posture.hipBalance} />
                  {result.stateVector.posture.criticalIssues.length > 0 && (
                    <View style={s.issueList}>
                      {result.stateVector.posture.criticalIssues.map((issue, i) => (
                        <View key={i} style={s.issueItem}>
                          <Ionicons name="warning" size={12} color={Colors.danger} />
                          <Text style={s.issueText}>{issue}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>

                <View style={s.sectionCard}>
                  <Text style={s.sectionTitle}>{t("analysis.fitness.gaitAnalysis")}</Text>
                  <View style={s.gaitInfoRow}>
                    <Text style={s.gaitLabel}>{t("analysis.fitness.gaitType")}</Text>
                    <Text style={s.gaitValue}>{result.stateVector.gait.type}</Text>
                  </View>
                  <View style={s.gaitInfoRow}>
                    <Text style={s.gaitLabel}>{t("analysis.fitness.footArch")}</Text>
                    <Text style={s.gaitValue}>{result.stateVector.gait.footType}</Text>
                  </View>
                  <ScoreBar label={t("analysis.fitness.gaitScore")} score={result.stateVector.gait.score} />
                  {result.stateVector.gait.issues.length > 0 && (
                    <View style={s.issueList}>
                      {result.stateVector.gait.issues.map((issue, i) => (
                        <View key={i} style={s.issueItem}>
                          <Ionicons name="footsteps" size={12} color={Colors.warning} />
                          <Text style={s.issueText}>{issue}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>

                <View style={s.sectionCard}>
                  <Text style={s.sectionTitle}>{t("analysis.fitness.exerciseHabits")}</Text>
                  <View style={s.gaitInfoRow}>
                    <Text style={s.gaitLabel}>{t("analysis.fitness.trainingFrequency")}</Text>
                    <Text style={s.gaitValue}>{result.stateVector.fitness.trainingFrequency}</Text>
                  </View>
                  <View style={s.gaitInfoRow}>
                    <Text style={s.gaitLabel}>{t("analysis.fitness.level")}</Text>
                    <Text style={s.gaitValue}>{result.stateVector.fitness.strengthLevel}</Text>
                  </View>
                  <ScoreBar label={t("analysis.fitness.consistency")} score={result.stateVector.fitness.consistency} />
                  {result.stateVector.fitness.neglectedBodyParts.length > 0 && (
                    <View style={s.tagRow}>
                      <Ionicons name="alert-circle" size={14} color={Colors.warning} />
                      <Text style={s.tagText}>{t("analysis.fitness.neglectedParts", { parts: result.stateVector.fitness.neglectedBodyParts.join(", ") })}</Text>
                    </View>
                  )}
                </View>

                <View style={s.sectionCard}>
                  <Text style={s.sectionTitle}>{t("analysis.fitness.conditionRecovery")}</Text>
                  <ScoreBar label={t("analysis.fitness.overallCondition")} score={result.stateVector.condition.overallScore} />
                  <ScoreBar label={t("analysis.fitness.sleepQuality")} score={result.stateVector.condition.sleepQuality} />
                  <ScoreBar label={t("analysis.fitness.fatigue")} score={result.stateVector.condition.fatigue} />
                  <ScoreBar label={t("analysis.fitness.motivation")} score={result.stateVector.condition.motivation} />
                  <ScoreBar label={t("analysis.fitness.recovery")} score={result.stateVector.condition.recovery} />
                  <View style={s.trendBadge}>
                    <Ionicons
                      name={result.stateVector.condition.trend === "상승" ? "trending-up" : result.stateVector.condition.trend === "하강" ? "trending-down" : "remove"}
                      size={16}
                      color={result.stateVector.condition.trend === "상승" ? Colors.success : result.stateVector.condition.trend === "하강" ? Colors.danger : Colors.info}
                    />
                    <Text style={s.trendText}>{t("analysis.fitness.trend", { trend: tv("analysis.fitness.trendValue", result.stateVector.condition.trend) })}</Text>
                  </View>
                </View>

                <View style={s.sectionCard}>
                  <Text style={s.sectionTitle}>{t("analysis.fitness.injuryRisk")}</Text>
                  <ScoreBar label={t("analysis.fitness.overallInjuryRisk")} score={result.stateVector.injuryRisk.overallScore} color={
                    result.stateVector.injuryRisk.overallScore >= 70 ? Colors.danger : result.stateVector.injuryRisk.overallScore >= 40 ? Colors.warning : Colors.success
                  } />
                  {result.stateVector.injuryRisk.highRiskAreas.map((area, i) => (
                    <View key={i} style={s.riskItem}>
                      <View style={s.riskHeader}>
                        <Ionicons name="alert-circle" size={14} color={Colors.danger} />
                        <Text style={s.riskArea}>{area.area}</Text>
                        <Text style={[s.riskScore, { color: area.risk >= 70 ? Colors.danger : Colors.warning }]}>{t("analysis.fitness.scoreUnit", { score: area.risk })}</Text>
                      </View>
                      <Text style={s.riskReason}>{area.reason}</Text>
                    </View>
                  ))}
                </View>

                {result.integratedRecommendations.immediateActions.length > 0 && (
                  <View style={s.sectionCard}>
                    <Text style={s.sectionTitle}>{t("analysis.fitness.immediateActions")}</Text>
                    {result.integratedRecommendations.immediateActions.map((action, i) => (
                      <View key={i} style={s.actionItem}>
                        <View style={s.actionPriority}>
                          <Text style={s.actionPriorityText}>{action.priority}</Text>
                        </View>
                        <View style={s.actionContent}>
                          <View style={s.actionCategoryRow}>
                            <Text style={s.actionCategory}>{action.category}</Text>
                            <Text style={s.actionDuration}>{action.duration}</Text>
                          </View>
                          <Text style={s.actionText}>{action.action}</Text>
                          <Text style={s.actionReason}>{action.reason}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}

                {result.integratedRecommendations.nutritionPlan && (
                  <View style={s.sectionCard}>
                    <Text style={s.sectionTitle}>{t("analysis.fitness.nutritionPlan")}</Text>
                    <View style={s.nutritionRow}>
                      <View style={s.nutritionItem}>
                        <Text style={s.nutritionLabel}>{t("analysis.fitness.calories")}</Text>
                        <Text style={s.nutritionValue}>{result.integratedRecommendations.nutritionPlan.dailyCalories}</Text>
                      </View>
                      <View style={s.nutritionItem}>
                        <Text style={s.nutritionLabel}>{t("analysis.fitness.protein")}</Text>
                        <Text style={s.nutritionValue}>{result.integratedRecommendations.nutritionPlan.macros.protein}</Text>
                      </View>
                      <View style={s.nutritionItem}>
                        <Text style={s.nutritionLabel}>{t("analysis.fitness.carbs")}</Text>
                        <Text style={s.nutritionValue}>{result.integratedRecommendations.nutritionPlan.macros.carbs}</Text>
                      </View>
                      <View style={s.nutritionItem}>
                        <Text style={s.nutritionLabel}>{t("analysis.fitness.fat")}</Text>
                        <Text style={s.nutritionValue}>{result.integratedRecommendations.nutritionPlan.macros.fat}</Text>
                      </View>
                    </View>
                    {result.integratedRecommendations.nutritionPlan.specialNotes ? (
                      <Text style={s.nutritionNote}>{result.integratedRecommendations.nutritionPlan.specialNotes}</Text>
                    ) : null}
                  </View>
                )}

                {result.trainerNotes?.philosophyAlignment && (
                  <View style={s.sectionCard}>
                    <View style={s.trainerNotesHeader}>
                      <Ionicons name="school" size={18} color="#D4AF37" />
                      <Text style={[s.sectionTitle, { color: "#D4AF37", marginBottom: 0 }]}>{t("analysis.fitness.trainerNotes")}</Text>
                    </View>
                    <Text style={s.trainerNoteText}>{result.trainerNotes.philosophyAlignment}</Text>
                    <Text style={s.trainerNoteFocus}>{result.trainerNotes.suggestedFocus}</Text>
                  </View>
                )}
              </View>
            )}

            {activeTab === "weekly" && (
              <View style={s.tabContent}>
                <View style={s.sectionCard}>
                  <Text style={s.sectionTitle}>{t("analysis.fitness.weeklyTitle")}</Text>
                  <Text style={s.weeklyDesc}>{t("analysis.fitness.weeklyDesc")}</Text>
                </View>
                {DAYS_EN.map((dayEn, i) => {
                  const plan = result.integratedRecommendations.weeklyPlan?.[dayEn];
                  if (!plan) return null;
                  return (
                    <View key={dayEn} style={s.dayCard}>
                      <View style={s.dayHeader}>
                        <Text style={s.dayName}>{(t("analysis.fitness.days") as unknown as string[])[i]}</Text>
                        <View style={s.dayMeta}>
                          <Text style={s.dayDuration}>{plan.duration}</Text>
                          <View style={[s.intensityBadge, {
                            backgroundColor: plan.intensity === "높음" ? Colors.danger + "20" : plan.intensity === "보통" ? Colors.info + "20" : Colors.success + "20",
                          }]}>
                            <Text style={[s.intensityText, {
                              color: plan.intensity === "높음" ? Colors.danger : plan.intensity === "보통" ? Colors.info : Colors.success,
                            }]}>{tv("analysis.fitness.intensity", plan.intensity)}</Text>
                          </View>
                        </View>
                      </View>
                      <Text style={s.dayFocus}>{plan.focus}</Text>
                      <View style={s.exerciseList}>
                        {plan.exercises.map((ex, j) => (
                          <View key={j} style={s.exerciseChip}>
                            <Ionicons name="fitness" size={12} color={Colors.accent} />
                            <Text style={s.exerciseChipText}>{ex}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            {activeTab === "correction" && (
              <View style={s.tabContent}>
                {result.integratedRecommendations.postureCorrection.length > 0 && (
                  <View style={s.sectionCard}>
                    <Text style={s.sectionTitle}>{t("analysis.fitness.postureCorrection")}</Text>
                    {result.integratedRecommendations.postureCorrection.map((item, i) => (
                      <View key={i} style={s.correctionItem}>
                        <View style={s.correctionHeader}>
                          <Ionicons name="body" size={16} color={Colors.info} />
                          <Text style={s.correctionIssue}>{item.issue}</Text>
                        </View>
                        <View style={s.correctionDetail}>
                          <Text style={s.correctionLabel}>{t("analysis.fitness.correctionExercise")}</Text>
                          <Text style={s.correctionValue}>{item.exercise}</Text>
                        </View>
                        <View style={s.correctionMeta}>
                          <Text style={s.correctionFreq}>{item.frequency}</Text>
                          <Text style={s.correctionDur}>{item.duration}</Text>
                        </View>
                        <Text style={s.correctionExpected}>{item.expectedImprovement}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {result.integratedRecommendations.gaitCorrection.length > 0 && (
                  <View style={s.sectionCard}>
                    <Text style={s.sectionTitle}>{t("analysis.fitness.gaitCorrection")}</Text>
                    {result.integratedRecommendations.gaitCorrection.map((item, i) => (
                      <View key={i} style={s.correctionItem}>
                        <View style={s.correctionHeader}>
                          <Ionicons name="footsteps" size={16} color={Colors.accent} />
                          <Text style={s.correctionIssue}>{item.issue}</Text>
                        </View>
                        <View style={s.correctionDetail}>
                          <Text style={s.correctionLabel}>{t("analysis.fitness.correctionExercise")}</Text>
                          <Text style={s.correctionValue}>{item.exercise}</Text>
                        </View>
                        <View style={s.correctionDetail}>
                          <Text style={s.correctionLabel}>{t("analysis.fitness.shoeTip")}</Text>
                          <Text style={s.correctionValue}>{item.shoeTip}</Text>
                        </View>
                        <Text style={s.correctionExpected}>{item.expectedImprovement}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {result.integratedRecommendations.nutritionPlan?.supplements?.length > 0 && (
                  <View style={s.sectionCard}>
                    <Text style={s.sectionTitle}>{t("analysis.fitness.supplements")}</Text>
                    {result.integratedRecommendations.nutritionPlan.supplements.map((sup, i) => (
                      <View key={i} style={s.supplementItem}>
                        <Ionicons name="nutrition" size={14} color={Colors.success} />
                        <Text style={s.supplementText}>{sup}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}

            {activeTab === "prediction" && (
              <View style={s.tabContent}>
                <View style={s.sectionCard}>
                  <Text style={s.sectionTitle}>{t("analysis.fitness.predictionTitle")}</Text>

                  <View style={s.predictionCard}>
                    <View style={s.predictionHeader}>
                      <Ionicons name="calendar" size={16} color={Colors.info} />
                      <Text style={s.predictionPeriod}>{t("analysis.fitness.afterOneMonth")}</Text>
                    </View>
                    <Text style={s.predictionBody}>{result.prediction.oneMonth.bodyChange}</Text>
                    <Text style={s.predictionFitness}>{result.prediction.oneMonth.fitnessChange}</Text>
                  </View>

                  <View style={s.predictionCard}>
                    <View style={s.predictionHeader}>
                      <Ionicons name="calendar" size={16} color={Colors.success} />
                      <Text style={s.predictionPeriod}>{t("analysis.fitness.afterThreeMonths")}</Text>
                    </View>
                    <Text style={s.predictionBody}>{result.prediction.threeMonths.bodyChange}</Text>
                    <Text style={s.predictionFitness}>{result.prediction.threeMonths.fitnessChange}</Text>
                  </View>

                  <View style={s.predictionCard}>
                    <View style={s.predictionHeader}>
                      <Ionicons name="calendar" size={16} color="#D4AF37" />
                      <Text style={s.predictionPeriod}>{t("analysis.fitness.afterSixMonths")}</Text>
                    </View>
                    <Text style={s.predictionBody}>{result.prediction.sixMonths.bodyChange}</Text>
                    <Text style={s.predictionFitness}>{result.prediction.sixMonths.fitnessChange}</Text>
                  </View>
                </View>

                {result.prediction.milestones.length > 0 && (
                  <View style={s.sectionCard}>
                    <Text style={s.sectionTitle}>{t("analysis.fitness.milestones")}</Text>
                    {result.prediction.milestones.map((m, i) => (
                      <View key={i} style={s.milestoneItem}>
                        <View style={s.milestoneLeft}>
                          <View style={s.milestoneDot} />
                          <View>
                            <Text style={s.milestoneTarget}>{m.target}</Text>
                            <Text style={s.milestoneTimeline}>{m.timeline}</Text>
                          </View>
                        </View>
                        <View style={s.confidenceBadge}>
                          <Text style={s.confidenceText}>{m.confidence}%</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}

            <Pressable style={s.reanalyzeBtn} onPress={analyzeState}>
              <MaterialCommunityIcons name="refresh" size={18} color={Colors.white} />
              <Text style={s.reanalyzeBtnText}>{t("analysis.fitness.reanalyze")}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function DataCheckItem({ label, icon, done }: { label: string; icon: string; done?: boolean }) {
  return (
    <View style={s.dataCheckItem}>
      <Ionicons name={icon as any} size={16} color={done ? Colors.success : Colors.textMuted} />
      <Text style={[s.dataCheckLabel, done && { color: Colors.text }]}>{label}</Text>
      <Ionicons name={done ? "checkmark-circle" : "ellipse-outline"} size={16} color={done ? Colors.success : Colors.textMuted} />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.primary },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 20, paddingBottom: 16,
  },
  headerTitle: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.white },
  body: { flex: 1, backgroundColor: Colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 20 },
  introSection: { alignItems: "center", paddingVertical: 20 },
  introIconWrap: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: "#D4AF3715", alignItems: "center", justifyContent: "center",
    marginBottom: 16, borderWidth: 2, borderColor: "#D4AF3730",
  },
  introTitle: { fontSize: 22, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 8 },
  introDesc: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, textAlign: "center", lineHeight: 22 },
  dataCheckSection: {
    width: "100%", marginTop: 24, padding: 16, borderRadius: 16,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  dataCheckTitle: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text, marginBottom: 12 },
  dataCheckItem: {
    flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  dataCheckLabel: { flex: 1, fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  dataCheckNote: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 12, lineHeight: 18 },
  analyzeBtn: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "#D4AF37", paddingHorizontal: 24, paddingVertical: 16,
    borderRadius: 14, marginTop: 24,
  },
  analyzeBtnText: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.white },
  loadingSection: { alignItems: "center", paddingVertical: 60, gap: 12 },
  loadingText: { fontSize: 16, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  loadingSubText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary },
  gradeCard: {
    alignItems: "center", padding: 24, borderRadius: 20,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: 16,
  },
  gaugeContainer: {
    width: GAUGE_SIZE, height: GAUGE_SIZE,
    alignItems: "center", justifyContent: "center",
    marginBottom: 16,
  },
  gaugeCenter: {
    position: "absolute" as const,
    alignItems: "center", justifyContent: "center",
  },
  gaugeGrade: { fontSize: 36, fontFamily: "Pretendard-Medium" },
  gaugeScore: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary },
  summaryText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text, lineHeight: 22, textAlign: "center" },
  tabRow: {
    flexDirection: "row", gap: 6, marginBottom: 16,
    backgroundColor: Colors.card, borderRadius: 14, padding: 4,
    borderWidth: 1, borderColor: Colors.cardBorder,
  },
  tabItem: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 4, paddingVertical: 10, borderRadius: 10,
  },
  tabItemActive: { backgroundColor: Colors.primary },
  tabLabel: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary },
  tabLabelActive: { color: Colors.white },
  tabContent: { gap: 12, marginBottom: 16 },
  sectionCard: {
    backgroundColor: Colors.card, borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: Colors.cardBorder,
  },
  sectionTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 12 },
  radarSection: { gap: 8 },
  scoreBarRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  scoreBarLabel: { width: 70, fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  scoreBarTrack: { flex: 1, height: 8, backgroundColor: Colors.inputBg, borderRadius: 4, overflow: "hidden" },
  scoreBarFill: { height: "100%", borderRadius: 4 },
  scoreBarValue: { width: 30, fontSize: 12, fontFamily: "Pretendard-Medium", textAlign: "right" },
  bodyTypeRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 },
  bodyTypeBadge: {
    width: 48, height: 48, borderRadius: 12, borderWidth: 2,
    alignItems: "center", justifyContent: "center", backgroundColor: Colors.inputBg,
  },
  bodyTypeLetter: { fontSize: 24, fontFamily: "Pretendard-Medium" },
  bodyTypeInfo: { flex: 1 },
  tagRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  tagText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1 },
  issueList: { marginTop: 8, gap: 4 },
  issueItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  issueText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1 },
  gaitInfoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 },
  gaitLabel: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  gaitValue: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  trendBadge: {
    flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start",
    backgroundColor: Colors.inputBg, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, marginTop: 8,
  },
  trendText: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  riskItem: {
    marginTop: 8, padding: 10, borderRadius: 10,
    backgroundColor: Colors.danger + "08", borderWidth: 1, borderColor: Colors.danger + "20",
  },
  riskHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  riskArea: { flex: 1, fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  riskScore: { fontSize: 14, fontFamily: "Pretendard-Medium" },
  riskReason: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 4 },
  actionItem: { flexDirection: "row", gap: 10, marginBottom: 12, alignItems: "flex-start" },
  actionPriority: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: Colors.accent, alignItems: "center", justifyContent: "center",
  },
  actionPriorityText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.white },
  actionContent: { flex: 1 },
  actionCategoryRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  actionCategory: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.accent, backgroundColor: Colors.accent + "14", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  actionDuration: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  actionText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 2 },
  actionReason: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary },
  nutritionRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  nutritionItem: {
    flex: 1, minWidth: "45%", padding: 12, borderRadius: 10,
    backgroundColor: Colors.inputBg, alignItems: "center",
  },
  nutritionLabel: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.textSecondary, marginBottom: 4 },
  nutritionValue: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text },
  nutritionNote: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 12, lineHeight: 20 },
  trainerNotesHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  trainerNoteText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text, lineHeight: 22, marginBottom: 8 },
  trainerNoteFocus: { fontSize: 13, fontFamily: "Pretendard-Medium", color: "#D4AF37", backgroundColor: "#D4AF3710", borderRadius: 8, padding: 10 },
  weeklyDesc: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: -4 },
  dayCard: {
    backgroundColor: Colors.card, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: Colors.cardBorder,
  },
  dayHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8, flexWrap: "wrap", gap: 4 },
  dayName: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.primary },
  dayMeta: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
  dayDuration: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  intensityBadge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  intensityText: { fontSize: 11, fontFamily: "Pretendard-SemiBold" },
  dayFocus: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text, marginBottom: 8 },
  exerciseList: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  exerciseChip: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: Colors.accent + "12", borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  exerciseChipText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.accent },
  correctionItem: {
    marginBottom: 12, padding: 12, borderRadius: 12,
    backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  correctionHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  correctionIssue: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text, flex: 1 },
  correctionDetail: { flexDirection: "row", gap: 8, marginBottom: 4 },
  correctionLabel: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary, width: 70 },
  correctionValue: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1 },
  correctionMeta: { flexDirection: "row", gap: 12, marginTop: 4, marginBottom: 6 },
  correctionFreq: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.info },
  correctionDur: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  correctionExpected: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.success, marginTop: 4 },
  supplementItem: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6 },
  supplementText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1 },
  predictionCard: {
    marginBottom: 12, padding: 14, borderRadius: 12,
    backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  predictionHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  predictionPeriod: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text },
  predictionBody: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text, lineHeight: 22, marginBottom: 4 },
  predictionFitness: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.info, lineHeight: 20 },
  milestoneItem: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  milestoneLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  milestoneDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#D4AF37" },
  milestoneTarget: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text, flex: 1 },
  milestoneTimeline: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 2 },
  confidenceBadge: {
    backgroundColor: Colors.success + "14", borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  confidenceText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.success },
  reanalyzeBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: Colors.primary, paddingVertical: 14, borderRadius: 14, marginBottom: 20,
  },
  reanalyzeBtnText: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.white },
});
