import { Ionicons, MaterialCommunityIcons } from "@/lib/icons";
import React, { useState } from "react";
import {
  StyleSheet, Text, View, ScrollView, Pressable, Platform,
  TextInput, Alert, ActivityIndicator, Modal, KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import Colors, { iosShadow } from "@/constants/colors";
import { AppHeader } from "@/components/AppHeader";
import { getQueryFn, apiRequest, queryClient } from "@/lib/query-client";

const MEAL_LABELS: Record<string, string> = {
  breakfast: "아침", lunch: "점심", dinner: "저녁", snack: "간식",
};
const MEAL_ICONS: Record<string, string> = {
  breakfast: "sunny-outline", lunch: "restaurant-outline", dinner: "moon-outline", snack: "cafe-outline",
};

export default function TrainerNutritionScreen() {
  const insets = useSafeAreaInsets();
  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [dietGoal, setDietGoal] = useState({ calories: "2000", protein: "120", carbs: "200", fat: "60", notes: "" });
  const [savingGoal, setSavingGoal] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  const { data: members = [] } = useQuery<any[]>({
    queryKey: ["/api/trainer/members"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const { data: memberMeals, isLoading: mealsLoading } = useQuery<any>({
    queryKey: ["/api/trainer/members", selectedMember?.id, "meal-records"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!selectedMember?.id,
  });

  const { data: dietNote, refetch: refetchDietNote } = useQuery<any>({
    queryKey: ["/api/trainer/members", selectedMember?.id, "diet-note"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!selectedMember?.id,
  });

  const openMember = (member: any) => {
    setSelectedMember(member);
    setAiResult(null);
  };

  const openGoalModal = () => {
    if (dietNote) {
      setDietGoal({
        calories: String(dietNote.daily_calories || 2000),
        protein: String(dietNote.protein_target || 120),
        carbs: String(dietNote.carb_target || 200),
        fat: String(dietNote.fat_target || 60),
        notes: dietNote.diet_notes || "",
      });
    }
    setShowGoalModal(true);
  };

  const saveGoal = async () => {
    if (!selectedMember) return;
    setSavingGoal(true);
    try {
      await apiRequest("POST", `/api/trainer/members/${selectedMember.id}/diet-note`, {
        dailyCalories: parseInt(dietGoal.calories) || 2000,
        proteinTarget: parseInt(dietGoal.protein) || 120,
        carbTarget: parseInt(dietGoal.carbs) || 200,
        fatTarget: parseInt(dietGoal.fat) || 60,
        dietNotes: dietGoal.notes,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/trainer/members", selectedMember.id, "diet-note"] });
      setShowGoalModal(false);
      Alert.alert("저장 완료", "식단 목표가 저장되었습니다.");
    } catch {
      Alert.alert("오류", "저장에 실패했어요.");
    } finally {
      setSavingGoal(false);
    }
  };

  const generateAiDietPlan = async () => {
    if (!selectedMember) return;
    setLoadingAi(true);
    setAiResult(null);
    try {
      const goal = dietNote ? {
        dailyCalories: dietNote.daily_calories,
        proteinTarget: dietNote.protein_target,
        carbTarget: dietNote.carb_target,
        fatTarget: dietNote.fat_target,
        dietNotes: dietNote.diet_notes,
      } : null;
      const recentMeals = memberMeals?.records?.slice(0, 10) || [];
      const res = await apiRequest("POST", `/api/ai/diet-guide`, {
        memberName: selectedMember.memberName,
        mealRecords: recentMeals,
        dietGoal: goal,
        forMember: true,
      });
      const data = await res.json();
      if (data.success) setAiResult(data.guide);
      else Alert.alert("실패", data.message || "AI 분석 중 오류가 발생했어요.");
    } catch {
      Alert.alert("오류", "AI 식단 플랜 생성 중 오류가 발생했어요.");
    } finally {
      setLoadingAi(false);
    }
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  if (selectedMember) {
    return (
      <MemberDietView
        member={selectedMember}
        meals={memberMeals}
        mealsLoading={mealsLoading}
        dietNote={dietNote}
        aiResult={aiResult}
        loadingAi={loadingAi}
        topPad={topPad}
        insets={insets}
        onBack={() => { setSelectedMember(null); setAiResult(null); }}
        onSetGoal={openGoalModal}
        onGenerateAi={generateAiDietPlan}
        showGoalModal={showGoalModal}
        dietGoal={dietGoal}
        setDietGoal={setDietGoal}
        savingGoal={savingGoal}
        onSaveGoal={saveGoal}
        onCloseGoal={() => setShowGoalModal(false)}
      />
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader standalone />

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: Platform.OS === "web" ? 34 + 80 : insets.bottom + 80 }}>
        <Text style={styles.sectionLabel}>{(members as any[]).length}명의 회원</Text>

        {(members as any[]).length === 0 ? (
          <View style={[styles.emptyCard, iosShadow]}>
            <MaterialCommunityIcons name="food-apple" size={32} color={Colors.textMuted} />
            <Text style={styles.emptyText}>등록된 회원이 없어요</Text>
          </View>
        ) : (
          (members as any[]).map((member: any) => (
            <Pressable key={member.id} style={[styles.memberCard, iosShadow]} onPress={() => openMember(member)}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{member.memberName?.charAt(0) || "?"}</Text>
              </View>
              <View style={styles.memberInfo}>
                <Text style={styles.memberName}>{member.memberName}</Text>
                {member.memberEmail ? <Text style={styles.memberDetail}>{member.memberEmail}</Text> : null}
              </View>
              <View style={styles.memberRight}>
                <MaterialCommunityIcons name="food-fork-drink" size={18} color={Colors.accent} />
                <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} style={{ marginTop: 2 }} />
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

function MemberDietView({ member, meals, mealsLoading, dietNote, aiResult, loadingAi, topPad, insets, onBack, onSetGoal, onGenerateAi, showGoalModal, dietGoal, setDietGoal, savingGoal, onSaveGoal, onCloseGoal }: any) {
  const records: any[] = meals?.records || [];
  const summary = meals?.summary || null;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <Pressable onPress={onBack} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.title}>{member.memberName} 식단</Text>
        <Pressable onPress={onSetGoal} style={styles.goalBtn}>
          <Ionicons name="settings-outline" size={20} color={Colors.primary} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Platform.OS === "web" ? 34 + 80 : insets.bottom + 80 }}
        showsVerticalScrollIndicator={false}
      >
        {dietNote && (
          <View style={[styles.goalCard, iosShadow]}>
            <View style={styles.goalHeader}>
              <Ionicons name="flag" size={18} color={Colors.primary} />
              <Text style={styles.goalTitle}>설정된 식단 목표</Text>
            </View>
            <View style={styles.macroRow}>
              <MacroBadge label="칼로리" value={`${dietNote.daily_calories}`} unit="kcal" color={Colors.accent} />
              <MacroBadge label="단백질" value={`${dietNote.protein_target}`} unit="g" color="#34C759" />
              <MacroBadge label="탄수화물" value={`${dietNote.carb_target}`} unit="g" color="#007AFF" />
              <MacroBadge label="지방" value={`${dietNote.fat_target}`} unit="g" color="#FF9500" />
            </View>
            {dietNote.diet_notes ? (
              <Text style={styles.dietNoteText}>{dietNote.diet_notes}</Text>
            ) : null}
          </View>
        )}

        {summary && (
          <View style={[styles.summaryCard, iosShadow]}>
            <Text style={styles.summaryTitle}>최근 7일 영양 평균</Text>
            <View style={styles.macroRow}>
              <MacroBadge label="평균 칼로리" value={`${Math.round(summary.avgCalories || 0)}`} unit="kcal" color={Colors.accent} />
              <MacroBadge label="평균 단백질" value={`${Math.round(summary.avgProtein || 0)}`} unit="g" color="#34C759" />
              <MacroBadge label="평균 탄수화물" value={`${Math.round(summary.avgCarbs || 0)}`} unit="g" color="#007AFF" />
              <MacroBadge label="평균 지방" value={`${Math.round(summary.avgFat || 0)}`} unit="g" color="#FF9500" />
            </View>
            <Text style={styles.summaryCount}>{summary.recordCount || 0}건 기록 분석</Text>
          </View>
        )}

        <Pressable
          style={[styles.aiBtn, loadingAi && { opacity: 0.6 }]}
          onPress={onGenerateAi}
          disabled={loadingAi}
        >
          {loadingAi ? (
            <ActivityIndicator color={Colors.white} size="small" />
          ) : (
            <MaterialCommunityIcons name="food-apple" size={18} color={Colors.white} />
          )}
          <Text style={styles.aiBtnText}>
            {loadingAi ? "AI 분석 중..." : "AI 맞춤 식단 플랜 생성"}
          </Text>
        </Pressable>

        {aiResult && <AiDietGuideResult guide={aiResult} />}

        <Text style={styles.sectionLabel}>최근 식단 기록</Text>
        {mealsLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginTop: 20 }} />
        ) : records.length === 0 ? (
          <View style={[styles.emptyCard, iosShadow]}>
            <MaterialCommunityIcons name="food-off" size={28} color={Colors.textMuted} />
            <Text style={styles.emptyText}>아직 식단 기록이 없어요</Text>
          </View>
        ) : (
          records.slice(0, 14).map((record: any) => (
            <View key={record.id} style={[styles.mealRecord, iosShadow]}>
              <View style={styles.mealRecordHeader}>
                <Ionicons name={(MEAL_ICONS[record.meal_type] || "restaurant-outline") as any} size={16} color={Colors.accent} />
                <Text style={styles.mealRecordType}>{MEAL_LABELS[record.meal_type] || record.meal_type}</Text>
                <Text style={styles.mealRecordDate}>{record.meal_date}</Text>
                <Text style={styles.mealRecordCal}>{Math.round(record.total_calories)} kcal</Text>
              </View>
              <View style={styles.mealNutrients}>
                <Text style={styles.mealNutrient}>단백질 {Math.round(record.protein)}g</Text>
                <Text style={styles.mealNutrientDot}>·</Text>
                <Text style={styles.mealNutrient}>탄수화물 {Math.round(record.carbs)}g</Text>
                <Text style={styles.mealNutrientDot}>·</Text>
                <Text style={styles.mealNutrient}>지방 {Math.round(record.fat)}g</Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Modal visible={showGoalModal} animationType="slide" transparent>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>식단 목표 설정</Text>
              <Pressable onPress={onCloseGoal}><Ionicons name="close" size={24} color={Colors.text} /></Pressable>
            </View>
            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>일일 칼로리 목표 (kcal)</Text>
              <TextInput style={styles.modalInput} keyboardType="numeric" value={dietGoal.calories} onChangeText={(v) => setDietGoal((p: any) => ({ ...p, calories: v }))} />
              <Text style={styles.fieldLabel}>단백질 목표 (g)</Text>
              <TextInput style={styles.modalInput} keyboardType="numeric" value={dietGoal.protein} onChangeText={(v) => setDietGoal((p: any) => ({ ...p, protein: v }))} />
              <Text style={styles.fieldLabel}>탄수화물 목표 (g)</Text>
              <TextInput style={styles.modalInput} keyboardType="numeric" value={dietGoal.carbs} onChangeText={(v) => setDietGoal((p: any) => ({ ...p, carbs: v }))} />
              <Text style={styles.fieldLabel}>지방 목표 (g)</Text>
              <TextInput style={styles.modalInput} keyboardType="numeric" value={dietGoal.fat} onChangeText={(v) => setDietGoal((p: any) => ({ ...p, fat: v }))} />
              <Text style={styles.fieldLabel}>식단 메모</Text>
              <TextInput style={[styles.modalInput, { minHeight: 70, textAlignVertical: "top" }]} multiline value={dietGoal.notes} onChangeText={(v) => setDietGoal((p: any) => ({ ...p, notes: v }))} placeholder="회원에게 전달할 식단 지침" placeholderTextColor={Colors.textMuted} />
              <Pressable style={[styles.saveBtnModal, savingGoal && { opacity: 0.6 }]} onPress={onSaveGoal} disabled={savingGoal}>
                {savingGoal ? <ActivityIndicator color={Colors.white} size="small" /> : <Text style={styles.saveBtnText}>저장</Text>}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function MacroBadge({ label, value, unit, color }: { label: string; value: string; unit: string; color: string }) {
  return (
    <View style={styles.macroBadge}>
      <Text style={[styles.macroBadgeValue, { color }]}>{value}</Text>
      <Text style={styles.macroBadgeUnit}>{unit}</Text>
      <Text style={styles.macroBadgeLabel}>{label}</Text>
    </View>
  );
}

function AiDietGuideResult({ guide }: { guide: any }) {
  return (
    <View style={{ gap: 10, marginBottom: 16 }}>
      {guide.overview && (
        <View style={[styles.aiCard, iosShadow]}>
          <View style={styles.aiCardHeader}>
            <MaterialCommunityIcons name="robot" size={18} color={Colors.primary} />
            <Text style={styles.aiCardTitle}>AI 식단 분석</Text>
          </View>
          <Text style={styles.aiCardText}>{guide.overview}</Text>
        </View>
      )}

      {guide.dailyPlan?.length > 0 && (
        <View style={[styles.aiCard, iosShadow]}>
          <Text style={styles.aiCardTitle}>추천 하루 식단</Text>
          {guide.dailyPlan.map((meal: any, i: number) => (
            <View key={i} style={styles.mealPlanItem}>
              <View style={styles.mealPlanHeader}>
                <Text style={styles.mealPlanType}>{meal.mealType}</Text>
                <Text style={styles.mealPlanCal}>{meal.calories} kcal</Text>
              </View>
              <Text style={styles.mealPlanFoods}>{meal.foods?.join(", ")}</Text>
            </View>
          ))}
        </View>
      )}

      {guide.improvements?.length > 0 && (
        <View style={[styles.aiCard, iosShadow]}>
          <Text style={styles.aiCardTitle}>개선 포인트</Text>
          {guide.improvements.map((imp: string, i: number) => (
            <View key={i} style={styles.bulletRow}>
              <Ionicons name="arrow-forward-circle" size={14} color={Colors.accent} />
              <Text style={styles.bulletText}>{imp}</Text>
            </View>
          ))}
        </View>
      )}

      {guide.supplements?.length > 0 && (
        <View style={[styles.aiCard, iosShadow]}>
          <Text style={styles.aiCardTitle}>보충제 권장</Text>
          {guide.supplements.map((s: string, i: number) => (
            <View key={i} style={styles.bulletRow}>
              <MaterialCommunityIcons name="pill" size={14} color="#AF52DE" />
              <Text style={styles.bulletText}>{s}</Text>
            </View>
          ))}
        </View>
      )}

      {guide.cautions?.length > 0 && (
        <View style={[styles.aiCard, iosShadow, { borderLeftWidth: 3, borderLeftColor: Colors.warning }]}>
          <Text style={styles.aiCardTitle}>주의사항</Text>
          {guide.cautions.map((c: string, i: number) => (
            <View key={i} style={styles.bulletRow}>
              <Ionicons name="warning" size={14} color={Colors.warning} />
              <Text style={styles.bulletText}>{c}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 12 },
  backBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  goalBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 20, fontFamily: "Pretendard-Medium", color: Colors.text, flex: 1, marginLeft: 4 },
  sectionLabel: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textMuted, marginTop: 16, marginBottom: 8 },

  emptyCard: { backgroundColor: Colors.card, borderRadius: 14, padding: 32, alignItems: "center", gap: 8 },
  emptyText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textMuted },

  memberCard: { backgroundColor: Colors.card, borderRadius: 12, padding: 14, flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.white },
  memberInfo: { flex: 1 },
  memberName: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  memberDetail: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 1 },
  memberRight: { flexDirection: "row", alignItems: "center", gap: 4 },

  goalCard: { backgroundColor: Colors.card, borderRadius: 16, padding: 16, marginBottom: 12 },
  goalHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  goalTitle: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text },

  summaryCard: { backgroundColor: Colors.card, borderRadius: 16, padding: 16, marginBottom: 12 },
  summaryTitle: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 12 },
  summaryCount: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, textAlign: "center", marginTop: 8 },

  macroRow: { flexDirection: "row", justifyContent: "space-around" },
  macroBadge: { alignItems: "center", gap: 2 },
  macroBadgeValue: { fontSize: 18, fontFamily: "Pretendard-Medium" },
  macroBadgeUnit: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  macroBadgeLabel: { fontSize: 10, fontFamily: "Pretendard-Medium", color: Colors.textMuted },

  aiBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 14, marginBottom: 12,
  },
  aiBtnText: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.white },

  aiCard: { backgroundColor: Colors.card, borderRadius: 14, padding: 14, gap: 8 },
  aiCardHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  aiCardTitle: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text },
  aiCardText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20 },
  mealPlanItem: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: Colors.separator },
  mealPlanHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  mealPlanType: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  mealPlanCal: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.accent },
  mealPlanFoods: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 3 },
  bulletRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  bulletText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, flex: 1, lineHeight: 18 },

  mealRecord: { backgroundColor: Colors.card, borderRadius: 12, padding: 12, marginBottom: 8 },
  mealRecordHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  mealRecordType: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.text, flex: 1 },
  mealRecordDate: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  mealRecordCal: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.accent },
  mealNutrients: { flexDirection: "row", alignItems: "center", marginTop: 6, paddingLeft: 22 },
  mealNutrient: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  mealNutrientDot: { fontSize: 11, color: Colors.textMuted, marginHorizontal: 4 },

  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  modalContent: { backgroundColor: Colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "80%" },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  modalTitle: { fontSize: 17, fontFamily: "Pretendard-Medium", color: Colors.text },
  modalBody: { padding: 16 },
  fieldLabel: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary, marginBottom: 6, marginTop: 12 },
  modalInput: {
    backgroundColor: Colors.inputBg, borderRadius: 10, borderWidth: 1, borderColor: Colors.inputBorder,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text,
  },
  saveBtnModal: { backgroundColor: Colors.primaryLight, borderRadius: 12, height: 46, alignItems: "center", justifyContent: "center", marginTop: 20, marginBottom: 20, flexDirection: "row", gap: 8 },
  saveBtnText: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.white },
  dietNoteText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, lineHeight: 20, marginTop: 4 },
});
