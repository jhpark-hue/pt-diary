import type { RoutineStep } from "@/lib/routines";

export interface AIRoutineStep extends RoutineStep {
  reason?: string;
}

export interface AIRoutine {
  id: string;
  label: string;
  duration: string;
  steps: AIRoutineStep[];
}

export interface PersonalizedRoutines {
  personalNote: string;
  gym: AIRoutine[];
  home: AIRoutine[];
}

export interface RoutineExercise {
  id: string;
  name: string;
  bodyPart: string;
  sets: number;
  reps: number;
  weight: number;
  restSeconds: number;
  restAfter: string;
  notes: string;
}

export interface PostureRecord {
  id: string;
  exercise_name: string;
  posture_score: number;
  form_scores: any;
  injury_risk_score: number | null;
  notes: string | null;
  trainer_name: string | null;
  feedback_id: string | null;
  recorded_at: string;
}

export interface ExerciseSummary {
  exercise_name: string;
  count: number;
  avg_score: number;
  best_score: number;
  first_score: number;
}

export interface DataPoint {
  date: string;
  value: number;
  label?: string;
}

export interface DualDataPoint {
  date: string;
  value1: number;
  value2: number;
}

export interface ElevationPoint {
  latitude: number;
  longitude: number;
  elevation: number;
}

export interface CourseWaypoint {
  order: number;
  latitude: number;
  longitude: number;
  label: string;
  elevation: number;
  direction: string;
  slope: string;
}

export interface RouteSegment {
  name: string;
  distance: string;
  elevationChange: string;
  difficulty: string;
  startWaypoint?: number;
  endWaypoint?: number;
  direction?: string;
  terrainType?: string;
  slopeInfo?: string;
  breathingTip: string;
  restRecommendation: string;
  bodyTypeExercise?: string;
}

export interface BodyTypeExercise {
  name: string;
  description: string;
  targetArea: string;
  duration: string;
  benefit: string;
}

export interface OutdoorPlan {
  routeType: string;
  totalDistance: string;
  estimatedTime: string;
  estimatedCalories: string;
  elevationGain: string;
  difficulty: string;
  summary: string;
  // AI output can be partial — all arrays are optional/nullable and must be
  // guarded with a fallback before rendering.
  courseWaypoints?: CourseWaypoint[] | null;
  segments?: RouteSegment[] | null;
  generalTips?: string[] | null;
  bodyTypeExercises?: BodyTypeExercise[] | null;
  personalizedNote?: string;
}

export interface Revenue {
  id: string;
  trainerId: string;
  date: string;
  amount: number;
  category: string;
  memberName: string | null;
  description: string | null;
  createdAt: string;
}

export interface TrainerEventType {
  id: string;
  trainerId: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  eventType: string;
  location: string | null;
  onlineUrl: string | null;
  date: string;
  timeSlot: string;
  duration: number;
  maxParticipants: number;
  currentParticipants: number;
  price: number;
  category: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface Registration {
  id: string;
  eventId: string;
  userId: string;
  userName: string;
  status: string;
  createdAt: string;
}
