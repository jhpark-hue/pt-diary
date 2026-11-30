import { Ionicons, MaterialCommunityIcons } from "@/lib/icons";
import React, { useState, useEffect } from "react";
import {
  StyleSheet, Text, View, ScrollView, Pressable, Platform,
  ActivityIndicator, Alert, Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navGoBack } from "@/src/navigation/navigationRef";
import Colors from "@/constants/colors";
import { apiRequest } from "@/lib/query-client";
import type { AnalysisRecord, ComparisonResult } from "@/types/analysis";

const BODY_TYPE_COLORS: Record<string, string> = {
  I: "#3B82F6", V: "#8B5CF6", A: "#F59E0B",
  H: "#22C55E", X: "#EF4444", O: "#EC4899",
};

function getScoreColor(score: number): string {
  if (score >= 4) return Colors.success;
  if (score >= 3) return Colors.info;
  if (score >= 2) return Colors.warning;
  return Colors.danger;
}

export default function AnalysisHistoryScreen() {
  const insets = useSafeAreaInsets();
  const [records, setRecords] = useState<AnalysisRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);
  const [filterType, setFilterType] = useState<string>("all");
  const [detailRecord, setDetailRecord] = useState<AnalysisRecord | null>(null);

  useEffect(() => {
    loadRecords();
  }, [filterType]);

  const loadRecords = async () => {
    setLoading(true);
    try {
      const url = filterType === "all" ? "/api/analysis-records" : `/api/analysis-records?type=${filterType}`;
      const res = await apiRequest("GET", url);
      const data = await res.json();
      if (data.success) {
        setRecords(data.records || []);
      }
    } catch (err) {
      console.error("Failed to load records:", err);
    } finally {
      setLoading(false);
    }
  };

  const toggleSelect = (id: string) => {
    if (comparison) {
      setComparison(null);
      setSelectedIds([id]);
      return;
    }
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((i) => i !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const runComparison = async () => {
    if (selectedIds.length !== 2) {
      Alert.alert("알림", "비교할 기록 2개를 선택해 주세요.");
      return;
    }
    setComparing(true);
    setComparison(null);
    try {
      const res = await apiRequest("POST", "/api/analysis-records/compare", {
        recordId1: selectedIds[0],
        recordId2: selectedIds[1],
      });
      const data = await res.json();
      if (data.success) {
        setComparison(data.comparison);
      } else {
        Alert.alert("오류", data.message || "비교 분석에 실패했어요.");
      }
    } catch (err) {
      console.error("Comparison error:", err);
      Alert.alert("오류", "비교 분석 중 오류가 발생했어요.");
    } finally {
      setComparing(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("ko-KR", { year: "numeric", month: "short", day: "numeric" });
  };

  const getTypeLabel = (type: string) => {
    if (type === "body") return "체형 분석";
    if (type === "posture") return "자세 분석";
    if (type === "state-vector") return "통합 분석";
    return type;
  };

  const getTypeIcon = (type: string) => {
    if (type === "body") return "human-handsup";
    if (type === "posture") return "human";
    if (type === "state-vector") return "brain";
    return "chart-box-outline";
  };

  const getTypeColor = (type: string) => {
    if (type === "body") return Colors.accent;
    if (type === "posture") return "#8B5CF6";
    if (type === "state-vector") return "#D4AF37";
    return Colors.info;
  };

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 }]}>
      <View style={styles.header}>
        <Pressable onPress={() => navGoBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.title}>분석 기록</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.filterRow}>
        {[
          { key: "all", label: "전체" },
          { key: "body", label: "체형" },
          { key: "posture", label: "자세" },
          { key: "state-vector", label: "통합" },
        ].map((f) => (
          <Pressable
            key={f.key}
            style={[styles.filterBtn, filterType === f.key && styles.filterBtnActive]}
            onPress={() => { setFilterType(f.key); setSelectedIds([]); setComparison(null); }}
          >
            <Text style={[styles.filterBtnText, filterType === f.key && styles.filterBtnTextActive]}>{f.label}</Text>
          </Pressable>
        ))}
      </View>

      {selectedIds.length === 2 && !comparison && (
        <Pressable
          style={[styles.compareBtn, comparing && styles.compareBtnDisabled]}
          onPress={runComparison}
          disabled={comparing}
        >
          {comparing ? (
            <>
              <ActivityIndicator size="small" color={Colors.white} />
              <Text style={styles.compareBtnText}>AI 비교 분석 중...</Text>
            </>
          ) : (
            <>
              <MaterialCommunityIcons name="compare-horizontal" size={20} color={Colors.white} />
              <Text style={styles.compareBtnText}>선택한 2개 기록 비교 분석</Text>
            </>
          )}
        </Pressable>
      )}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 20 : insets.bottom + 20 }}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={Colors.accent} />
            <Text style={styles.loadingText}>기록 불러오는 중...</Text>
          </View>
        ) : records.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Ionicons name="analytics-outline" size={48} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>분석 기록이 없어요</Text>
            <Text style={styles.emptyDesc}>AI 체형 분석 또는 자세 분석을 실행하면{"\n"}결과가 자동으로 저장돼요</Text>
          </View>
        ) : (
          <>
            {comparison && (
              <View style={styles.comparisonContainer}>
                <View style={styles.comparisonHeader}>
                  <MaterialCommunityIcons name="compare-horizontal" size={28} color={Colors.accent} />
                  <Text style={styles.comparisonTitle}>비교 분석 결과</Text>
                </View>

                <View style={styles.compCard}>
                  <Text style={styles.compCardTitle}>전체 변화</Text>
                  <Text style={styles.compCardText}>{comparison.overallChange}</Text>
                </View>

                {comparison.bodyTypeChange && (
                  <View style={styles.compCard}>
                    <Text style={styles.compCardTitle}>체형 변화</Text>
                    <View style={styles.bodyChangeRow}>
                      <View style={[styles.bodyChangeBadge, { backgroundColor: BODY_TYPE_COLORS[comparison.bodyTypeChange.from] || Colors.info }]}>
                        <Text style={styles.bodyChangeLetter}>{comparison.bodyTypeChange.from}</Text>
                      </View>
                      <Ionicons name="arrow-forward" size={20} color={Colors.textMuted} />
                      <View style={[styles.bodyChangeBadge, { backgroundColor: BODY_TYPE_COLORS[comparison.bodyTypeChange.to] || Colors.info }]}>
                        <Text style={styles.bodyChangeLetter}>{comparison.bodyTypeChange.to}</Text>
                      </View>
                    </View>
                    <Text style={styles.compCardText}>{comparison.bodyTypeChange.note}</Text>
                  </View>
                )}

                {comparison.improvements && comparison.improvements.length > 0 && (
                  <View style={styles.compCard}>
                    <Text style={styles.compCardTitle}>개선된 점</Text>
                    {comparison.improvements.map((item, i) => (
                      <View key={i} style={styles.changeItem}>
                        <Ionicons name="trending-up" size={16} color={Colors.success} />
                        <Text style={styles.changeItemText}>{item}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {comparison.declines && comparison.declines.length > 0 && (
                  <View style={styles.compCard}>
                    <Text style={styles.compCardTitle}>주의 필요</Text>
                    {comparison.declines.map((item, i) => (
                      <View key={i} style={styles.changeItem}>
                        <Ionicons name="trending-down" size={16} color={Colors.danger} />
                        <Text style={styles.changeItemText}>{item}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {comparison.postureChanges && comparison.postureChanges.length > 0 && (
                  <View style={styles.compCard}>
                    <Text style={styles.compCardTitle}>자세 점수 변화</Text>
                    {comparison.postureChanges.map((pc, i) => (
                      <View key={i} style={styles.postureChangeRow}>
                        <Text style={styles.postureChangeArea}>{pc.area}</Text>
                        <View style={styles.postureChangeScores}>
                          <Text style={[styles.postureChangeScore, { color: getScoreColor(pc.before) }]}>{pc.before}</Text>
                          <Ionicons
                            name={pc.change === "개선" ? "arrow-up" : pc.change === "악화" ? "arrow-down" : "remove"}
                            size={14}
                            color={pc.change === "개선" ? Colors.success : pc.change === "악화" ? Colors.danger : Colors.textMuted}
                          />
                          <Text style={[styles.postureChangeScore, { color: getScoreColor(pc.after) }]}>{pc.after}</Text>
                        </View>
                        <Text style={styles.postureChangeNote}>{pc.note}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {comparison.recommendations && comparison.recommendations.length > 0 && (
                  <View style={styles.compCard}>
                    <Text style={styles.compCardTitle}>추천사항</Text>
                    {comparison.recommendations.map((rec, i) => (
                      <View key={i} style={styles.changeItem}>
                        <View style={styles.recNum}>
                          <Text style={styles.recNumText}>{i + 1}</Text>
                        </View>
                        <Text style={styles.changeItemText}>{rec}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {comparison.motivationalNote && (
                  <View style={[styles.compCard, styles.motivationCard]}>
                    <Ionicons name="heart" size={20} color={Colors.accent} />
                    <Text style={styles.motivationText}>{comparison.motivationalNote}</Text>
                  </View>
                )}

                <Pressable
                  style={styles.clearCompBtn}
                  onPress={() => { setComparison(null); setSelectedIds([]); }}
                >
                  <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
                  <Text style={styles.clearCompBtnText}>비교 결과 닫기</Text>
                </Pressable>
              </View>
            )}

            {!comparison && (
              <Text style={styles.selectHint}>
                {selectedIds.length === 0 ? "기록을 2개 선택하면 AI 비교 분석을 할 수 있습니다" :
                 selectedIds.length === 1 ? "1개 더 선택하세요" : "비교 분석 버튼을 눌러 주세요"}
              </Text>
            )}

            {records.map((record) => {
              const isSelected = selectedIds.includes(record.id);
              const q = record.qualitativeData as any;
              const qn = record.quantitativeData as any;

              return (
                <Pressable
                  key={record.id}
                  style={[styles.recordCard, isSelected && styles.recordCardSelected]}
                  onPress={() => setDetailRecord(record)}
                >
                  <View style={styles.recordHeader}>
                    <View style={styles.recordHeaderLeft}>
                      <Pressable
                        style={[styles.recordCheckbox, isSelected && styles.recordCheckboxChecked]}
                        onPress={(e) => { e.stopPropagation(); toggleSelect(record.id); }}
                        hitSlop={8}
                      >
                        {isSelected && <Ionicons name="checkmark" size={14} color={Colors.white} />}
                      </Pressable>
                      <MaterialCommunityIcons name={getTypeIcon(record.analysisType) as any} size={22} color={getTypeColor(record.analysisType)} />
                      <Text style={styles.recordType}>{getTypeLabel(record.analysisType)}</Text>
                    </View>
                    <View style={styles.recordHeaderRight}>
                      <Text style={styles.recordDate}>{formatDate(record.analyzedAt)}</Text>
                      <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
                    </View>
                  </View>

                  {record.analysisType === "body" && q && (
                    <View style={styles.recordBody}>
                      <View style={styles.recordBodyTypeRow}>
                        {q.bodyType && (
                          <View style={[styles.miniBodyBadge, { backgroundColor: BODY_TYPE_COLORS[q.bodyType] || Colors.info }]}>
                            <Text style={styles.miniBodyLetter}>{q.bodyType}</Text>
                          </View>
                        )}
                        <Text style={styles.recordSummary} numberOfLines={2}>{q.bodyTypeDescription || q.summary || ""}</Text>
                      </View>
                      {qn && (
                        <View style={styles.recordScoresRow}>
                          {qn.overallAlignment != null && (
                            <View style={styles.miniScore}>
                              <Text style={styles.miniScoreLabel}>정렬</Text>
                              <Text style={[styles.miniScoreValue, { color: getScoreColor(qn.overallAlignment) }]}>{qn.overallAlignment}/5</Text>
                            </View>
                          )}
                          {qn.shoulderBalance != null && (
                            <View style={styles.miniScore}>
                              <Text style={styles.miniScoreLabel}>어깨</Text>
                              <Text style={[styles.miniScoreValue, { color: getScoreColor(qn.shoulderBalance) }]}>{qn.shoulderBalance}/5</Text>
                            </View>
                          )}
                          {qn.hipBalance != null && (
                            <View style={styles.miniScore}>
                              <Text style={styles.miniScoreLabel}>골반</Text>
                              <Text style={[styles.miniScoreValue, { color: getScoreColor(qn.hipBalance) }]}>{qn.hipBalance}/5</Text>
                            </View>
                          )}
                        </View>
                      )}
                    </View>
                  )}

                  {record.analysisType === "posture" && q && (
                    <View style={styles.recordBody}>
                      <View style={styles.recordBodyTypeRow}>
                        {q.grade && (
                          <View style={[styles.miniGradeBadge, { backgroundColor: q.grade.startsWith("A") ? Colors.success : q.grade.startsWith("B") ? Colors.info : Colors.warning }]}>
                            <Text style={styles.miniGradeText}>{q.grade}</Text>
                          </View>
                        )}
                        <Text style={styles.recordSummary} numberOfLines={2}>{q.exerciseName ? `${q.exerciseName} - ` : ""}{q.summary || ""}</Text>
                      </View>
                      {qn && (
                        <View style={styles.recordScoresRow}>
                          {qn.accuracyScore != null && (
                            <View style={styles.miniScore}>
                              <Text style={styles.miniScoreLabel}>정확도</Text>
                              <Text style={[styles.miniScoreValue, { color: qn.accuracyScore >= 7 ? Colors.success : qn.accuracyScore >= 4 ? Colors.warning : Colors.danger }]}>{qn.accuracyScore}/10</Text>
                            </View>
                          )}
                          {qn.injuryRiskScore != null && (
                            <View style={styles.miniScore}>
                              <Text style={styles.miniScoreLabel}>위험도</Text>
                              <Text style={[styles.miniScoreValue, { color: qn.injuryRiskScore <= 3 ? Colors.success : qn.injuryRiskScore <= 6 ? Colors.warning : Colors.danger }]}>{qn.injuryRiskScore}/10</Text>
                            </View>
                          )}
                        </View>
                      )}
                    </View>
                  )}

                  {record.analysisType === "state-vector" && q && (
                    <View style={styles.recordBody}>
                      <Text style={styles.recordSummary} numberOfLines={2}>
                        {q.compositeGrade ? `종합 등급: ${q.compositeGrade}` : ""}{q.summary ? ` — ${q.summary}` : ""}
                      </Text>
                      {qn && (
                        <View style={styles.recordScoresRow}>
                          {qn.compositeScore != null && (
                            <View style={styles.miniScore}>
                              <Text style={styles.miniScoreLabel}>종합</Text>
                              <Text style={[styles.miniScoreValue, { color: qn.compositeScore >= 70 ? Colors.success : qn.compositeScore >= 40 ? Colors.warning : Colors.danger }]}>{qn.compositeScore}</Text>
                            </View>
                          )}
                        </View>
                      )}
                    </View>
                  )}
                </Pressable>
              );
            })}
          </>
        )}
      </ScrollView>

      <Modal
        visible={!!detailRecord}
        animationType="slide"
        presentationStyle={Platform.OS === "ios" ? "pageSheet" : "fullScreen"}
        onRequestClose={() => setDetailRecord(null)}
      >
        {detailRecord && (
          <View style={[styles.detailContainer, { paddingTop: Platform.OS === "web" ? 20 : insets.top + 8 }]}>
            <View style={styles.detailHeader}>
              <Pressable onPress={() => setDetailRecord(null)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </Pressable>
              <View style={styles.detailHeaderCenter}>
                <MaterialCommunityIcons name={getTypeIcon(detailRecord.analysisType) as any} size={20} color={getTypeColor(detailRecord.analysisType)} />
                <Text style={styles.detailTitle}>{getTypeLabel(detailRecord.analysisType)}</Text>
              </View>
              <Text style={styles.detailDate}>{formatDate(detailRecord.analyzedAt)}</Text>
            </View>
            <ScrollView style={styles.detailScroll} contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
              <DetailContent record={detailRecord} />
            </ScrollView>
          </View>
        )}
      </Modal>
    </View>
  );
}

function DetailContent({ record }: { record: AnalysisRecord }) {
  const raw = record.rawResult;
  if (!raw) {
    return (
      <View style={styles.detailEmpty}>
        <Ionicons name="document-text-outline" size={40} color={Colors.textMuted} />
        <Text style={styles.detailEmptyText}>상세 데이터가 없어요</Text>
      </View>
    );
  }

  if (record.analysisType === "body") return <BodyDetail data={raw} />;
  if (record.analysisType === "posture") return <PostureDetail data={raw} />;
  if (record.analysisType === "state-vector") return <StateVectorDetail data={raw} />;

  return (
    <View style={styles.detailSection}>
      <Text style={styles.detailSectionTitle}>분석 결과</Text>
      <Text style={styles.detailText}>{JSON.stringify(raw, null, 2)}</Text>
    </View>
  );
}

function BodyDetail({ data }: { data: any }) {
  return (
    <>
      {data.bodyType && (
        <View style={styles.detailSection}>
          <View style={styles.detailBodyTypeRow}>
            <View style={[styles.detailBodyBadge, { backgroundColor: BODY_TYPE_COLORS[data.bodyType] || Colors.info }]}>
              <Text style={styles.detailBodyLetter}>{data.bodyType}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.detailSectionTitle}>{data.bodyType} 타입</Text>
              <Text style={styles.detailText}>{data.bodyTypeDescription}</Text>
            </View>
          </View>
        </View>
      )}

      {data.posture && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>자세 평가</Text>
          {[
            { key: "overallAlignment", label: "전체 정렬" },
            { key: "shoulderBalance", label: "어깨 균형" },
            { key: "hipBalance", label: "골반 균형" },
            { key: "spinalCurvature", label: "척추 곡률" },
          ].map((item) => {
            const v = data.posture[item.key];
            if (!v) return null;
            return (
              <View key={item.key} style={styles.detailScoreRow}>
                <Text style={styles.detailScoreLabel}>{item.label}</Text>
                <View style={styles.detailScoreBarWrap}>
                  <View style={styles.detailScoreBarBg}>
                    <View style={[styles.detailScoreBarFill, { width: `${(v.score / 5) * 100}%`, backgroundColor: getScoreColor(v.score) }]} />
                  </View>
                  <Text style={[styles.detailScoreVal, { color: getScoreColor(v.score) }]}>{v.score}/5</Text>
                </View>
                <Text style={styles.detailScoreNote}>{v.note}</Text>
              </View>
            );
          })}
        </View>
      )}

      {data.upperBody && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>상체</Text>
          {Object.entries(data.upperBody).map(([key, val]: [string, any]) => (
            <View key={key} style={styles.detailInfoRow}>
              <Text style={styles.detailInfoLabel}>{key === "shoulderWidth" ? "어깨 너비" : key === "armLength" ? "팔 길이" : key === "neckLength" ? "목 길이" : "척추 정렬"}</Text>
              <Text style={styles.detailInfoValue}>{val.value}</Text>
              <Text style={styles.detailInfoNote}>{val.note}</Text>
            </View>
          ))}
        </View>
      )}

      {data.lowerBody && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>하체</Text>
          {Object.entries(data.lowerBody).map(([key, val]: [string, any]) => (
            <View key={key} style={styles.detailInfoRow}>
              <Text style={styles.detailInfoLabel}>{key === "hipWidth" ? "엉덩이 너비" : key === "legLength" ? "다리 길이" : "무릎 정렬"}</Text>
              <Text style={styles.detailInfoValue}>{val.value}</Text>
              <Text style={styles.detailInfoNote}>{val.note}</Text>
            </View>
          ))}
        </View>
      )}

      {data.gaitAnalysis && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>걸음걸이 분석</Text>
          {data.gaitAnalysis.wearPattern && (
            <View style={styles.detailInfoRow}>
              <Text style={styles.detailInfoLabel}>마모 패턴</Text>
              <Text style={styles.detailInfoValue}>{data.gaitAnalysis.wearPattern.type}</Text>
              <Text style={styles.detailInfoNote}>{data.gaitAnalysis.wearPattern.description}</Text>
            </View>
          )}
          {data.gaitAnalysis.gaitType && (
            <View style={styles.detailInfoRow}>
              <Text style={styles.detailInfoLabel}>보행 유형</Text>
              <Text style={styles.detailInfoValue}>{data.gaitAnalysis.gaitType.type}</Text>
              <Text style={styles.detailInfoNote}>{data.gaitAnalysis.gaitType.description}</Text>
            </View>
          )}
          {data.gaitAnalysis.gaitRecommendations && data.gaitAnalysis.gaitRecommendations.length > 0 && (
            <View style={{ marginTop: 8 }}>
              {data.gaitAnalysis.gaitRecommendations.map((r: string, i: number) => (
                <View key={i} style={styles.detailRecItem}>
                  <View style={styles.detailRecNum}><Text style={styles.detailRecNumText}>{i + 1}</Text></View>
                  <Text style={styles.detailRecText}>{r}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {data.prediction && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>미래 예측</Text>
          {data.prediction.currentEstimate && (
            <View style={styles.detailInfoRow}>
              <Text style={styles.detailInfoLabel}>현재 추정</Text>
              <Text style={styles.detailInfoNote}>{data.prediction.currentEstimate}</Text>
            </View>
          )}
          {data.prediction.threeMonthPrediction && (
            <View style={styles.detailInfoRow}>
              <Text style={styles.detailInfoLabel}>3개월 후</Text>
              <Text style={styles.detailInfoNote}>{data.prediction.threeMonthPrediction}</Text>
            </View>
          )}
          {data.prediction.sixMonthPrediction && (
            <View style={styles.detailInfoRow}>
              <Text style={styles.detailInfoLabel}>6개월 후</Text>
              <Text style={styles.detailInfoNote}>{data.prediction.sixMonthPrediction}</Text>
            </View>
          )}
          {data.prediction.oneYearPrediction && (
            <View style={styles.detailInfoRow}>
              <Text style={styles.detailInfoLabel}>1년 후</Text>
              <Text style={styles.detailInfoNote}>{data.prediction.oneYearPrediction}</Text>
            </View>
          )}
        </View>
      )}

      {data.recommendations && data.recommendations.length > 0 && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>추천사항</Text>
          {data.recommendations.map((r: string, i: number) => (
            <View key={i} style={styles.detailRecItem}>
              <View style={styles.detailRecNum}><Text style={styles.detailRecNumText}>{i + 1}</Text></View>
              <Text style={styles.detailRecText}>{r}</Text>
            </View>
          ))}
        </View>
      )}

      {data.summary && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>요약</Text>
          <Text style={styles.detailText}>{data.summary}</Text>
        </View>
      )}
    </>
  );
}

function PostureDetail({ data }: { data: any }) {
  return (
    <>
      {data.exerciseName && (
        <View style={styles.detailSection}>
          <View style={styles.detailBodyTypeRow}>
            {data.accuracy?.grade && (
              <View style={[styles.detailGradeBadge, { backgroundColor: data.accuracy.grade.startsWith("A") ? Colors.success : data.accuracy.grade.startsWith("B") ? Colors.info : Colors.warning }]}>
                <Text style={styles.detailGradeText}>{data.accuracy.grade}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.detailSectionTitle}>{data.exerciseName}</Text>
              {data.accuracy?.summary && <Text style={styles.detailText}>{data.accuracy.summary}</Text>}
            </View>
          </View>
        </View>
      )}

      {data.formCheck && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>폼 체크</Text>
          {[
            { key: "headPosition", label: "머리/목" },
            { key: "spineAlignment", label: "척추 정렬" },
            { key: "shoulderPosition", label: "어깨" },
            { key: "hipAlignment", label: "골반" },
            { key: "kneePosition", label: "무릎" },
            { key: "footPlacement", label: "발" },
          ].map((item) => {
            const v = data.formCheck[item.key];
            if (!v) return null;
            return (
              <View key={item.key} style={styles.detailScoreRow}>
                <Text style={styles.detailScoreLabel}>{item.label}</Text>
                <View style={styles.detailScoreBarWrap}>
                  <View style={styles.detailScoreBarBg}>
                    <View style={[styles.detailScoreBarFill, { width: `${(v.score / 5) * 100}%`, backgroundColor: getScoreColor(v.score) }]} />
                  </View>
                  <Text style={[styles.detailScoreVal, { color: getScoreColor(v.score) }]}>{v.score}/5</Text>
                </View>
                <Text style={styles.detailScoreNote}>{v.note}</Text>
              </View>
            );
          })}
        </View>
      )}

      {data.injuryRisk && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>부상 위험도</Text>
          <View style={styles.detailInfoRow}>
            <Text style={styles.detailInfoLabel}>위험 수준</Text>
            <Text style={[styles.detailInfoValue, { color: data.injuryRisk.score <= 3 ? Colors.success : data.injuryRisk.score <= 6 ? Colors.warning : Colors.danger }]}>{data.injuryRisk.level} ({data.injuryRisk.score}/10)</Text>
          </View>
          {data.injuryRisk.vulnerableAreas && data.injuryRisk.vulnerableAreas.length > 0 && (
            <View style={styles.detailInfoRow}>
              <Text style={styles.detailInfoLabel}>취약 부위</Text>
              <Text style={styles.detailInfoNote}>{data.injuryRisk.vulnerableAreas.join(", ")}</Text>
            </View>
          )}
          {data.injuryRisk.details && (
            <Text style={styles.detailText}>{data.injuryRisk.details}</Text>
          )}
        </View>
      )}

      {data.corrections && data.corrections.length > 0 && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>교정 사항</Text>
          {data.corrections.map((c: any, i: number) => (
            <View key={i} style={styles.detailCorrectionCard}>
              <View style={styles.detailCorrectionHeader}>
                <Text style={styles.detailCorrectionArea}>{c.area}</Text>
                <View style={[styles.detailPriorityBadge, { backgroundColor: c.priority === "높음" ? Colors.danger : c.priority === "보통" ? Colors.warning : Colors.info }]}>
                  <Text style={styles.detailPriorityText}>{c.priority}</Text>
                </View>
              </View>
              <Text style={styles.detailCorrectionIssue}>{c.issue}</Text>
              <Text style={styles.detailCorrectionFix}>{c.fix}</Text>
            </View>
          ))}
        </View>
      )}

      {data.goodPoints && data.goodPoints.length > 0 && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>잘하고 있는 점</Text>
          {data.goodPoints.map((p: string, i: number) => (
            <View key={i} style={styles.detailRecItem}>
              <Ionicons name="checkmark-circle" size={18} color={Colors.success} />
              <Text style={styles.detailRecText}>{p}</Text>
            </View>
          ))}
        </View>
      )}

      {data.recommendations && data.recommendations.length > 0 && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>추천사항</Text>
          {data.recommendations.map((r: string, i: number) => (
            <View key={i} style={styles.detailRecItem}>
              <View style={styles.detailRecNum}><Text style={styles.detailRecNumText}>{i + 1}</Text></View>
              <Text style={styles.detailRecText}>{r}</Text>
            </View>
          ))}
        </View>
      )}

      {data.summary && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>요약</Text>
          <Text style={styles.detailText}>{data.summary}</Text>
        </View>
      )}
    </>
  );
}

function StateVectorDetail({ data }: { data: any }) {
  return (
    <>
      {data.compositeScore != null && (
        <View style={styles.detailSection}>
          <View style={styles.detailBodyTypeRow}>
            <View style={[styles.detailGradeBadge, { backgroundColor: data.compositeScore >= 70 ? Colors.success : data.compositeScore >= 40 ? Colors.warning : Colors.danger }]}>
              <Text style={styles.detailGradeText}>{data.compositeGrade || data.compositeScore}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.detailSectionTitle}>종합 피트니스 점수</Text>
              <Text style={styles.detailText}>점수: {data.compositeScore}/100</Text>
            </View>
          </View>
        </View>
      )}

      {data.dimensionScores && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>항목별 점수</Text>
          {Object.entries(data.dimensionScores).map(([key, val]: [string, any]) => {
            const score = typeof val === "number" ? val : val?.score;
            if (score == null) return null;
            const labels: Record<string, string> = {
              bodyShape: "체형", gait: "보행", posture: "자세",
              workout: "운동", condition: "컨디션", nutrition: "영양",
            };
            return (
              <View key={key} style={styles.detailScoreRow}>
                <Text style={styles.detailScoreLabel}>{labels[key] || key}</Text>
                <View style={styles.detailScoreBarWrap}>
                  <View style={styles.detailScoreBarBg}>
                    <View style={[styles.detailScoreBarFill, { width: `${score}%`, backgroundColor: score >= 70 ? Colors.success : score >= 40 ? Colors.warning : Colors.danger }]} />
                  </View>
                  <Text style={[styles.detailScoreVal, { color: score >= 70 ? Colors.success : score >= 40 ? Colors.warning : Colors.danger }]}>{score}</Text>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {data.weeklyPlan && Array.isArray(data.weeklyPlan) && data.weeklyPlan.length > 0 && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>주간 운동 계획</Text>
          {data.weeklyPlan.map((day: any, i: number) => (
            <View key={i} style={styles.detailInfoRow}>
              <Text style={styles.detailInfoLabel}>{day.day || `Day ${i + 1}`}</Text>
              <Text style={styles.detailInfoNote}>{typeof day === "string" ? day : day.exercises || day.description || JSON.stringify(day)}</Text>
            </View>
          ))}
        </View>
      )}

      {data.correctionProgram && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>교정 프로그램</Text>
          {Array.isArray(data.correctionProgram) ? data.correctionProgram.map((item: any, i: number) => (
            <View key={i} style={styles.detailRecItem}>
              <View style={styles.detailRecNum}><Text style={styles.detailRecNumText}>{i + 1}</Text></View>
              <Text style={styles.detailRecText}>{typeof item === "string" ? item : item.description || item.exercise || JSON.stringify(item)}</Text>
            </View>
          )) : (
            <Text style={styles.detailText}>{typeof data.correctionProgram === "string" ? data.correctionProgram : JSON.stringify(data.correctionProgram, null, 2)}</Text>
          )}
        </View>
      )}

      {data.nutritionPlan && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>영양 계획</Text>
          {Array.isArray(data.nutritionPlan) ? data.nutritionPlan.map((item: any, i: number) => (
            <View key={i} style={styles.detailRecItem}>
              <Ionicons name="nutrition" size={16} color={Colors.success} />
              <Text style={styles.detailRecText}>{typeof item === "string" ? item : item.description || JSON.stringify(item)}</Text>
            </View>
          )) : (
            <Text style={styles.detailText}>{typeof data.nutritionPlan === "string" ? data.nutritionPlan : JSON.stringify(data.nutritionPlan, null, 2)}</Text>
          )}
        </View>
      )}

      {data.injuryRiskAssessment && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>부상 위험 평가</Text>
          <Text style={styles.detailText}>{typeof data.injuryRiskAssessment === "string" ? data.injuryRiskAssessment : JSON.stringify(data.injuryRiskAssessment, null, 2)}</Text>
        </View>
      )}

      {data.predictions && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>체형 변화 예측</Text>
          {Object.entries(data.predictions).map(([key, val]: [string, any]) => (
            <View key={key} style={styles.detailInfoRow}>
              <Text style={styles.detailInfoLabel}>{key}</Text>
              <Text style={styles.detailInfoNote}>{typeof val === "string" ? val : JSON.stringify(val)}</Text>
            </View>
          ))}
        </View>
      )}

      {data.summary && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>요약</Text>
          <Text style={styles.detailText}>{data.summary}</Text>
        </View>
      )}
    </>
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

  filterRow: {
    flexDirection: "row", paddingHorizontal: 16, gap: 8, marginBottom: 8,
  },
  filterBtn: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  filterBtnActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  filterBtnText: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary },
  filterBtnTextActive: { color: Colors.white },

  compareBtn: {
    marginHorizontal: 16, marginBottom: 8, height: 48, borderRadius: 14,
    backgroundColor: Colors.primary,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
  },
  compareBtnDisabled: { opacity: 0.5 },
  compareBtnText: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.white },

  selectHint: {
    textAlign: "center", fontSize: 13, fontFamily: "Pretendard-Regular",
    color: Colors.textMuted, marginBottom: 12, paddingHorizontal: 16,
  },

  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 80 },
  loadingText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 12 },

  emptyWrap: { alignItems: "center", paddingTop: 80, paddingHorizontal: 32, gap: 12 },
  emptyTitle: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text },
  emptyDesc: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textMuted, textAlign: "center", lineHeight: 22 },

  recordCard: {
    marginHorizontal: 16, marginBottom: 10, padding: 16, borderRadius: 14,
    backgroundColor: Colors.card, borderWidth: 1.5, borderColor: Colors.cardBorder,
  },
  recordCardSelected: { borderColor: Colors.accent, backgroundColor: Colors.accent + "08" },
  recordHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10,
  },
  recordHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  recordCheckbox: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.textMuted,
    alignItems: "center", justifyContent: "center",
  },
  recordCheckboxChecked: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  recordType: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text },
  recordDate: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textMuted },

  recordBody: { gap: 8 },
  recordBodyTypeRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  miniBodyBadge: {
    width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center",
  },
  miniBodyLetter: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.white },
  miniGradeBadge: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8,
  },
  miniGradeText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.white },
  recordSummary: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, flex: 1, lineHeight: 20 },

  recordScoresRow: { flexDirection: "row", gap: 16, marginTop: 4 },
  miniScore: { alignItems: "center" },
  miniScoreLabel: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.textMuted },
  miniScoreValue: { fontSize: 14, fontFamily: "Pretendard-Medium" },

  comparisonContainer: { marginBottom: 20 },
  comparisonHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
    marginHorizontal: 16, marginBottom: 12, paddingVertical: 16,
    borderRadius: 16, backgroundColor: Colors.card,
    borderWidth: 2, borderColor: Colors.accent,
  },
  comparisonTitle: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text },

  compCard: {
    marginHorizontal: 16, marginBottom: 10, padding: 16, borderRadius: 14,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  compCardTitle: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 10 },
  compCardText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 22 },

  bodyChangeRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10 },
  bodyChangeBadge: {
    width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center",
  },
  bodyChangeLetter: { fontSize: 20, fontFamily: "Pretendard-Medium", color: Colors.white },

  changeItem: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 8 },
  changeItemText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1, lineHeight: 20 },

  postureChangeRow: { marginBottom: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  postureChangeArea: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.text, marginBottom: 4 },
  postureChangeScores: { flexDirection: "row", alignItems: "center", gap: 8 },
  postureChangeScore: { fontSize: 16, fontFamily: "Pretendard-Medium" },
  postureChangeNote: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 4 },

  recNum: {
    width: 22, height: 22, borderRadius: 11, backgroundColor: Colors.accent,
    alignItems: "center", justifyContent: "center",
  },
  recNumText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.white },

  motivationCard: {
    borderColor: Colors.accent, flexDirection: "row", alignItems: "center", gap: 12,
  },
  motivationText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text, flex: 1, lineHeight: 22 },

  clearCompBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    marginHorizontal: 16, marginTop: 8, paddingVertical: 12,
  },
  clearCompBtnText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.textMuted },

  recordHeaderRight: { flexDirection: "row", alignItems: "center", gap: 4 },

  detailContainer: { flex: 1, backgroundColor: Colors.background },
  detailHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: Colors.card,
    borderBottomWidth: 1, borderBottomColor: Colors.cardBorder,
  },
  detailHeaderCenter: { flexDirection: "row", alignItems: "center", gap: 6 },
  detailTitle: { fontSize: 17, fontFamily: "Pretendard-Medium", color: Colors.text },
  detailDate: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textMuted },
  detailScroll: { flex: 1 },

  detailEmpty: { alignItems: "center", paddingTop: 80, gap: 12 },
  detailEmptyText: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.textMuted },

  detailSection: {
    marginHorizontal: 16, marginTop: 16, padding: 16, borderRadius: 14,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  detailSectionTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 10 },
  detailText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 22 },

  detailBodyTypeRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  detailBodyBadge: {
    width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center",
  },
  detailBodyLetter: { fontSize: 22, fontFamily: "Pretendard-Medium", color: Colors.white },

  detailGradeBadge: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 10 },
  detailGradeText: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.white },

  detailScoreRow: { marginBottom: 12 },
  detailScoreLabel: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.text, marginBottom: 4 },
  detailScoreBarWrap: { flexDirection: "row", alignItems: "center", gap: 8 },
  detailScoreBarBg: { flex: 1, height: 8, borderRadius: 4, backgroundColor: Colors.divider },
  detailScoreBarFill: { height: 8, borderRadius: 4 },
  detailScoreVal: { fontSize: 14, fontFamily: "Pretendard-Medium", minWidth: 36 },
  detailScoreNote: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 2 },

  detailInfoRow: { marginBottom: 10, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  detailInfoLabel: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.textMuted, marginBottom: 2 },
  detailInfoValue: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text },
  detailInfoNote: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20, marginTop: 2 },

  detailRecItem: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 8 },
  detailRecNum: {
    width: 22, height: 22, borderRadius: 11, backgroundColor: Colors.accent,
    alignItems: "center", justifyContent: "center", marginTop: 1,
  },
  detailRecNumText: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.white },
  detailRecText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text, flex: 1, lineHeight: 20 },

  detailCorrectionCard: {
    marginBottom: 12, padding: 12, borderRadius: 10,
    backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.inputBorder,
  },
  detailCorrectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  detailCorrectionArea: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text },
  detailPriorityBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  detailPriorityText: { fontSize: 11, fontFamily: "Pretendard-SemiBold", color: Colors.white },
  detailCorrectionIssue: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.danger, marginBottom: 4 },
  detailCorrectionFix: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20 },
});
