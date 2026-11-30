import { Ionicons } from "@/lib/icons";
import React, { useState, useEffect } from "react";
import ParallaxBackground from "@/components/ParallaxBackground";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TextInput,
  Pressable,
  Platform,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { navGoBack } from "@/src/navigation/navigationRef";
import { hapticLight, hapticMedium, hapticSuccess } from "@/lib/haptics";
import Colors from "@/constants/colors";
import { getConditionChecks, saveConditionCheck } from "@/lib/storage";
import {
  generateId,
  getTodayString,
  getScoreColor,
  getScoreLabel,
  getSorenessLabel,
  getSorenessColor,
} from "@/lib/helpers";
import { CONDITION_LABELS, MUSCLE_SORENESS_LABELS } from "@/lib/types";
import type { ConditionCheck, ConditionItem } from "@/lib/types";
import { MUSCLE_INFO_MAP, type MuscleInfo } from "@/lib/muscle-info";
import { t } from "@/lib/i18n";

function createEmptyCheck(): ConditionCheck {
  return {
    id: generateId(),
    weekNumber: 1,
    date: getTodayString(),
    conditions: CONDITION_LABELS.map((label) => ({ label, score: 0 })),
    muscleSoreness: MUSCLE_SORENESS_LABELS.map((label) => ({
      label,
      score: 0,
    })),
    createdAt: Date.now(),
  };
}

export default function ConditionFormScreen() {
  const insets = useSafeAreaInsets();
  const params = ((useRoute<any>().params ?? {}) as any);
  const isEdit = !!params.id;
  const [check, setCheck] = useState<ConditionCheck>(createEmptyCheck());
  const [muscleTooltip, setMuscleTooltip] = useState<MuscleInfo | null>(null);

  useEffect(() => {
    if (params.id) {
      getConditionChecks().then((list) => {
        const found = list.find((c) => c.id === params.id);
        if (found) setCheck(found);
      });
    }
  }, [params.id]);

  const updateConditionScore = (index: number, score: number) => {
    hapticLight();
    setCheck((prev) => {
      const conditions = [...prev.conditions];
      conditions[index] = {
        ...conditions[index],
        score: conditions[index].score === score ? 0 : score,
      };
      return { ...prev, conditions };
    });
  };

  const updateSorenessScore = (index: number, score: number) => {
    hapticLight();
    setCheck((prev) => {
      const muscleSoreness = [...prev.muscleSoreness];
      muscleSoreness[index] = {
        ...muscleSoreness[index],
        score: muscleSoreness[index].score === score ? 0 : score,
      };
      return { ...prev, muscleSoreness };
    });
  };

  const handleSave = async () => {
    if (!check.date) {
      Alert.alert(t("forms.alert.title"), t("forms.alert.dateRequired"));
      return;
    }
    await saveConditionCheck(check);
    hapticSuccess();
    navGoBack();
  };

  const showMuscleInfo = (label: string) => {
    const info = MUSCLE_INFO_MAP[label];
    if (info) {
      hapticLight();
      setMuscleTooltip(info);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      <ParallaxBackground />
      <View
        style={[
          styles.container,
          { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 },
        ]}
      >
        <View style={styles.header}>
          <Pressable onPress={() => navGoBack()}>
            <Ionicons name="close" size={24} color={Colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>
            {isEdit ? t("forms.condition.editTitle") : t("forms.condition.newTitle")}
          </Text>
          <Pressable
            onPress={handleSave}
            style={({ pressed }) => [
              styles.saveBtn,
              pressed && { opacity: 0.7 },
            ]}
          >
            <Ionicons name="checkmark" size={24} color={Colors.white} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 20 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("forms.condition.sectionBasic")}</Text>
            <View style={styles.row}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t("forms.condition.date")}</Text>
                <TextInput
                  style={styles.input}
                  value={check.date}
                  onChangeText={(v) => setCheck((p) => ({ ...p, date: v }))}
                  placeholder={t("forms.condition.datePlaceholder")}
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t("forms.condition.week")}</Text>
                <TextInput
                  style={styles.input}
                  value={String(check.weekNumber)}
                  onChangeText={(v) =>
                    setCheck((p) => ({
                      ...p,
                      weekNumber: parseInt(v) || 0,
                    }))
                  }
                  keyboardType="number-pad"
                  placeholder={t("forms.condition.weekPlaceholder")}
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionTitleRow}>
              <Text style={styles.sectionTitle}>{t("forms.condition.conditionCheck")}</Text>
              <Text style={styles.sectionSubtitle}>{t("forms.condition.conditionScale")}</Text>
            </View>
            {check.conditions.map((item, idx) => (
              <ScoreRow
                key={idx}
                label={item.label}
                score={item.score}
                maxScore={5}
                onSelect={(s) => updateConditionScore(idx, s)}
                getLabel={getScoreLabel}
                getColor={getScoreColor}
              />
            ))}
          </View>

          <View style={styles.section}>
            <View style={styles.sectionTitleRow}>
              <View style={styles.sectionTitleWithHint}>
                <Text style={styles.sectionTitle}>{t("forms.condition.sorenessCheck")}</Text>
                <View style={styles.hintBadge}>
                  <Ionicons name="information-circle" size={12} color={Colors.info} />
                  <Text style={styles.hintBadgeText}>{t("forms.condition.sorenessHint")}</Text>
                </View>
              </View>
              <Text style={styles.sectionSubtitle}>{t("forms.condition.sorenessScale")}</Text>
            </View>
            {check.muscleSoreness.map((item, idx) => (
              <MuscleScoreRow
                key={idx}
                label={item.label}
                score={item.score}
                maxScore={4}
                onSelect={(s) => updateSorenessScore(idx, s)}
                onInfoPress={() => showMuscleInfo(item.label)}
                getLabel={getSorenessLabel}
                getColor={getSorenessColor}
              />
            ))}
          </View>
        </ScrollView>
      </View>

      <Modal
        visible={!!muscleTooltip}
        animationType="fade"
        transparent
        onRequestClose={() => setMuscleTooltip(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setMuscleTooltip(null)}>
          <Pressable style={styles.tooltipCard} onPress={(e) => e.stopPropagation()}>
            {muscleTooltip && (
              <>
                <View style={styles.tooltipHeader}>
                  <Text style={styles.tooltipTitle}>{muscleTooltip.label}</Text>
                  <Pressable onPress={() => setMuscleTooltip(null)} hitSlop={8}>
                    <Ionicons name="close-circle" size={24} color={Colors.textMuted} />
                  </Pressable>
                </View>

                <Image source={muscleTooltip.image} style={styles.tooltipImage} resizeMode="contain" />

                <View style={styles.tooltipInfoSection}>
                  <View style={styles.tooltipInfoRow}>
                    <Ionicons name="location" size={16} color={Colors.accent} />
                    <Text style={styles.tooltipInfoLabel}>{t("forms.condition.tooltipLocation")}</Text>
                  </View>
                  <Text style={styles.tooltipInfoText}>{muscleTooltip.location}</Text>
                </View>

                <View style={styles.tooltipInfoSection}>
                  <View style={styles.tooltipInfoRow}>
                    <Ionicons name="body" size={16} color={Colors.info} />
                    <Text style={styles.tooltipInfoLabel}>{t("forms.condition.tooltipDescription")}</Text>
                  </View>
                  <Text style={styles.tooltipInfoText}>{muscleTooltip.description}</Text>
                </View>

                <View style={styles.tooltipInfoSection}>
                  <View style={styles.tooltipInfoRow}>
                    <Ionicons name="barbell" size={16} color={Colors.success} />
                    <Text style={styles.tooltipInfoLabel}>{t("forms.condition.tooltipExercises")}</Text>
                  </View>
                  <Text style={styles.tooltipInfoText}>{muscleTooltip.exercises}</Text>
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function ScoreRow({
  label,
  score,
  maxScore,
  onSelect,
  getLabel,
  getColor,
}: {
  label: string;
  score: number;
  maxScore: number;
  onSelect: (s: number) => void;
  getLabel: (s: number) => string;
  getColor: (s: number) => string;
}) {
  return (
    <View style={styles.scoreRow}>
      <Text style={styles.scoreLabel} numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.scoreBtns}>
        {Array.from({ length: maxScore }, (_, i) => i + 1).map((s) => (
          <Pressable
            key={s}
            style={[
              styles.scoreBtn,
              score === s && { backgroundColor: getColor(s) },
            ]}
            onPress={() => onSelect(s)}
          >
            <Text
              style={[
                styles.scoreBtnText,
                score === s && { color: Colors.white },
              ]}
            >
              {s}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function MuscleScoreRow({
  label,
  score,
  maxScore,
  onSelect,
  onInfoPress,
  getLabel,
  getColor,
}: {
  label: string;
  score: number;
  maxScore: number;
  onSelect: (s: number) => void;
  onInfoPress: () => void;
  getLabel: (s: number) => string;
  getColor: (s: number) => string;
}) {
  return (
    <View style={styles.scoreRow}>
      <Pressable
        style={styles.muscleLabelBtn}
        onPress={onInfoPress}
        hitSlop={4}
      >
        <Text style={styles.muscleLabelText} numberOfLines={1}>
          {label}
        </Text>
        <Ionicons name="help-circle-outline" size={16} color={Colors.info} />
      </Pressable>
      <View style={styles.scoreBtns}>
        {Array.from({ length: maxScore }, (_, i) => i + 1).map((s) => (
          <Pressable
            key={s}
            style={[
              styles.scoreBtn,
              score === s && { backgroundColor: getColor(s) },
            ]}
            onPress={() => onSelect(s)}
          >
            <Text
              style={[
                styles.scoreBtnText,
                score === s && { color: Colors.white },
              ]}
            >
              {s}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
    backgroundColor: Colors.white,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
  },
  saveBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    gap: 24,
  },
  section: {
    gap: 10,
  },
  sectionTitleRow: {
    gap: 2,
  },
  sectionTitleWithHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  hintBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: Colors.info + "14",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  hintBadgeText: {
    fontSize: 10,
    fontFamily: "Pretendard-Medium",
    color: Colors.info,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
  },
  sectionSubtitle: {
    fontSize: 11,
    fontFamily: "Pretendard-Regular",
    color: Colors.textMuted,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  inputGroup: {
    flex: 1,
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontFamily: "Pretendard-Medium",
    color: Colors.textSecondary,
  },
  input: {
    backgroundColor: Colors.inputBg,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    fontFamily: "Pretendard-Regular",
    color: Colors.text,
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.card,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  scoreLabel: {
    fontSize: 13,
    fontFamily: "Pretendard-Medium",
    color: Colors.text,
    flex: 1,
    marginRight: 8,
  },
  muscleLabelBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flex: 1,
    marginRight: 8,
  },
  muscleLabelText: {
    fontSize: 13,
    fontFamily: "Pretendard-Medium",
    color: Colors.text,
    flexShrink: 1,
  },
  scoreBtns: {
    flexDirection: "row",
    gap: 6,
  },
  scoreBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.inputBg,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
  },
  scoreBtnText: {
    fontSize: 13,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.textSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  tooltipCard: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 20,
    width: "100%",
    maxWidth: 360,
    maxHeight: "85%",
  },
  tooltipHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  tooltipTitle: {
    fontSize: 18,
    fontFamily: "Pretendard-Medium",
    color: Colors.primary,
    flex: 1,
  },
  tooltipImage: {
    width: "100%",
    height: 200,
    borderRadius: 14,
    backgroundColor: "#1B2A4A",
    marginBottom: 16,
  },
  tooltipInfoSection: {
    marginBottom: 12,
    gap: 4,
  },
  tooltipInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  tooltipInfoLabel: {
    fontSize: 13,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
  },
  tooltipInfoText: {
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary,
    lineHeight: 20,
    paddingLeft: 22,
  },
});
