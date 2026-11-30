import { Ionicons, MaterialCommunityIcons } from "@/lib/icons";
import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Platform,
  Alert,
  ActivityIndicator,
  Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "react-native";
import { hapticLight, hapticMedium, hapticSuccess } from "@/lib/haptics";
import Colors, { iosShadow } from "@/constants/colors";

import ParallaxBackground from "@/components/ParallaxBackground";
import { AppHeader } from "@/components/AppHeader";
import { AIInfoIcon } from "@/components/TabIcons";
import { getPTLessons, getPersonalExercises } from "@/lib/storage";
import type { PTLesson, PersonalExercise } from "@/lib/types";
import { GLOBAL_TAB_BAR_CONTENT_H } from "@/components/GlobalTabBar";
import { getApiUrl } from "@/lib/query-client";

const GOLD = "#D4AF37";
const IMG_HEART = require("@/assets/icons/heart.png");

type MockTrainer = {
  id: string;
  name: string;
  specialty: string[];
  experience: number;
  gym: string;
  rating: number;
  pricePerSession: string;
  certifications: string[];
  avatarColor: string;
};

const MOCK_TRAINERS: MockTrainer[] = [
  {
    id: "t1",
    name: "김민준",
    specialty: ["근력 향상", "체형 교정"],
    experience: 8,
    gym: "강남 피트니스 클럽",
    rating: 4.9,
    pricePerSession: "70,000원",
    certifications: ["NSCA-CPT", "선수 출신"],
    avatarColor: "#1B2A4A",
  },
  {
    id: "t2",
    name: "이서연",
    specialty: ["다이어트", "유산소"],
    experience: 5,
    gym: "서초 웰니스 센터",
    rating: 4.8,
    pricePerSession: "60,000원",
    certifications: ["여성 전문", "영양 상담"],
    avatarColor: "#FF6B35",
  },
  {
    id: "t3",
    name: "박지훈",
    specialty: ["재활 운동", "코어 강화"],
    experience: 12,
    gym: "용산 스포츠 센터",
    rating: 5.0,
    pricePerSession: "80,000원",
    certifications: ["물리치료사", "부상 전문"],
    avatarColor: "#34C759",
  },
  {
    id: "t4",
    name: "최유나",
    specialty: ["기능성 운동", "밸런스"],
    experience: 6,
    gym: "마포 짐",
    rating: 4.7,
    pricePerSession: "55,000원",
    certifications: ["FMS 레벨2", "임산부 전문"],
    avatarColor: "#AF52DE",
  },
  {
    id: "t5",
    name: "정현우",
    specialty: ["스포츠 퍼포먼스", "근비대"],
    experience: 10,
    gym: "송파 파워짐",
    rating: 4.9,
    pricePerSession: "75,000원",
    certifications: ["ACSM-CPT", "스포츠심리"],
    avatarColor: "#007AFF",
  },
];

type TrainerMatch = {
  trainerId: string;
  score: number;
  reason: string;
  highlightTag: string;
};

function buildUserSummary(exercises: PersonalExercise[], lessons: PTLesson[]): string {
  const totalEx = exercises.length;
  const totalVol = exercises.reduce(
    (s, e) => s + e.exercises.reduce((a, ex) => a + (ex.volume || 0), 0), 0
  );
  const bodyParts = lessons.flatMap((l) => l.bodyParts);
  const topParts = [...new Set(bodyParts)].slice(0, 5);
  const totalPT = lessons.length;

  if (totalEx === 0 && totalPT === 0) {
    return "아직 운동 기록이 없는 입문자입니다. 전반적인 기초 체력 향상과 올바른 운동 자세를 배우고 싶어합니다.";
  }

  return `총 운동 횟수: ${totalEx}회, 누적 볼륨: ${totalVol.toLocaleString()}kg, PT 수업 횟수: ${totalPT}회. 주요 운동 부위: ${topParts.length > 0 ? topParts.join(", ") : "미기록"}.`;
}

type SortMode = "default" | "ai" | "popular";

const SORT_OPTIONS: { mode: SortMode; label: string }[] = [
  { mode: "default", label: "기본순" },
  { mode: "ai", label: "AI 추천순" },
  { mode: "popular", label: "인기순" },
];

export default function AITrainerMatchScreen() {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";

  const [matches, setMatches] = useState<TrainerMatch[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiDone, setAiDone] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>("default");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [selectedTrainer, setSelectedTrainer] = useState<MockTrainer | null>(null);

  const runAiMatch = async () => {
    hapticMedium();
    setSortMenuOpen(false);
    setAiLoading(true);
    setAiDone(false);
    setSortMode("ai");
    try {
      const [lessons, exercises] = await Promise.all([getPTLessons(), getPersonalExercises()]);
      const userSummary = buildUserSummary(exercises, lessons);
      const apiUrl = new URL("/api/ai/trainer-match", getApiUrl()).toString();
      const res = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userSummary,
          trainers: MOCK_TRAINERS.map((t) => ({
            id: t.id,
            name: t.name,
            specialty: t.specialty,
            experience: t.experience,
            certifications: t.certifications,
          })),
        }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.matches)) {
        const sorted = [...data.matches].sort((a: TrainerMatch, b: TrainerMatch) => b.score - a.score);
        setMatches(sorted);
        setAiDone(true);
      } else {
        Alert.alert("오류", data.message || "AI 분석 중 오류가 발생했습니다.");
        setSortMode("default");
      }
    } catch {
      Alert.alert("오류", "서버 연결에 실패했습니다.");
      setSortMode("default");
    } finally {
      setAiLoading(false);
    }
  };

  const toggleLike = (id: string) => {
    hapticLight();
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const sortedTrainers = (() => {
    if (aiDone && sortMode === "ai") {
      return [...MOCK_TRAINERS].sort((a, b) => {
        const ma = matches.find((m) => m.trainerId === a.id)?.score ?? 0;
        const mb = matches.find((m) => m.trainerId === b.id)?.score ?? 0;
        return mb - ma;
      });
    }
    if (sortMode === "popular") {
      return [...MOCK_TRAINERS].sort((a, b) => b.rating - a.rating);
    }
    return MOCK_TRAINERS;
  })();

  const sortLabel = SORT_OPTIONS.find((o) => o.mode === sortMode)?.label ?? "기본순";

  const handleSortSelect = (mode: SortMode) => {
    setSortMenuOpen(false);
    if (mode === "ai") {
      if (!aiDone) {
        runAiMatch();
      } else {
        setSortMode("ai");
      }
    } else {
      setSortMode(mode);
    }
  };

  return (
    <View style={styles.container}>
      <ParallaxBackground />
      <AppHeader standalone title="AI 추천 트레이너" />

      {/* 드롭다운 오버레이 (외부 클릭으로 닫기) */}
      {sortMenuOpen && (
        <Pressable
          style={styles.dropdownOverlay}
          onPress={() => setSortMenuOpen(false)}
        />
      )}

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: isWeb ? GLOBAL_TAB_BAR_CONTENT_H + 34 + 24 : GLOBAL_TAB_BAR_CONTENT_H + insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 페이지 타이틀 + 정렬 버튼 */}
        <View style={styles.titleRow}>
          <Text style={styles.pageTitleText}>AI 트레이너 추천</Text>
          <View style={styles.sortWrap}>
            <Pressable
              style={styles.sortBtn}
              onPress={() => setSortMenuOpen((v) => !v)}
            >
              <Text style={styles.sortBtnText}>{sortLabel}</Text>
              <Ionicons
                name={sortMenuOpen ? "chevron-up" : "chevron-down"}
                size={13}
                color={Colors.textSecondary}
              />
            </Pressable>
            {sortMenuOpen && (
              <View style={styles.dropdown}>
                {SORT_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt.mode}
                    style={({ pressed }) => [
                      styles.dropdownItem,
                      pressed && { backgroundColor: Colors.inputBg },
                    ]}
                    onPress={() => handleSortSelect(opt.mode)}
                  >
                    <Text style={[
                      styles.dropdownItemText,
                      sortMode === opt.mode && styles.dropdownItemTextActive,
                    ]}>
                      {opt.label}
                    </Text>
                    {sortMode === opt.mode && (
                      <Ionicons name="checkmark" size={14} color={Colors.accent} />
                    )}
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </View>

        {/* 안내 문구 */}
        {!aiLoading && (
          <View style={styles.descRow}>
            <View style={{ marginTop: 3 }}>
              <AIInfoIcon />
            </View>
            <Text style={styles.descText}>
              AI 추천순을 선택하면 AI가 내 운동기록을 분석해 최적의 트레이너를 추천해요.
            </Text>
          </View>
        )}

        {/* AI 로딩 */}
        {aiLoading && (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={GOLD} />
            <Text style={styles.loadingTitle}>운동 데이터 분석 중...</Text>
            <Text style={styles.loadingSub}>AI가 최적의 트레이너를 찾고 있어요</Text>
          </View>
        )}

        {/* 트레이너 목록 */}
        {!aiLoading && (
          <View style={styles.trainerList}>
            {sortedTrainers.map((trainer) => {
              const match = matches.find((m) => m.trainerId === trainer.id);
              return (
                <TrainerCard
                  key={trainer.id}
                  trainer={trainer}
                  match={match}
                  showScore={aiDone && sortMode === "ai"}
                  liked={likedIds.has(trainer.id)}
                  onLike={() => toggleLike(trainer.id)}
                  onPress={() => {
                    hapticLight();
                    setSelectedTrainer(trainer);
                  }}
                />
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* 트레이너 상세 모달 */}
      {selectedTrainer && (
        <Modal
          visible={!!selectedTrainer}
          transparent
          animationType="slide"
          onRequestClose={() => setSelectedTrainer(null)}
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setSelectedTrainer(null)}
          />
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 24 }]}>
            {/* 핸들 */}
            <View style={styles.modalHandle} />

            {/* 헤더 */}
            <View style={styles.modalHeader}>
              <View style={[styles.modalAvatar, { backgroundColor: selectedTrainer.avatarColor }]}>
                <Text style={styles.modalAvatarText}>{selectedTrainer.name[0]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Text style={styles.modalName}>{selectedTrainer.name}</Text>
                  <Ionicons name="star" size={13} color={GOLD} />
                  <Text style={styles.modalRating}>{selectedTrainer.rating}</Text>
                </View>
                <Text style={styles.modalGym}>{selectedTrainer.gym}</Text>
              </View>
              <Pressable onPress={() => setSelectedTrainer(null)} hitSlop={10}>
                <Ionicons name="close" size={22} color={Colors.textMuted} />
              </Pressable>
            </View>

            {/* 전문 분야 */}
            <View style={styles.modalSection}>
              <Text style={styles.modalSectionTitle}>전문 분야</Text>
              <View style={styles.modalTagRow}>
                {selectedTrainer.specialty.map((s) => (
                  <View key={s} style={styles.modalTag}>
                    <Text style={styles.modalTagText}>{s}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* 경력 / 자격증 */}
            <View style={styles.modalSection}>
              <Text style={styles.modalSectionTitle}>경력 및 자격증</Text>
              <Text style={styles.modalMetaText}>경력 {selectedTrainer.experience}년</Text>
              <View style={styles.modalTagRow}>
                {selectedTrainer.certifications.map((c) => (
                  <View key={c} style={[styles.modalTag, styles.modalCertTag]}>
                    <Text style={styles.modalTagText}>{c}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* 가격 */}
            <View style={[styles.modalSection, { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }]}>
              <Text style={styles.modalSectionTitle}>PT 비용</Text>
              <Text style={styles.modalPrice}>{selectedTrainer.pricePerSession}/회</Text>
            </View>

            {/* CTA */}
            <Pressable
              style={({ pressed }) => [styles.modalCta, pressed && { opacity: 0.8 }]}
              onPress={() => {
                setSelectedTrainer(null);
                Alert.alert("PT 신청", `${selectedTrainer.name} 트레이너에게 PT 신청을 준비 중입니다.`);
              }}
            >
              <Text style={styles.modalCtaText}>PT 신청하기</Text>
            </Pressable>
          </View>
        </Modal>
      )}
    </View>
  );
}

function TrainerCard({
  trainer,
  match,
  showScore,
  liked,
  onLike,
  onPress,
}: {
  trainer: MockTrainer;
  match?: TrainerMatch;
  showScore: boolean;
  liked: boolean;
  onLike: () => void;
  onPress?: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.trainerCard, pressed && { opacity: 0.85 }]}
      onPress={() => (onPress ? onPress() : hapticLight())}
    >
      <View style={styles.cardTop}>
        {/* 아바타 */}
        <View style={[styles.avatar, { backgroundColor: trainer.avatarColor }]}>
          <Text style={styles.avatarText}>{trainer.name[0]}</Text>
        </View>

        {/* 메인 정보 */}
        <View style={styles.cardInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.trainerName}>{trainer.name}</Text>
            <Ionicons name="star" size={12} color={GOLD} />
            <Text style={styles.ratingText}>{trainer.rating}</Text>
          </View>
          <Text style={styles.gymText}>{trainer.gym}</Text>
          <View style={styles.tagRow}>
            {trainer.specialty.map((s) => (
              <View key={s} style={styles.specialtyTag}>
                <Text style={styles.specialtyTagText}>{s}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* 찜 버튼 */}
        <Pressable
          style={styles.likeBtn}
          onPress={onLike}
          hitSlop={8}
        >
          <Image
            source={IMG_HEART}
            style={[styles.heartImg, { tintColor: liked ? Colors.danger : Colors.textMuted }]}
            resizeMode="contain"
          />
        </Pressable>
      </View>

      {/* AI 매칭 이유 */}
      {showScore && match?.highlightTag && (
        <View style={styles.matchRow}>
          <View style={styles.highlightTag}>
            <MaterialCommunityIcons name="lightning-bolt" size={10} color={GOLD} />
            <Text style={styles.highlightTagText}>{match.highlightTag}</Text>
          </View>
          {match.reason ? (
            <Text style={styles.reasonText} numberOfLines={2}>{match.reason}</Text>
          ) : null}
        </View>
      )}

      {/* 하단 메타 */}
      <View style={styles.cardFooter}>
        <View style={styles.metaLeft}>
          <Ionicons name="time-outline" size={12} color={Colors.textMuted} />
          <Text style={styles.metaText}>경력 {trainer.experience}년</Text>
          {trainer.certifications.map((c) => (
            <View key={c} style={styles.certTag}>
              <Text style={styles.certTagText}>{c}</Text>
            </View>
          ))}
        </View>
        <View style={styles.priceRow}>
          {showScore && match && (
            <View style={styles.scoreChip}>
              <Text style={styles.scoreChipText}>{match.score}점</Text>
            </View>
          )}
          <Text style={styles.priceText}>{trainer.pricePerSession}/회</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { paddingHorizontal: 16, paddingTop: 20, gap: 0 },

  /* 페이지 타이틀 */
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
    zIndex: 100,
  },
  pageTitleText: {
    fontSize: 17,
    fontFamily: "Pretendard-Medium",
    color: Colors.text,
  },

  /* 안내 문구 */
  descRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 16,
  },
  descText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: Colors.textMuted,
    lineHeight: 20,
  },

  /* 로딩 */
  loadingCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 32,
    ...iosShadow,
    alignItems: "center",
    gap: 10,
    marginBottom: 20,
  },
  loadingTitle: {
    fontSize: 15,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
  },
  loadingSub: {
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary,
  },

  /* 정렬 */
  sortWrap: {
    position: "relative",
    alignItems: "flex-end",
  },
  sortBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.card,
    ...iosShadow,
  },
  sortBtnText: {
    fontSize: 13,
    fontFamily: "Pretendard-Medium",
    color: Colors.textSecondary,
  },
  dropdown: {
    position: "absolute",
    top: 34,
    right: 0,
    backgroundColor: Colors.card,
    borderRadius: 10,
    paddingVertical: 4,
    minWidth: 130,
    zIndex: 200,
    ...iosShadow,
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 8,
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  dropdownItemText: {
    fontSize: 14,
    fontFamily: "Pretendard-Regular",
    color: Colors.text,
  },
  dropdownItemTextActive: {
    fontFamily: "Pretendard-SemiBold",
    color: Colors.accent,
  },
  dropdownOverlay: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    zIndex: 99,
  },

  /* 트레이너 목록 */
  trainerList: { gap: 10 },

  /* 트레이너 카드 */
  trainerCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 14,
    ...iosShadow,
    gap: 0,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 10,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  avatarText: {
    fontSize: 22,
    fontFamily: "Pretendard-SemiBold",
    color: "#fff",
  },
  cardInfo: { flex: 1, gap: 4 },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  trainerName: {
    fontSize: 16,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
  },
  ratingText: {
    fontSize: 13,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
  },
  gymText: {
    fontSize: 12,
    fontFamily: "Pretendard-Regular",
    color: Colors.textMuted,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
    marginTop: 2,
  },
  specialtyTag: {
    backgroundColor: Colors.inputBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  specialtyTagText: {
    fontSize: 11,
    fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary,
  },
  likeBtn: { flexShrink: 0, paddingTop: 2 },
  heartImg: { width: 20, height: 20 },

  /* AI 매칭 이유 */
  matchRow: {
    backgroundColor: GOLD + "0D",
    borderRadius: 8,
    padding: 9,
    gap: 5,
    marginBottom: 10,
  },
  highlightTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    alignSelf: "flex-start",
  },
  highlightTagText: {
    fontSize: 11,
    fontFamily: "Pretendard-SemiBold",
    color: GOLD,
  },
  reasonText: {
    fontSize: 12,
    fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary,
    lineHeight: 17,
  },

  /* 카드 하단 */
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  metaLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
    flexWrap: "wrap",
  },
  metaText: {
    fontSize: 11,
    fontFamily: "Pretendard-Regular",
    color: Colors.textMuted,
  },
  certTag: {
    backgroundColor: Colors.primary + "12",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  certTagText: {
    fontSize: 10,
    fontFamily: "Pretendard-Medium",
    color: Colors.primary,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  scoreChip: {
    backgroundColor: GOLD + "18",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  scoreChipText: {
    fontSize: 11,
    fontFamily: "Pretendard-SemiBold",
    color: GOLD,
  },
  priceText: {
    fontSize: 13,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.accent,
  },

  /* 트레이너 상세 모달 */
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  modalSheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  modalHandle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D1D1D6",
    marginBottom: 14,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 6,
  },
  modalAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  modalAvatarText: {
    fontSize: 18,
    fontFamily: "Pretendard-SemiBold",
    color: "#FFFFFF",
  },
  modalName: {
    fontSize: 17,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
  },
  modalRating: {
    fontSize: 13,
    fontFamily: "Pretendard-Medium",
    color: Colors.textSecondary,
  },
  modalGym: {
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  modalSection: {
    marginTop: 16,
  },
  modalSectionTitle: {
    fontSize: 13,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  modalTagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  modalTag: {
    backgroundColor: "#F2F3F6",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  modalCertTag: {
    backgroundColor: "#EEF2FF",
  },
  modalTagText: {
    fontSize: 12,
    fontFamily: "Pretendard-Medium",
    color: Colors.text,
  },
  modalMetaText: {
    fontSize: 14,
    fontFamily: "Pretendard-Regular",
    color: Colors.text,
    marginBottom: 8,
  },
  modalPrice: {
    fontSize: 16,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.accent,
  },
  modalCta: {
    marginTop: 20,
    backgroundColor: Colors.accent,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  modalCtaText: {
    fontSize: 15,
    fontFamily: "Pretendard-SemiBold",
    color: "#FFFFFF",
  },
});
