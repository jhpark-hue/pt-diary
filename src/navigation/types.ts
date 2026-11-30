import type { NavigatorScreenParams } from "@react-navigation/native";

export type MemberTabParamList = {
  Home: undefined;
  Exercise: undefined;
  PtLog: undefined;
  AiHub: undefined;
  Condition: undefined;
  OutdoorWorkout: undefined;
  OutdoorWorkoutResult: undefined;
};

export type TrainerTabParamList = {
  Dashboard: undefined;
  Schedule: undefined;
  Members: undefined;
  Videos: undefined;
  Revenue: undefined;
  Events: undefined;
  Nutrition: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  // Auth
  Login: undefined;
  Signup: undefined;
  TrainerLogin: undefined;
  TrainerSignup: undefined;
  // Tabs
  MemberTabs: NavigatorScreenParams<MemberTabParamList> | undefined;
  TrainerTabs: NavigatorScreenParams<TrainerTabParamList> | undefined;
  // Member stack screens
  ActiveWorkout: { routineId: string; isAI?: string };
  AiAnalysis:
    | {
        mode?: string;
        frameBase64?: string;
        feedbackId?: string;
        exerciseName?: string;
        trainerFeedback?: string;
      }
    | undefined;
  AnalysisHistory: undefined;
  Athena: undefined;
  ConditionForm: { id?: string } | undefined;
  ExerciseForm: { id?: string } | undefined;
  ExerciseGuide: undefined;
  ExerciseList: undefined;
  ConditionList: undefined;
  ExerciseVideoViewer: {
    routineId?: string;
    initialLikes?: string;
    videoUrl: string;
    name: string;
    description: string;
    targetMuscles: string;
    equipmentType: string;
  };
  FitnessState: undefined;
  Instagram: undefined;
  MealAnalysis: undefined;
  MyBodyStyle: undefined;
  MyFeedback: undefined;
  PostureTracking: undefined;
  ProgressChart: undefined;
  AiTrainerMatch: undefined;
  PtLessonForm: { id?: string } | undefined;
  RecoverySchedule: undefined;
  EventDetail: { id: string };
  EventsList: undefined;
  // Trainer stack screens
  TrainerConditionView: { memberId: string; memberName: string };
  TrainerExerciseGuide: undefined;
  TrainerPostureCapture: { memberId: string; memberName: string };
  TrainerPtLessonForm:
    | {
        memberId?: string;
        memberName?: string;
        scheduleId?: string;
        scheduleDate?: string;
        scheduleTime?: string;
        lessonId?: string;
      }
    | undefined;
  TrainerRecoverySchedules: { memberId?: string; memberName?: string } | undefined;
  TrainerRecoveryForm:
    | {
        memberId?: string;
        memberName?: string;
        scheduleId?: string;
      }
    | undefined;
  TrainerRoutineForm: { id?: string } | undefined;
  TrainerVideoFeedback: undefined;
};
