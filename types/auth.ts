export interface AuthUser {
  id: string;
  email: string;
  name: string;
  provider?: string;
  instagramHandle: string | null;
  inbodyData: any;
  profileImage: string | null;
  bodyImage: string | null;
  predictedBodyImage: string | null;
}

export interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: Partial<AuthUser>) => Promise<void>;
  socialLogin: (provider: "kakao" | "naver" | "google") => Promise<void>;
}

export interface RecommendedTrainer {
  id: string;
  name: string;
  specialties: string;
  bio: string;
  career: string;
  certifications: string;
  profilePhoto: string | null;
  fullBodyPhoto: string | null;
  memberCount: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export interface FeedbackItem {
  id: string;
  exercise_name: string;
  member_message: string;
  feedback_type: string;
  status: string;
  trainer_feedback: string | null;
  ai_analysis: string | null;
  created_at: string;
  reviewed_at: string | null;
  trainer_name: string | null;
  initiated_by: string;
  posture_score: number | null;
}

export interface FeedbackRequest {
  id: string;
  exercise_name: string;
  member_message: string;
  status: string;
  trainer_feedback: string | null;
  created_at: string;
  reviewed_at: string | null;
  member_name: string;
  frame_base64?: string;
}
