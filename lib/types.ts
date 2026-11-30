export interface ExerciseSet {
  weight: number;
  reps: number;
}

export interface ExerciseEntry {
  name: string;
  sets: ExerciseSet[];
  restTime: string;
  rir: string;
  volume: number;
  lbWeight: number;
  estimated1RM: number;
  maxWeight: number;
}

export interface PTLesson {
  id: string;
  date: string;
  dayOfWeek: string;
  sessionNumber: number;
  bodyParts: string[];
  equipment: string[];
  warmUp: string;
  exercises: ExerciseEntry[];
  comment: string;
  createdAt: number;
}

export interface CardioData {
  steps: number;
  treadmill: number;
  cycle: number;
  stairClimber: number;
}

export interface BodyComposition {
  morningWeight: number;
  eveningWeight: number;
  skeletalMuscle: number;
  bodyFat: number;
  bodyFatPercent: number;
}

export interface PersonalExercise {
  id: string;
  date: string;
  dayOfWeek: string;
  cardio: CardioData;
  exerciseTime: string;
  sleep: string;
  condition: string;
  activityLevel: string;
  bodyComp: BodyComposition;
  meals: string[];
  exercises: ExerciseEntry[];
  dailyReport: string;
  createdAt: number;
}

export interface ConditionItem {
  label: string;
  score: number;
}

export interface ConditionCheck {
  id: string;
  weekNumber: number;
  date: string;
  conditions: ConditionItem[];
  muscleSoreness: ConditionItem[];
  createdAt: number;
}

export const BODY_PARTS = [
  "등", "가슴", "어깨", "팔", "앞다리", "힙", "뒷다리", "코어", "복근", "전신",
];

export const EQUIPMENT = ["맨몸", "머신", "프리웨이트", "소도구"];

export const CONDITION_LABELS = [
  "훈련 동기",
  "일상피로도",
  "수면시간",
  "수면의 질",
  "식욕",
  "성욕",
  "소화력(식사)",
  "장내가스",
  "배변",
  "심박수",
  "식단 준수성",
  "훈련 준수성",
  "발기 빈도 및 강도",
  "월경 전/중/후 반응",
  "수행력",
];

export const MUSCLE_SORENESS_LABELS = [
  "가슴",
  "승모근",
  "광배근",
  "전삼각근",
  "측삼각근",
  "후삼각근",
  "상완이두근",
  "상완삼두근",
  "대퇴사두근",
  "대퇴이두근",
  "둔근",
  "내전근",
  "복근",
  "허리",
  "종아리",
];

export const DAYS_KR = ["일", "월", "화", "수", "목", "금", "토"];
