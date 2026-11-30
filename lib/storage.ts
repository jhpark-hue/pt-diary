import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiRequest, getAuthToken } from "@/lib/query-client";
import type { PTLesson, PersonalExercise, ConditionCheck } from "./types";

const KEYS = {
  PT_LESSONS: "fitlog_pt_lessons",
  PERSONAL_EXERCISES: "fitlog_personal_exercises",
  CONDITION_CHECKS: "fitlog_condition_checks",
};

async function isAuthenticated(): Promise<boolean> {
  const token = await getAuthToken();
  return !!token;
}

async function fetchServerRecords<T>(type: string): Promise<T[]> {
  try {
    const res = await apiRequest("GET", `/api/workout-records?type=${type}`);
    const records = await res.json();
    return records.map((r: any) => ({ ...r.data, id: r.id }));
  } catch {
    return [];
  }
}

async function saveServerRecord(id: string, recordType: string, data: any, createdAt: number): Promise<void> {
  try {
    await apiRequest("POST", "/api/workout-records", { id, recordType, data, createdAt });
  } catch (e) {
    console.error("Failed to save to server:", e);
  }
}

async function deleteServerRecord(id: string): Promise<void> {
  try {
    await apiRequest("DELETE", `/api/workout-records/${id}`);
  } catch (e) {
    console.error("Failed to delete from server:", e);
  }
}

async function getPTLessonsLocal(): Promise<PTLesson[]> {
  const raw = await AsyncStorage.getItem(KEYS.PT_LESSONS);
  if (!raw) return [];
  return JSON.parse(raw);
}

async function getPersonalExercisesLocal(): Promise<PersonalExercise[]> {
  const raw = await AsyncStorage.getItem(KEYS.PERSONAL_EXERCISES);
  if (!raw) return [];
  return JSON.parse(raw);
}

async function getConditionChecksLocal(): Promise<ConditionCheck[]> {
  const raw = await AsyncStorage.getItem(KEYS.CONDITION_CHECKS);
  if (!raw) return [];
  return JSON.parse(raw);
}

export async function getPTLessons(): Promise<PTLesson[]> {
  if (await isAuthenticated()) {
    const serverRecords = await fetchServerRecords<PTLesson>("pt_lesson");
    if (serverRecords.length > 0) {
      await AsyncStorage.setItem(KEYS.PT_LESSONS, JSON.stringify(serverRecords));
      return serverRecords;
    }
  }
  const raw = await AsyncStorage.getItem(KEYS.PT_LESSONS);
  if (!raw) return [];
  return JSON.parse(raw);
}

export async function savePTLesson(lesson: PTLesson): Promise<void> {
  const lessons = await getPTLessonsLocal();
  const idx = lessons.findIndex((l) => l.id === lesson.id);
  if (idx >= 0) lessons[idx] = lesson;
  else lessons.unshift(lesson);
  await AsyncStorage.setItem(KEYS.PT_LESSONS, JSON.stringify(lessons));

  if (await isAuthenticated()) {
    await saveServerRecord(lesson.id, "pt_lesson", lesson, lesson.createdAt);
  }
}

export async function deletePTLesson(id: string): Promise<void> {
  const lessons = await getPTLessonsLocal();
  await AsyncStorage.setItem(KEYS.PT_LESSONS, JSON.stringify(lessons.filter((l) => l.id !== id)));
  if (await isAuthenticated()) {
    await deleteServerRecord(id);
  }
}

export async function getPersonalExercises(): Promise<PersonalExercise[]> {
  if (await isAuthenticated()) {
    const serverRecords = await fetchServerRecords<PersonalExercise>("personal_exercise");
    if (serverRecords.length > 0) {
      await AsyncStorage.setItem(KEYS.PERSONAL_EXERCISES, JSON.stringify(serverRecords));
      return serverRecords;
    }
  }
  const raw = await AsyncStorage.getItem(KEYS.PERSONAL_EXERCISES);
  if (!raw) return [];
  return JSON.parse(raw);
}

export async function savePersonalExercise(exercise: PersonalExercise): Promise<void> {
  const exercises = await getPersonalExercisesLocal();
  const idx = exercises.findIndex((e) => e.id === exercise.id);
  if (idx >= 0) exercises[idx] = exercise;
  else exercises.unshift(exercise);
  await AsyncStorage.setItem(KEYS.PERSONAL_EXERCISES, JSON.stringify(exercises));

  if (await isAuthenticated()) {
    await saveServerRecord(exercise.id, "personal_exercise", exercise, exercise.createdAt);
  }
}

export async function deletePersonalExercise(id: string): Promise<void> {
  const exercises = await getPersonalExercisesLocal();
  await AsyncStorage.setItem(KEYS.PERSONAL_EXERCISES, JSON.stringify(exercises.filter((e) => e.id !== id)));
  if (await isAuthenticated()) {
    await deleteServerRecord(id);
  }
}

export async function getConditionChecks(): Promise<ConditionCheck[]> {
  if (await isAuthenticated()) {
    const serverRecords = await fetchServerRecords<ConditionCheck>("condition_check");
    if (serverRecords.length > 0) {
      await AsyncStorage.setItem(KEYS.CONDITION_CHECKS, JSON.stringify(serverRecords));
      return serverRecords;
    }
  }
  const raw = await AsyncStorage.getItem(KEYS.CONDITION_CHECKS);
  if (!raw) return [];
  return JSON.parse(raw);
}

export async function saveConditionCheck(check: ConditionCheck): Promise<void> {
  const checks = await getConditionChecksLocal();
  const idx = checks.findIndex((c) => c.id === check.id);
  if (idx >= 0) checks[idx] = check;
  else checks.unshift(check);
  await AsyncStorage.setItem(KEYS.CONDITION_CHECKS, JSON.stringify(checks));

  if (await isAuthenticated()) {
    await saveServerRecord(check.id, "condition_check", check, check.createdAt);
  }
}

export async function deleteConditionCheck(id: string): Promise<void> {
  const checks = await getConditionChecksLocal();
  await AsyncStorage.setItem(KEYS.CONDITION_CHECKS, JSON.stringify(checks.filter((c) => c.id !== id)));
  if (await isAuthenticated()) {
    await deleteServerRecord(id);
  }
}

export async function syncLocalToServer(): Promise<void> {
  if (!(await isAuthenticated())) return;

  const allRecords: Array<{ id: string; recordType: string; data: any; createdAt: number }> = [];

  const ptLessons = await getPTLessonsLocal();
  ptLessons.forEach((l) => allRecords.push({ id: l.id, recordType: "pt_lesson", data: l, createdAt: l.createdAt }));

  const exercises = await getPersonalExercisesLocal();
  exercises.forEach((e) => allRecords.push({ id: e.id, recordType: "personal_exercise", data: e, createdAt: e.createdAt }));

  const checks = await getConditionChecksLocal();
  checks.forEach((c) => allRecords.push({ id: c.id, recordType: "condition_check", data: c, createdAt: c.createdAt }));

  if (allRecords.length === 0) return;

  try {
    await apiRequest("POST", "/api/workout-records/sync", { records: allRecords });
  } catch (e) {
    console.error("Sync failed:", e);
  }
}
