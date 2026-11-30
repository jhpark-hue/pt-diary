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
import { getPersonalExercises, savePersonalExercise } from "@/lib/storage";
import { generateId, getTodayString, getDayOfWeek, calcExerciseStats } from "@/lib/helpers";
import type { PersonalExercise, ExerciseEntry } from "@/lib/types";
import { t } from "@/lib/i18n";
import {
  localizeDailyReport,
  localizeActivityLevel,
  delocalizeActivityLevel,
  localizeDuration,
  delocalizeDuration,
} from "@/lib/report-text";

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

function createEmptyRecord(): PersonalExercise {
  return {
    id: generateId(),
    date: getTodayString(),
    dayOfWeek: getDayOfWeek(getTodayString()),
    cardio: { steps: 0, treadmill: 0, cycle: 0, stairClimber: 0 },
    exerciseTime: "",
    sleep: "",
    condition: "",
    activityLevel: "",
    bodyComp: {
      morningWeight: 0,
      eveningWeight: 0,
      skeletalMuscle: 0,
      bodyFat: 0,
      bodyFatPercent: 0,
    },
    meals: ["", "", "", ""],
    exercises: [createEmptyExercise()],
    dailyReport: "",
    createdAt: Date.now(),
  };
}

export default function ExerciseFormScreen() {
  const insets = useSafeAreaInsets();
  const params = ((useRoute<any>().params ?? {}) as any);
  const isEdit = !!params.id;
  const [record, setRecord] = useState<PersonalExercise>(createEmptyRecord());

  useEffect(() => {
    if (params.id) {
      getPersonalExercises().then((list) => {
        const found = list.find((e) => e.id === params.id);
        if (found)
          setRecord({
            ...found,
            dailyReport: localizeDailyReport(found.dailyReport),
            activityLevel: localizeActivityLevel(found.activityLevel),
            exerciseTime: localizeDuration(found.exerciseTime),
          });
      });
    }
  }, [params.id]);

  const updateCardio = (field: string, value: string) => {
    setRecord((prev) => ({
      ...prev,
      cardio: { ...prev.cardio, [field]: parseFloat(value) || 0 },
    }));
  };

  const updateBodyComp = (field: string, value: string) => {
    setRecord((prev) => ({
      ...prev,
      bodyComp: { ...prev.bodyComp, [field]: parseFloat(value) || 0 },
    }));
  };

  const updateMeal = (index: number, value: string) => {
    setRecord((prev) => {
      const meals = [...prev.meals];
      meals[index] = value;
      return { ...prev, meals };
    });
  };

  const updateExercise = (index: number, field: string, value: string) => {
    setRecord((prev) => {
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
    setRecord((prev) => {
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
    setRecord((prev) => ({
      ...prev,
      exercises: [...prev.exercises, createEmptyExercise()],
    }));
  };

  const removeExercise = (index: number) => {
    if (record.exercises.length <= 1) return;
    setRecord((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((_, i) => i !== index),
    }));
  };

  const addSet = (exIndex: number) => {
    setRecord((prev) => {
      const exercises = [...prev.exercises];
      exercises[exIndex] = {
        ...exercises[exIndex],
        sets: [...exercises[exIndex].sets, { weight: 0, reps: 0 }],
      };
      return { ...prev, exercises };
    });
  };

  const removeSet = (exIndex: number, setIndex: number) => {
    if (record.exercises[exIndex].sets.length <= 1) return;
    setRecord((prev) => {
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
    if (!record.date) {
      Alert.alert(t("forms.alert.title"), t("forms.alert.dateRequired"));
      return;
    }
    const updated = {
      ...record,
      dayOfWeek: getDayOfWeek(record.date),
      // Stored in Korean so server admin statistics keep matching.
      activityLevel: delocalizeActivityLevel(record.activityLevel),
      exerciseTime: delocalizeDuration(record.exerciseTime),
    };
    await savePersonalExercise(updated);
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
            {isEdit ? t("forms.exercise.editTitle") : t("forms.exercise.newTitle")}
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
            { paddingBottom: Platform.OS === "web" ? 80 : insets.bottom + 80 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("forms.exercise.sectionBasic")}</Text>
            <View style={styles.row}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t("forms.exercise.date")}</Text>
                <TextInput
                  style={styles.input}
                  value={record.date}
                  onChangeText={(v) => setRecord((p) => ({ ...p, date: v }))}
                  placeholder={t("forms.exercise.datePlaceholder")}
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t("forms.exercise.exerciseTime")}</Text>
                <TextInput
                  style={styles.input}
                  value={record.exerciseTime}
                  onChangeText={(v) =>
                    setRecord((p) => ({ ...p, exerciseTime: v }))
                  }
                  placeholder={t("forms.exercise.exerciseTimePlaceholder")}
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("forms.exercise.sectionCardio")}</Text>
            <View style={styles.row}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t("forms.exercise.steps")}</Text>
                <TextInput
                  style={styles.input}
                  value={record.cardio.steps > 0 ? String(record.cardio.steps) : ""}
                  onChangeText={(v) => updateCardio("steps", v)}
                  keyboardType="number-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t("forms.exercise.treadmill")}</Text>
                <TextInput
                  style={styles.input}
                  value={
                    record.cardio.treadmill > 0
                      ? String(record.cardio.treadmill)
                      : ""
                  }
                  onChangeText={(v) => updateCardio("treadmill", v)}
                  keyboardType="number-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
            </View>
            <View style={styles.row}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t("forms.exercise.cycle")}</Text>
                <TextInput
                  style={styles.input}
                  value={
                    record.cardio.cycle > 0 ? String(record.cardio.cycle) : ""
                  }
                  onChangeText={(v) => updateCardio("cycle", v)}
                  keyboardType="number-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t("forms.exercise.stairClimber")}</Text>
                <TextInput
                  style={styles.input}
                  value={
                    record.cardio.stairClimber > 0
                      ? String(record.cardio.stairClimber)
                      : ""
                  }
                  onChangeText={(v) => updateCardio("stairClimber", v)}
                  keyboardType="number-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("forms.exercise.sectionCondition")}</Text>
            <View style={styles.row}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t("forms.exercise.sleep")}</Text>
                <TextInput
                  style={styles.input}
                  value={record.sleep}
                  onChangeText={(v) => setRecord((p) => ({ ...p, sleep: v }))}
                  placeholder={t("forms.exercise.sleepPlaceholder")}
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t("forms.exercise.condition")}</Text>
                <TextInput
                  style={styles.input}
                  value={record.condition}
                  onChangeText={(v) =>
                    setRecord((p) => ({ ...p, condition: v }))
                  }
                  placeholder={t("forms.exercise.conditionPlaceholder")}
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t("forms.exercise.activityLevel")}</Text>
              <TextInput
                style={styles.input}
                value={record.activityLevel}
                onChangeText={(v) =>
                  setRecord((p) => ({ ...p, activityLevel: v }))
                }
                placeholder={t("forms.exercise.activityLevelPlaceholder")}
                placeholderTextColor={Colors.textMuted}
              />
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("forms.exercise.sectionBodyComp")}</Text>
            <View style={styles.row}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t("forms.exercise.morningWeight")}</Text>
                <TextInput
                  style={styles.input}
                  value={
                    record.bodyComp.morningWeight > 0
                      ? String(record.bodyComp.morningWeight)
                      : ""
                  }
                  onChangeText={(v) => updateBodyComp("morningWeight", v)}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t("forms.exercise.eveningWeight")}</Text>
                <TextInput
                  style={styles.input}
                  value={
                    record.bodyComp.eveningWeight > 0
                      ? String(record.bodyComp.eveningWeight)
                      : ""
                  }
                  onChangeText={(v) => updateBodyComp("eveningWeight", v)}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
            </View>
            <View style={styles.row}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t("forms.exercise.skeletalMuscle")}</Text>
                <TextInput
                  style={styles.input}
                  value={
                    record.bodyComp.skeletalMuscle > 0
                      ? String(record.bodyComp.skeletalMuscle)
                      : ""
                  }
                  onChangeText={(v) => updateBodyComp("skeletalMuscle", v)}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t("forms.exercise.bodyFat")}</Text>
                <TextInput
                  style={styles.input}
                  value={
                    record.bodyComp.bodyFat > 0
                      ? String(record.bodyComp.bodyFat)
                      : ""
                  }
                  onChangeText={(v) => updateBodyComp("bodyFat", v)}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t("forms.exercise.bodyFatPercent")}</Text>
              <TextInput
                style={styles.input}
                value={
                  record.bodyComp.bodyFatPercent > 0
                    ? String(record.bodyComp.bodyFatPercent)
                    : ""
                }
                onChangeText={(v) => updateBodyComp("bodyFatPercent", v)}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={Colors.textMuted}
              />
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("forms.exercise.sectionDiet")}</Text>
            {record.meals.map((meal, idx) => (
              <View key={idx} style={styles.inputGroup}>
                <Text style={styles.label}>{t("forms.exercise.meal", { index: idx + 1 })}</Text>
                <TextInput
                  style={styles.input}
                  value={meal}
                  onChangeText={(v) => updateMeal(idx, v)}
                  placeholder={t("forms.exercise.mealPlaceholder")}
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
            ))}
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{t("forms.exercise.sectionExercises")}</Text>
              <Pressable onPress={addExercise} style={styles.addExBtn}>
                <Ionicons name="add-circle" size={24} color={Colors.accent} />
              </Pressable>
            </View>

            {record.exercises.map((ex, exIdx) => (
              <View key={exIdx} style={styles.exerciseCard}>
                <View style={styles.exerciseHeader}>
                  <TextInput
                    style={styles.exerciseNameInput}
                    value={ex.name}
                    onChangeText={(v) => updateExercise(exIdx, "name", v)}
                    placeholder={t("forms.exercise.exerciseNamePlaceholder", { index: exIdx + 1 })}
                    placeholderTextColor={Colors.textMuted}
                  />
                  {record.exercises.length > 1 && (
                    <Pressable onPress={() => removeExercise(exIdx)}>
                      <Ionicons
                        name="trash-outline"
                        size={18}
                        color={Colors.danger}
                      />
                    </Pressable>
                  )}
                </View>

                <View style={styles.setHeader}>
                  <View style={{ width: 20 }}>
                    <Text style={styles.setHeaderLabel}>{t("forms.exercise.setHeaderSet")}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.setHeaderLabel}>{t("forms.exercise.setHeaderWeight")}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.setHeaderLabel}>{t("forms.exercise.setHeaderReps")}</Text>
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
                        color={
                          ex.sets.length > 1 ? Colors.danger : Colors.textMuted
                        }
                      />
                    </Pressable>
                  </View>
                ))}

                <Pressable
                  onPress={() => addSet(exIdx)}
                  style={styles.addSetBtn}
                >
                  <Ionicons name="add" size={16} color={Colors.accent} />
                  <Text style={styles.addSetText}>{t("forms.exercise.addSet")}</Text>
                </Pressable>

                <View style={styles.exerciseFooter}>
                  <View style={styles.miniInputGroup}>
                    <Text style={styles.miniLabel}>{t("forms.exercise.rest")}</Text>
                    <TextInput
                      style={styles.miniInput}
                      value={ex.restTime}
                      onChangeText={(v) =>
                        updateExercise(exIdx, "restTime", v)
                      }
                      placeholder={t("forms.exercise.restPlaceholder")}
                      placeholderTextColor={Colors.textMuted}
                    />
                  </View>
                  <View style={styles.miniInputGroup}>
                    <Text style={styles.miniLabel}>{t("forms.exercise.rir")}</Text>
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
                    <Text style={styles.miniLabel}>{t("forms.exercise.lb")}</Text>
                    <Text style={styles.calcText}>
                      {ex.lbWeight > 0 ? `${ex.lbWeight}lb` : "-"}
                    </Text>
                  </View>
                </View>

                <View style={styles.exerciseFooter2}>
                  <View style={styles.miniInputGroup}>
                    <Text style={styles.miniLabel}>{t("forms.exercise.volume")}</Text>
                    <Text style={styles.calcTextAccent}>
                      {ex.volume > 0 ? `${ex.volume.toLocaleString()}kg` : "-"}
                    </Text>
                  </View>
                  <View style={styles.miniInputGroup}>
                    <Text style={styles.miniLabel}>{t("forms.exercise.estimated1RM")}</Text>
                    <Text style={styles.calcText}>
                      {ex.estimated1RM > 0 ? `${ex.estimated1RM}kg` : "-"}
                    </Text>
                  </View>
                  <View style={styles.miniInputGroup}>
                    <Text style={styles.miniLabel}>{t("forms.exercise.max")}</Text>
                    <Text style={styles.calcText}>
                      {ex.maxWeight > 0 ? `${ex.maxWeight}kg` : "-"}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("forms.exercise.sectionDailyReport")}</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={record.dailyReport}
              onChangeText={(v) =>
                setRecord((p) => ({ ...p, dailyReport: v }))
              }
              placeholder={t("forms.exercise.dailyReportPlaceholder")}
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
    minHeight: 100,
    textAlignVertical: "top",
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
