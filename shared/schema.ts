import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, jsonb, boolean, integer, bigint, check } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  password: text("password"),
  name: text("name").notNull(),
  provider: text("provider").notNull().default("email"),
  providerId: text("provider_id"),
  instagramHandle: text("instagram_handle"),
  inbodyData: jsonb("inbody_data"),
  profileImage: text("profile_image"),
  bodyImage: text("body_image"),
  predictedBodyImage: text("predicted_body_image"),
  tier: text("tier").notNull().default("general"),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const trainers = pgTable("trainers", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  name: text("name").notNull(),
  phone: text("phone"),
  bio: text("bio"),
  specialties: text("specialties"),
  career: text("career"),
  certifications: text("certifications"),
  profilePhoto: text("profile_photo"),
  fullBodyPhoto: text("full_body_photo"),
  philosophy: text("philosophy"),
  approved: boolean("approved").notNull().default(false),
  approvalToken: text("approval_token"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const trainerMembers = pgTable("trainer_members", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  trainerId: varchar("trainer_id").notNull(),
  memberName: text("member_name").notNull(),
  memberEmail: text("member_email"),
  memberPhone: text("member_phone"),
  notes: text("notes"),
  userId: varchar("user_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const trainerVideos = pgTable("trainer_videos", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  trainerId: varchar("trainer_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  videoUrl: text("video_url").notNull(),
  category: text("category"),
  targetMember: varchar("target_member"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const trainerSchedules = pgTable("trainer_schedules", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  trainerId: varchar("trainer_id").notNull(),
  memberId: varchar("member_id"),
  memberName: text("member_name"),
  date: text("date").notNull(),
  timeSlot: text("time_slot").notNull(),
  duration: integer("duration").default(60),
  notes: text("notes"),
  status: text("status").notNull().default("scheduled"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const trainerRoutines = pgTable("trainer_routines", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  trainerId: varchar("trainer_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  exercises: jsonb("exercises"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const exerciseGuides = pgTable("exercise_guides", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  trainerId: varchar("trainer_id").notNull(),
  exerciseName: text("exercise_name").notNull(),
  equipmentType: text("equipment_type").notNull(),
  videoUrl: text("video_url").notNull(),
  description: text("description"),
  targetMuscles: text("target_muscles"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const trainerEvents = pgTable("trainer_events", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  trainerId: varchar("trainer_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  imageUrl: text("image_url"),
  eventType: text("event_type").notNull().default("offline"),
  location: text("location"),
  onlineUrl: text("online_url"),
  date: text("date").notNull(),
  timeSlot: text("time_slot").notNull(),
  duration: integer("duration").default(60),
  maxParticipants: integer("max_participants").default(10),
  currentParticipants: integer("current_participants").default(0),
  price: integer("price").default(0),
  category: text("category"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const eventRegistrations = pgTable("event_registrations", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  eventId: varchar("event_id").notNull(),
  userId: varchar("user_id").notNull(),
  userName: text("user_name").notNull(),
  status: text("status").notNull().default("registered"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const trainerRevenues = pgTable("trainer_revenues", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  trainerId: varchar("trainer_id").notNull(),
  date: text("date").notNull(),
  amount: integer("amount").notNull(),
  category: text("category").notNull(),
  memberName: text("member_name"),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const analysisRecords = pgTable("analysis_records", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  analysisType: text("analysis_type").notNull().default("body"),
  qualitativeData: jsonb("qualitative_data"),
  quantitativeData: jsonb("quantitative_data"),
  rawResult: jsonb("raw_result"),
  analyzedAt: timestamp("analyzed_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const trainerPtLessons = pgTable("trainer_pt_lessons", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  trainerId: varchar("trainer_id").notNull(),
  memberId: varchar("member_id").notNull(),
  scheduleId: varchar("schedule_id"),
  data: jsonb("data").notNull(),
  signature: text("signature"),
  status: text("status").notNull().default("draft"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const memberPayments = pgTable("member_payments", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  amount: integer("amount").notNull(),
  paymentType: text("payment_type").notNull(),
  description: text("description"),
  paymentDate: text("payment_date").notNull(),
  status: text("status").notNull().default("completed"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const recoverySchedules = pgTable(
  "recovery_schedules",
  {
    id: varchar("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    trainerId: varchar("trainer_id").notNull(),
    memberId: varchar("member_id").notNull(),
    ptLessonId: varchar("pt_lesson_id"),
    title: text("title").notNull(),
    scheduledDate: text("scheduled_date").notNull(),
    items: jsonb("items").notNull(), // [{ name, detail, done, completedAt }]
    status: text("status").notNull().default("draft"), // draft | assigned | completed
    aiGenerated: boolean("ai_generated").notNull().default(false),
    trainerNote: text("trainer_note"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => [
    check(
      "recovery_schedules_status_check",
      sql`${table.status} IN ('draft', 'assigned', 'completed')`,
    ),
  ],
);

export const memberships = pgTable("memberships", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  planName: text("plan_name").notNull(),
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  ptSessionsTotal: integer("pt_sessions_total").notNull().default(0),
  ptSessionsUsed: integer("pt_sessions_used").notNull().default(0),
  price: integer("price").notNull().default(0),
  status: text("status").notNull().default("active"), // active | expired | paused | cancelled
  memo: text("memo"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const gymAttendance = pgTable("gym_attendance", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  visitDate: text("visit_date").notNull(),
  checkInAt: timestamp("check_in_at").defaultNow(),
  checkOutAt: timestamp("check_out_at"),
  source: text("source").notNull().default("manual"), // manual | app | kiosk
  createdAt: timestamp("created_at").defaultNow(),
});

export const adminUsers = pgTable("admin_users", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  name: text("name").notNull(),
  role: text("role").notNull().default("admin"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const dataAnalyticsLogs = pgTable("data_analytics_logs", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id"),
  dataType: text("data_type").notNull(),
  category: text("category").notNull(),
  metadata: jsonb("metadata"),
  rawPayload: jsonb("raw_payload"),
  processedAt: timestamp("processed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  email: true,
  password: true,
  name: true,
});

export const insertTrainerSchema = createInsertSchema(trainers).pick({
  email: true,
  password: true,
  name: true,
  phone: true,
});

export const routineUsageLogs = pgTable("routine_usage_logs", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  routineId: varchar("routine_id").notNull(),
  routineType: text("routine_type").notNull(),
  trainerId: varchar("trainer_id"),
  routineName: text("routine_name").notNull(),
  duration: text("duration"),
  completedAt: timestamp("completed_at").defaultNow(),
});

export const videoFeedbackRequests = pgTable("video_feedback_requests", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  trainerId: varchar("trainer_id"),
  exerciseName: text("exercise_name").notNull(),
  memberMessage: text("member_message"),
  frameBase64: text("frame_base64"),
  feedbackType: text("feedback_type").notNull(),
  status: text("status").default("pending").notNull(),
  trainerFeedback: text("trainer_feedback"),
  aiAnalysis: text("ai_analysis"),
  initiatedBy: text("initiated_by").default("member").notNull(),
  postureScore: integer("posture_score"),
  createdAt: timestamp("created_at").defaultNow(),
  reviewedAt: timestamp("reviewed_at"),
});

export const trainerConnectRequests = pgTable("trainer_connect_requests", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  trainerId: varchar("trainer_id").notNull(),
  userId: varchar("user_id").notNull(),
  status: text("status").notNull().default("pending"),
  message: text("message"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const postureTracking = pgTable("posture_tracking", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  trainerId: varchar("trainer_id"),
  exerciseName: text("exercise_name").notNull(),
  feedbackId: varchar("feedback_id"),
  postureScore: integer("posture_score").notNull(),
  formScores: jsonb("form_scores"),
  injuryRiskScore: integer("injury_risk_score"),
  corrections: jsonb("corrections"),
  notes: text("notes"),
  recordedAt: timestamp("recorded_at").defaultNow(),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertTrainer = z.infer<typeof insertTrainerSchema>;
export type Trainer = typeof trainers.$inferSelect;
export type TrainerMember = typeof trainerMembers.$inferSelect;
export type TrainerVideo = typeof trainerVideos.$inferSelect;
export type TrainerSchedule = typeof trainerSchedules.$inferSelect;
export type TrainerRoutine = typeof trainerRoutines.$inferSelect;
export type ExerciseGuide = typeof exerciseGuides.$inferSelect;
export type TrainerEvent = typeof trainerEvents.$inferSelect;
export type EventRegistration = typeof eventRegistrations.$inferSelect;
export type TrainerRevenue = typeof trainerRevenues.$inferSelect;
export type AnalysisRecord = typeof analysisRecords.$inferSelect;
export type TrainerPtLesson = typeof trainerPtLessons.$inferSelect;
export type MemberPayment = typeof memberPayments.$inferSelect;
export type AdminUser = typeof adminUsers.$inferSelect;
export type DataAnalyticsLog = typeof dataAnalyticsLogs.$inferSelect;
export type RoutineUsageLog = typeof routineUsageLogs.$inferSelect;
export type VideoFeedbackRequest = typeof videoFeedbackRequests.$inferSelect;
export type TrainerConnectRequest = typeof trainerConnectRequests.$inferSelect;
export type PostureTracking = typeof postureTracking.$inferSelect;
export type MealRecord = typeof mealRecords.$inferSelect;

export const mealRecords = pgTable("meal_records", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  mealType: text("meal_type").notNull(),
  photoBase64: text("photo_base64"),
  analysisResult: jsonb("analysis_result"),
  totalCalories: integer("total_calories").default(0),
  protein: integer("protein").default(0),
  carbs: integer("carbs").default(0),
  fat: integer("fat").default(0),
  fiber: integer("fiber").default(0),
  sodium: integer("sodium").default(0),
  mealDate: text("meal_date").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const conversations = pgTable("conversations", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  title: text("title").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const messages = pgTable("messages", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  conversationId: integer("conversation_id").notNull(),
  role: text("role").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const refreshTokens = pgTable("refresh_tokens", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  tokenHash: text("token_hash").notNull(),
  userId: varchar("user_id"),
  trainerId: varchar("trainer_id"),
  expiresAt: timestamp("expires_at").notNull(),
  revoked: boolean("revoked").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});
export type RefreshToken = typeof refreshTokens.$inferSelect;
