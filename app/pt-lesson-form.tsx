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
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { navGoBack } from "@/src/navigation/navigationRef";
import { hapticLight, hapticMedium, hapticSuccess } from "@/lib/haptics";
import Colors from "@/constants/colors";
import { getPTLessons, savePTLesson } from "@/lib/storage";
import { generateId, getTodayString, getDayOfWeek, calcExerciseStats } from "@/lib/helpers";
import { BODY_PARTS, EQUIPMENT } from "@/lib/types";
import type { PTLesson, ExerciseEntry, ExerciseSet } from "@/lib/types";

function createEmptyExercise(): ExerciseEntry {
  return {
    name: "",
    sets: [
      { weight: 0, reps: 0 },
      { weight: 0, reps: 0 },
      { weight: 0, reps: 0 },
    ],
    restTime: "",
    rir: "",
    volume: 0,
    lbWeight: 0,
    estimated1RM: 0,
    maxWeight: 0,
  };
}

function createEmptyLesson(): PTLesson {
  return {
    id: generateId(),
    date: getTodayString(),
    dayOfWeek: getDayOfWeek(getTodayString()),
    sessionNumber: 1,
    bodyParts: [],
    equipment: [],
    warmUp: "",
    exercises: [createEmptyExercise()],
    comment: "",
    createdAt: Date.now(),
  };
}

export default function PTLessonFormScreen() {
  const insets = useSafeAreaInsets();
  const params = ((useRoute<any>().params ?? {}) as any);
  const isEdit = !!params.id;
  const [lesson, setLesson] = useState<PTLesson>(createEmptyLesson());

  useEffect(() => {
    if (params.id) {
      getPTLessons().then((lessons) => {
        const found = lessons.find((l) => l.id === params.id);
        if (found) setLesson(found);
      });
    }
  }, [params.id]);

  const toggleBodyPart = (part: string) => {
    setLesson((prev) => ({
      ...prev,
      bodyParts: prev.bodyParts.includes(part)
        ? prev.bodyParts.filter((p) => p !== part)
        : [...prev.bodyParts, part],
    }));
  };

  const toggleEquipment = (eq: string) => {
    setLesson((prev) => ({
      ...prev,
      equipment: prev.equipment.includes(eq)
        ? prev.equipment.filter((e) => e !== eq)
        : [...prev.equipment, eq],
    }));
  };

  const updateExercise = (index: number, field: string, value: string) => {
    setLesson((prev) => {
      const exercises = [...prev.exercises];
      exercises[index] = { ...exercises[index], [field]: value };
      return { ...prev, exercises };
    });
  };

  const updateSet = (
    exIndex: number,
    setIndex: number,
    field: "weight" | "reps",
    value: string,
  ) => {
    setLesson((prev) => {
      const exercises = [...prev.exercises];
      const sets = [...exercises[exIndex].sets];
      sets[setIndex] = { ...sets[setIndex], [field]: parseFloat(value) || 0 };
      const stats = calcExerciseStats(sets);
      exercises[exIndex] = {
        ...exercises[exIndex],
        sets,
        ...stats,
      };
      return { ...prev, exercises };
    });
  };

  const addExercise = () => {
    setLesson((prev) => ({
      ...prev,
      exercises: [...prev.exercises, createEmptyExercise()],
    }));
  };

  const removeExercise = (index: number) => {
    if (lesson.exercises.length <= 1) return;
    setLesson((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((_, i) => i !== index),
    }));
  };

  const addSet = (exIndex: number) => {
    setLesson((prev) => {
      const exercises = [...prev.exercises];
      exercises[exIndex] = {
        ...exercises[exIndex],
        sets: [...exercises[exIndex].sets, { weight: 0, reps: 0 }],
      };
      return { ...prev, exercises };
    });
  };

  const removeSet = (exIndex: number, setIndex: number) => {
    if (lesson.exercises[exIndex].sets.length <= 1) return;
    setLesson((prev) => {
      const exercises = [...prev.exercises];
      const sets = exercises[exIndex].sets.filter((_, i) => i !== setIndex);
      const stats = calcExerciseStats(sets);
      exercises[exIndex] = {
        ...exercises[exIndex],
        sets,
        ...stats,
      };
      return { ...prev, exercises };
    });
  };

  const handleSave = async () => {
    if (!lesson.date) {
      Alert.alert("알림", "날짜를 입력해 주세요.");
      return;
    }
    const updatedLesson = {
      ...lesson,
      dayOfWeek: getDayOfWeek(lesson.date),
    };
    await savePTLesson(updatedLesson);
    hapticSuccess();
    navGoBack();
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
            {isEdit ? "수업일지 수정" : "새 수업일지"}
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
            <Text style={styles.sectionTitle}>기본 정보</Text>
            <View style={styles.row}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>수업 날짜</Text>
                <TextInput
                  style={styles.input}
                  value={lesson.date}
                  onChangeText={(v) => setLesson((p) => ({ ...p, date: v }))}
                  placeholder="2025-01-01"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>세션</Text>
                <TextInput
                  style={styles.input}
                  value={String(lesson.sessionNumber)}
                  onChangeText={(v) =>
                    setLesson((p) => ({
                      ...p,
                      sessionNumber: parseInt(v) || 0,
                    }))
                  }
                  keyboardType="number-pad"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>운동 부위</Text>
            <View style={styles.chipRow}>
              {BODY_PARTS.map((part) => (
                <Pressable
                  key={part}
                  style={[
                    styles.chip,
                    lesson.bodyParts.includes(part) && styles.chipActive,
                  ]}
                  onPress={() => toggleBodyPart(part)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      lesson.bodyParts.includes(part) && styles.chipTextActive,
                    ]}
                  >
                    {part}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>사용 도구</Text>
            <View style={styles.chipRow}>
              {EQUIPMENT.map((eq) => (
                <Pressable
                  key={eq}
                  style={[
                    styles.chip,
                    lesson.equipment.includes(eq) && styles.chipActive,
                  ]}
                  onPress={() => toggleEquipment(eq)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      lesson.equipment.includes(eq) && styles.chipTextActive,
                    ]}
                  >
                    {eq}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>웜업</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={lesson.warmUp}
              onChangeText={(v) => setLesson((p) => ({ ...p, warmUp: v }))}
              placeholder="웜업 내용을 입력하세요"
              placeholderTextColor={Colors.textMuted}
              multiline
            />
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>운동 종목</Text>
              <Pressable onPress={addExercise} style={styles.addExBtn}>
                <Ionicons name="add-circle" size={24} color={Colors.accent} />
              </Pressable>
            </View>

            {lesson.exercises.map((ex, exIdx) => (
              <View key={exIdx} style={styles.exerciseCard}>
                <View style={styles.exerciseHeader}>
                  <TextInput
                    style={styles.exerciseNameInput}
                    value={ex.name}
                    onChangeText={(v) => updateExercise(exIdx, "name", v)}
                    placeholder={`운동종목 ${exIdx + 1}`}
                    placeholderTextColor={Colors.textMuted}
                  />
                  {lesson.exercises.length > 1 && (
                    <Pressable onPress={() => removeExercise(exIdx)}>
                      <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                    </Pressable>
                  )}
                </View>

                <View style={styles.setHeader}>
                  <View style={{ width: 20 }}>
                    <Text style={styles.setHeaderLabel}>SET</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.setHeaderLabel}>무게(kg)</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.setHeaderLabel}>횟수</Text>
                  </View>
                  <View style={{ width: 22 }} />
                </View>

                {ex.sets.map((s, sIdx) => (
                  <View key={sIdx} style={styles.setRow}>
                    <Text style={styles.setNum}>{sIdx + 1}</Text>
                    <TextInput
                      style={styles.setInput}
                      value={s.weight > 0 ? String(s.weight) : ""}
                      onChangeText={(v) => updateSet(exIdx, sIdx, "weight", v)}
                      keyboardType="decimal-pad"
                      placeholder="0"
                      placeholderTextColor={Colors.textMuted}
                    />
                    <TextInput
                      style={styles.setInput}
                      value={s.reps > 0 ? String(s.reps) : ""}
                      onChangeText={(v) => updateSet(exIdx, sIdx, "reps", v)}
                      keyboardType="number-pad"
                      placeholder="0"
                      placeholderTextColor={Colors.textMuted}
                    />
                    <Pressable onPress={() => removeSet(exIdx, sIdx)}>
                      <Ionicons
                        name="remove-circle-outline"
                        size={20}
                        color={ex.sets.length > 1 ? Colors.danger : Colors.textMuted}
                      />
                    </Pressable>
                  </View>
                ))}

                <Pressable
                  onPress={() => addSet(exIdx)}
                  style={styles.addSetBtn}
                >
                  <Ionicons name="add" size={16} color={Colors.accent} />
                  <Text style={styles.addSetText}>세트 추가</Text>
                </Pressable>

                <View style={styles.exerciseFooter}>
                  <View style={styles.miniInputGroup}>
                    <Text style={styles.miniLabel}>휴식</Text>
                    <TextInput
                      style={styles.miniInput}
                      value={ex.restTime}
                      onChangeText={(v) => updateExercise(exIdx, "restTime", v)}
                      placeholder="60초"
                      placeholderTextColor={Colors.textMuted}
                    />
                  </View>
                  <View style={styles.miniInputGroup}>
                    <Text style={styles.miniLabel}>RIR</Text>
                    <TextInput
                      style={styles.miniInput}
                      value={ex.rir}
                      onChangeText={(v) => updateExercise(exIdx, "rir", v)}
                      placeholder="0"
                      placeholderTextColor={Colors.textMuted}
                      keyboardType="number-pad"
                    />
                  </View>
                  <View style={styles.miniInputGroup}>
                    <Text style={styles.miniLabel}>LB</Text>
                    <Text style={styles.calcText}>
                      {ex.lbWeight > 0 ? `${ex.lbWeight}lb` : "-"}
                    </Text>
                  </View>
                </View>

                <View style={styles.exerciseFooter2}>
                  <View style={styles.miniInputGroup}>
                    <Text style={styles.miniLabel}>볼륨</Text>
                    <Text style={styles.calcTextAccent}>
                      {ex.volume > 0 ? `${ex.volume.toLocaleString()}kg` : "-"}
                    </Text>
                  </View>
                  <View style={styles.miniInputGroup}>
                    <Text style={styles.miniLabel}>1RM 추정값</Text>
                    <Text style={styles.calcText}>
                      {ex.estimated1RM > 0 ? `${ex.estimated1RM}kg` : "-"}
                    </Text>
                  </View>
                  <View style={styles.miniInputGroup}>
                    <Text style={styles.miniLabel}>MAX</Text>
                    <Text style={styles.calcText}>
                      {ex.maxWeight > 0 ? `${ex.maxWeight}kg` : "-"}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>오늘의 한마디</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={lesson.comment}
              onChangeText={(v) => setLesson((p) => ({ ...p, comment: v }))}
              placeholder="오늘 수업에 대한 메모를 남겨보세요"
              placeholderTextColor={Colors.textMuted}
              multiline
            />
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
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
    paddingHorizontal: 16,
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
    padding: 14,
    gap: 20,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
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
  textArea: {
    minHeight: 60,
    textAlignVertical: "top",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.inputBg,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
  },
  chipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  chipText: {
    fontSize: 13,
    fontFamily: "Pretendard-Medium",
    color: Colors.textSecondary,
  },
  chipTextActive: {
    color: Colors.white,
  },
  addExBtn: {
    padding: 4,
  },
  exerciseCard: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: 6,
  },
  exerciseHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  exerciseNameInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
    padding: 0,
  },
  setHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  setHeaderLabel: {
    fontSize: 10,
    fontFamily: "Pretendard-Medium",
    color: Colors.textMuted,
    textAlign: "center",
  },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  setNum: {
    width: 20,
    fontSize: 12,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.textSecondary,
    textAlign: "center",
  },
  setInput: {
    flex: 1,
    backgroundColor: Colors.inputBg,
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 2,
    fontSize: 14,
    fontFamily: "Pretendard-Regular",
    color: Colors.text,
    textAlign: "center",
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    minWidth: 0,
  },
  addSetBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 4,
  },
  addSetText: {
    fontSize: 13,
    fontFamily: "Pretendard-Medium",
    color: Colors.accent,
  },
  exerciseFooter: {
    flexDirection: "row",
    gap: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  exerciseFooter2: {
    flexDirection: "row",
    gap: 6,
  },
  miniInputGroup: {
    flex: 1,
    gap: 2,
  },
  miniLabel: {
    fontSize: 10,
    fontFamily: "Pretendard-Medium",
    color: Colors.textMuted,
  },
  miniInput: {
    backgroundColor: Colors.inputBg,
    borderRadius: 6,
    paddingVertical: 5,
    paddingHorizontal: 4,
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: Colors.text,
    textAlign: "center",
    borderWidth: 1,
    borderColor: Colors.inputBorder,
  },
  calcText: {
    fontSize: 13,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
    textAlign: "center",
    paddingVertical: 5,
  },
  calcTextAccent: {
    fontSize: 14,
    fontFamily: "Pretendard-Medium",
    color: Colors.accent,
    textAlign: "center",
    paddingVertical: 5,
  },
});
