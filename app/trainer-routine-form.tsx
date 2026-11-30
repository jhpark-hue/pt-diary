import { Ionicons } from "@/lib/icons";
import React, { useState, useEffect } from "react";
import {
  StyleSheet, Text, View, ScrollView, Platform, Pressable, TextInput,
  Alert, KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { navGoBack } from "@/src/navigation/navigationRef";
import { useQuery, useMutation } from "@tanstack/react-query";
import Colors from "@/constants/colors";
import { getQueryFn, apiRequest, queryClient } from "@/lib/query-client";
import { v4 as uuidv4 } from "uuid";
import type { RoutineExercise } from "@/types/workout";

const BODY_PARTS = ["가슴", "등", "어깨", "하체", "팔", "코어", "전신", "유산소", "스트레칭"];

export default function TrainerRoutineFormScreen() {
  const insets = useSafeAreaInsets();
  const { id } = ((useRoute<any>().params ?? {}) as any);
  const isEdit = !!id;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [exercises, setExercises] = useState<RoutineExercise[]>([]);
  const [saving, setSaving] = useState(false);

  const { data: routine } = useQuery<any>({
    queryKey: [`/api/trainer/routines`],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: isEdit,
  });

  useEffect(() => {
    if (isEdit && routine && Array.isArray(routine)) {
      const found = routine.find((r: any) => r.id === id);
      if (found) {
        setTitle(found.title || "");
        setDescription(found.description || "");
        setExercises(found.exercises || []);
      }
    }
  }, [routine, id]);

  const addExercise = () => {
    setExercises([...exercises, {
      id: uuidv4(),
      name: "",
      bodyPart: "가슴",
      sets: 3,
      reps: 10,
      weight: 0,
      restSeconds: 60,
      restAfter: "1분 30초",
      notes: "",
    }]);
  };

  const updateExercise = (idx: number, updates: Partial<RoutineExercise>) => {
    const newExercises = [...exercises];
    newExercises[idx] = { ...newExercises[idx], ...updates };
    setExercises(newExercises);
  };

  const removeExercise = (idx: number) => {
    setExercises(exercises.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert("알림", "루틴 제목을 입력해 주세요.");
      return;
    }
    if (exercises.length === 0) {
      Alert.alert("알림", "최소 1개 이상의 운동을 추가해 주세요.");
      return;
    }
    const hasEmptyNames = exercises.some(e => !e.name.trim());
    if (hasEmptyNames) {
      Alert.alert("알림", "모든 운동의 이름을 입력해 주세요.");
      return;
    }

    setSaving(true);
    try {
      const data = {
        title: title.trim(),
        description: description.trim() || null,
        exercises,
      };
      if (isEdit) {
        await apiRequest("PUT", `/api/trainer/routines/${id}`, data);
      } else {
        await apiRequest("POST", "/api/trainer/routines", data);
      }
      queryClient.invalidateQueries({ queryKey: ["/api/trainer/routines"] });
      navGoBack();
    } catch (err) {
      Alert.alert("오류", "저장 중 오류가 발생했어요.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={[styles.header, {
        paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 + 8,
      }]}>
        <Pressable onPress={() => navGoBack()} style={styles.backBtn}>
          <Ionicons name="close" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{isEdit ? "루틴 수정" : "루틴 만들기"}</Text>
        <Pressable style={[styles.saveHeaderBtn, saving && { opacity: 0.6 }]} onPress={handleSave} disabled={saving}>
          <Text style={styles.saveHeaderBtnText}>{saving ? "저장 중..." : "저장"}</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={{
          paddingBottom: Platform.OS === "web" ? 34 + 20 : insets.bottom + 20,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.section}>
          <Text style={styles.fieldLabel}>루틴 이름 *</Text>
          <TextInput
            style={styles.input}
            placeholder="예: 상체 기본 루틴"
            placeholderTextColor={Colors.textMuted}
            value={title}
            onChangeText={setTitle}
          />

          <Text style={styles.fieldLabel}>설명</Text>
          <TextInput
            style={[styles.input, styles.textarea]}
            placeholder="루틴에 대한 설명"
            placeholderTextColor={Colors.textMuted}
            value={description}
            onChangeText={setDescription}
            multiline
          />
        </View>

        <View style={styles.exerciseHeader}>
          <Text style={styles.sectionTitle}>운동 목록 ({exercises.length})</Text>
          <Pressable style={styles.addExBtn} onPress={addExercise} testID="add-exercise">
            <Ionicons name="add" size={18} color={Colors.white} />
            <Text style={styles.addExBtnText}>추가</Text>
          </Pressable>
        </View>

        {exercises.map((ex, idx) => (
          <View key={ex.id} style={styles.exerciseCard}>
            <View style={styles.exHeaderRow}>
              <Text style={styles.exNumber}>#{idx + 1}</Text>
              <Pressable onPress={() => removeExercise(idx)} style={styles.removeBtn}>
                <Ionicons name="trash-outline" size={16} color={Colors.danger} />
              </Pressable>
            </View>

            <TextInput
              style={styles.input}
              placeholder="운동 이름 *"
              placeholderTextColor={Colors.textMuted}
              value={ex.name}
              onChangeText={(t) => updateExercise(idx, { name: t })}
            />

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bodyPartRow}>
              {BODY_PARTS.map(bp => (
                <Pressable key={bp} style={[styles.bpChip, ex.bodyPart === bp && styles.bpChipSelected]} onPress={() => updateExercise(idx, { bodyPart: bp })}>
                  <Text style={[styles.bpChipText, ex.bodyPart === bp && styles.bpChipTextSelected]}>{bp}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.numRow}>
              <View style={styles.numField}>
                <Text style={styles.numLabel}>세트</Text>
                <TextInput
                  style={styles.numInput}
                  value={String(ex.sets)}
                  onChangeText={(t) => updateExercise(idx, { sets: parseInt(t) || 0 })}
                  keyboardType="number-pad"
                />
              </View>
              <View style={styles.numField}>
                <Text style={styles.numLabel}>횟수</Text>
                <TextInput
                  style={styles.numInput}
                  value={String(ex.reps)}
                  onChangeText={(t) => updateExercise(idx, { reps: parseInt(t) || 0 })}
                  keyboardType="number-pad"
                />
              </View>
              <View style={styles.numField}>
                <Text style={styles.numLabel}>무게(kg)</Text>
                <TextInput
                  style={styles.numInput}
                  value={String(ex.weight)}
                  onChangeText={(t) => updateExercise(idx, { weight: parseFloat(t) || 0 })}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={styles.numField}>
                <Text style={styles.numLabel}>휴식(초)</Text>
                <TextInput
                  style={styles.numInput}
                  value={String(ex.restSeconds)}
                  onChangeText={(t) => updateExercise(idx, { restSeconds: parseInt(t) || 0 })}
                  keyboardType="number-pad"
                />
              </View>
            </View>

            <View style={styles.restAfterRow}>
              <Text style={styles.restAfterLabel}>세트 간 휴식</Text>
              <TextInput
                style={styles.restAfterInput}
                placeholder="예: 1분 30초"
                placeholderTextColor={Colors.textMuted}
                value={ex.restAfter || ""}
                onChangeText={(t) => updateExercise(idx, { restAfter: t })}
              />
            </View>

            <TextInput
              style={styles.input}
              placeholder="메모 (선택)"
              placeholderTextColor={Colors.textMuted}
              value={ex.notes}
              onChangeText={(t) => updateExercise(idx, { notes: t })}
            />
          </View>
        ))}

        {exercises.length === 0 && (
          <Pressable style={styles.emptyCard} onPress={addExercise}>
            <Ionicons name="add-circle-outline" size={32} color={Colors.textMuted} />
            <Text style={styles.emptyText}>운동을 추가하세요</Text>
          </Pressable>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 17, fontFamily: "Pretendard-Medium", color: Colors.text },
  saveHeaderBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, backgroundColor: Colors.primaryLight },
  saveHeaderBtnText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.white },
  container: { flex: 1, paddingHorizontal: 20 },
  section: { marginTop: 16 },
  fieldLabel: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary, marginBottom: 6, marginTop: 12 },
  input: {
    backgroundColor: Colors.inputBg, borderRadius: 10, borderWidth: 1, borderColor: Colors.inputBorder,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text,
  },
  textarea: { minHeight: 60, textAlignVertical: "top" },
  exerciseHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    marginTop: 24, marginBottom: 12,
  },
  sectionTitle: { fontSize: 16, fontFamily: "Pretendard-Medium", color: Colors.text },
  addExBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: Colors.primaryLight,
  },
  addExBtnText: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.white },
  exerciseCard: {
    backgroundColor: Colors.card, borderRadius: 14, padding: 14,
    marginBottom: 10, borderWidth: 1, borderColor: Colors.cardBorder, gap: 10,
  },
  exHeaderRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  exNumber: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.primaryLight },
  removeBtn: { padding: 6 },
  bodyPartRow: { flexGrow: 0 },
  bpChip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8,
    backgroundColor: Colors.inputBg, marginRight: 6, borderWidth: 1, borderColor: Colors.inputBorder,
  },
  bpChipSelected: { backgroundColor: Colors.primaryLight, borderColor: Colors.primaryLight },
  bpChipText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.text },
  bpChipTextSelected: { color: Colors.white },
  numRow: { flexDirection: "row", gap: 8 },
  numField: { flex: 1 },
  numLabel: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.textSecondary, marginBottom: 4 },
  numInput: {
    backgroundColor: Colors.inputBg, borderRadius: 8, borderWidth: 1, borderColor: Colors.inputBorder,
    paddingHorizontal: 8, paddingVertical: 8, fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.text, textAlign: "center",
  },
  restAfterRow: {
    flexDirection: "row", alignItems: "center", gap: 8,
  },
  restAfterLabel: {
    fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.textSecondary, width: 80,
  },
  restAfterInput: {
    flex: 1, backgroundColor: Colors.inputBg, borderRadius: 8, borderWidth: 1, borderColor: Colors.inputBorder,
    paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.text,
  },
  emptyCard: {
    backgroundColor: Colors.card, borderRadius: 14, padding: 32,
    alignItems: "center", gap: 8, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  emptyText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
});
