import { eq, and, desc } from "drizzle-orm";
import { db } from "./db";
import {
  users, trainers, trainerMembers, trainerVideos, trainerSchedules, trainerRoutines, exerciseGuides, trainerEvents, eventRegistrations, trainerRevenues, analysisRecords,
  type User, type InsertUser, type Trainer, type InsertTrainer,
  type TrainerMember, type TrainerVideo, type TrainerSchedule, type TrainerRoutine, type ExerciseGuide,
  type TrainerEvent, type EventRegistration, type TrainerRevenue, type AnalysisRecord,
} from "@shared/schema";
import bcrypt from "bcrypt";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByProvider(provider: string, providerId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  createSocialUser(data: { email: string; name: string; provider: string; providerId: string }): Promise<User>;
  updateUser(id: string, data: Partial<User>): Promise<User | undefined>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async getUserByProvider(provider: string, providerId: string): Promise<User | undefined> {
    const [user] = await db
      .select()
      .from(users)
      .where(and(eq(users.provider, provider), eq(users.providerId, providerId)));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const hashedPassword = insertUser.password
      ? await bcrypt.hash(insertUser.password, 10)
      : null;
    const [user] = await db
      .insert(users)
      .values({ ...insertUser, password: hashedPassword })
      .returning();
    return user;
  }

  async createSocialUser(data: {
    email: string;
    name: string;
    provider: string;
    providerId: string;
  }): Promise<User> {
    const [user] = await db
      .insert(users)
      .values({
        email: data.email,
        name: data.name,
        provider: data.provider,
        providerId: data.providerId,
        password: null,
      })
      .returning();
    return user;
  }

  async updateUser(id: string, data: Partial<User>): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set(data)
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  // ─── Trainer operations ───
  async getTrainer(id: string): Promise<Trainer | undefined> {
    const [trainer] = await db.select().from(trainers).where(eq(trainers.id, id));
    return trainer;
  }

  async getTrainerByEmail(email: string): Promise<Trainer | undefined> {
    const [trainer] = await db.select().from(trainers).where(eq(trainers.email, email));
    return trainer;
  }

  async getTrainerByToken(token: string): Promise<Trainer | undefined> {
    const [trainer] = await db.select().from(trainers).where(eq(trainers.approvalToken, token));
    return trainer;
  }

  async createTrainer(data: InsertTrainer & { approvalToken: string }): Promise<Trainer> {
    const hashedPassword = await bcrypt.hash(data.password, 10);
    const [trainer] = await db
      .insert(trainers)
      .values({ ...data, password: hashedPassword })
      .returning();
    return trainer;
  }

  async approveTrainer(id: string): Promise<Trainer | undefined> {
    const [trainer] = await db
      .update(trainers)
      .set({ approved: true, approvalToken: null })
      .where(eq(trainers.id, id))
      .returning();
    return trainer;
  }

  async updateTrainer(id: string, data: Partial<Trainer>): Promise<Trainer | undefined> {
    const [trainer] = await db
      .update(trainers)
      .set(data)
      .where(eq(trainers.id, id))
      .returning();
    return trainer;
  }

  // ─── Trainer Members ───
  async getTrainerMember(id: string): Promise<TrainerMember | undefined> {
    const [member] = await db.select().from(trainerMembers).where(eq(trainerMembers.id, id));
    return member;
  }

  async getTrainerMembers(trainerId: string): Promise<TrainerMember[]> {
    return db.select().from(trainerMembers)
      .where(eq(trainerMembers.trainerId, trainerId))
      .orderBy(desc(trainerMembers.createdAt));
  }

  async createTrainerMember(data: Omit<TrainerMember, "id" | "createdAt">): Promise<TrainerMember> {
    const [member] = await db.insert(trainerMembers).values(data).returning();
    return member;
  }

  async updateTrainerMember(id: string, data: Partial<TrainerMember>): Promise<TrainerMember | undefined> {
    const [member] = await db.update(trainerMembers).set(data).where(eq(trainerMembers.id, id)).returning();
    return member;
  }

  async deleteTrainerMember(id: string): Promise<void> {
    await db.delete(trainerMembers).where(eq(trainerMembers.id, id));
  }

  // ─── Trainer Videos ───
  async getTrainerVideos(trainerId: string): Promise<TrainerVideo[]> {
    return db.select().from(trainerVideos)
      .where(eq(trainerVideos.trainerId, trainerId))
      .orderBy(desc(trainerVideos.createdAt));
  }

  async createTrainerVideo(data: Omit<TrainerVideo, "id" | "createdAt">): Promise<TrainerVideo> {
    const [video] = await db.insert(trainerVideos).values(data).returning();
    return video;
  }

  async updateTrainerVideo(id: string, data: Partial<TrainerVideo>): Promise<TrainerVideo | undefined> {
    const [video] = await db.update(trainerVideos).set(data).where(eq(trainerVideos.id, id)).returning();
    return video;
  }

  async deleteTrainerVideo(id: string): Promise<void> {
    await db.delete(trainerVideos).where(eq(trainerVideos.id, id));
  }

  // ─── Trainer Schedules ───
  async getTrainerSchedules(trainerId: string): Promise<TrainerSchedule[]> {
    return db.select().from(trainerSchedules)
      .where(eq(trainerSchedules.trainerId, trainerId))
      .orderBy(desc(trainerSchedules.date));
  }

  async createTrainerSchedule(data: Omit<TrainerSchedule, "id" | "createdAt">): Promise<TrainerSchedule> {
    const [schedule] = await db.insert(trainerSchedules).values(data).returning();
    return schedule;
  }

  async updateTrainerSchedule(id: string, data: Partial<TrainerSchedule>): Promise<TrainerSchedule | undefined> {
    const [schedule] = await db.update(trainerSchedules).set(data).where(eq(trainerSchedules.id, id)).returning();
    return schedule;
  }

  async deleteTrainerSchedule(id: string): Promise<void> {
    await db.delete(trainerSchedules).where(eq(trainerSchedules.id, id));
  }

  // ─── Trainer Routines ───
  async getTrainerRoutines(trainerId: string): Promise<TrainerRoutine[]> {
    return db.select().from(trainerRoutines)
      .where(eq(trainerRoutines.trainerId, trainerId))
      .orderBy(desc(trainerRoutines.createdAt));
  }

  async createTrainerRoutine(data: Omit<TrainerRoutine, "id" | "createdAt">): Promise<TrainerRoutine> {
    const [routine] = await db.insert(trainerRoutines).values(data).returning();
    return routine;
  }

  async updateTrainerRoutine(id: string, data: Partial<TrainerRoutine>): Promise<TrainerRoutine | undefined> {
    const [routine] = await db.update(trainerRoutines).set(data).where(eq(trainerRoutines.id, id)).returning();
    return routine;
  }

  async deleteTrainerRoutine(id: string): Promise<void> {
    await db.delete(trainerRoutines).where(eq(trainerRoutines.id, id));
  }

  // ─── Exercise Guides ───
  async getExerciseGuides(trainerId: string): Promise<ExerciseGuide[]> {
    return db.select().from(exerciseGuides)
      .where(eq(exerciseGuides.trainerId, trainerId))
      .orderBy(desc(exerciseGuides.createdAt));
  }

  async getAllExerciseGuides(): Promise<ExerciseGuide[]> {
    return db.select().from(exerciseGuides)
      .orderBy(desc(exerciseGuides.createdAt));
  }

  async createExerciseGuide(data: Omit<ExerciseGuide, "id" | "createdAt">): Promise<ExerciseGuide> {
    const [guide] = await db.insert(exerciseGuides).values(data).returning();
    return guide;
  }

  async updateExerciseGuide(id: string, data: Partial<ExerciseGuide>): Promise<ExerciseGuide | undefined> {
    const [guide] = await db.update(exerciseGuides).set(data).where(eq(exerciseGuides.id, id)).returning();
    return guide;
  }

  async deleteExerciseGuide(id: string): Promise<void> {
    await db.delete(exerciseGuides).where(eq(exerciseGuides.id, id));
  }

  async getApprovedTrainers(): Promise<Trainer[]> {
    return db.select().from(trainers).where(eq(trainers.approved, true));
  }

  async getAllTrainersWithMembers(): Promise<Array<Trainer & { memberCount: number }>> {
    const approvedTrainers = await this.getApprovedTrainers();
    const results = await Promise.all(
      approvedTrainers.map(async (trainer) => {
        const members = await this.getTrainerMembers(trainer.id);
        return { ...trainer, memberCount: members.length };
      })
    );
    return results;
  }

  // ─── Trainer Events ───
  async getTrainerEvents(trainerId: string): Promise<TrainerEvent[]> {
    return db.select().from(trainerEvents)
      .where(eq(trainerEvents.trainerId, trainerId))
      .orderBy(desc(trainerEvents.createdAt));
  }

  async getAllActiveEvents(): Promise<Array<TrainerEvent & { trainerName: string; trainerPhoto: string | null }>> {
    const events = await db.select().from(trainerEvents)
      .where(eq(trainerEvents.isActive, true))
      .orderBy(desc(trainerEvents.date));
    const results = await Promise.all(
      events.map(async (event) => {
        const trainer = await this.getTrainer(event.trainerId);
        return {
          ...event,
          trainerName: trainer?.name || "알 수 없음",
          trainerPhoto: trainer?.profilePhoto || null,
        };
      })
    );
    return results;
  }

  async getTrainerEvent(id: string): Promise<TrainerEvent | undefined> {
    const [event] = await db.select().from(trainerEvents).where(eq(trainerEvents.id, id));
    return event;
  }

  async createTrainerEvent(data: Omit<TrainerEvent, "id" | "createdAt">): Promise<TrainerEvent> {
    const [event] = await db.insert(trainerEvents).values(data).returning();
    return event;
  }

  async updateTrainerEvent(id: string, data: Partial<TrainerEvent>): Promise<TrainerEvent | undefined> {
    const [event] = await db.update(trainerEvents).set(data).where(eq(trainerEvents.id, id)).returning();
    return event;
  }

  async deleteTrainerEvent(id: string): Promise<void> {
    await db.delete(eventRegistrations).where(eq(eventRegistrations.eventId, id));
    await db.delete(trainerEvents).where(eq(trainerEvents.id, id));
  }

  // ─── Event Registrations ───
  async getEventRegistrations(eventId: string): Promise<EventRegistration[]> {
    return db.select().from(eventRegistrations)
      .where(eq(eventRegistrations.eventId, eventId))
      .orderBy(desc(eventRegistrations.createdAt));
  }

  async getUserEventRegistrations(userId: string): Promise<EventRegistration[]> {
    return db.select().from(eventRegistrations)
      .where(eq(eventRegistrations.userId, userId))
      .orderBy(desc(eventRegistrations.createdAt));
  }

  async createEventRegistration(data: Omit<EventRegistration, "id" | "createdAt">): Promise<EventRegistration> {
    const [reg] = await db.insert(eventRegistrations).values(data).returning();
    await db.update(trainerEvents)
      .set({ currentParticipants: (await this.getEventRegistrations(data.eventId)).length })
      .where(eq(trainerEvents.id, data.eventId));
    return reg;
  }

  async cancelEventRegistration(eventId: string, userId: string): Promise<void> {
    await db.delete(eventRegistrations)
      .where(and(eq(eventRegistrations.eventId, eventId), eq(eventRegistrations.userId, userId)));
    const remaining = await this.getEventRegistrations(eventId);
    await db.update(trainerEvents)
      .set({ currentParticipants: remaining.length })
      .where(eq(trainerEvents.id, eventId));
  }

  // ─── Trainer Revenues ───
  async getTrainerRevenues(trainerId: string): Promise<TrainerRevenue[]> {
    return db.select().from(trainerRevenues)
      .where(eq(trainerRevenues.trainerId, trainerId))
      .orderBy(desc(trainerRevenues.date));
  }

  async createTrainerRevenue(data: Omit<TrainerRevenue, "id" | "createdAt">): Promise<TrainerRevenue> {
    const [revenue] = await db.insert(trainerRevenues).values(data).returning();
    return revenue;
  }

  async updateTrainerRevenue(id: string, data: Partial<TrainerRevenue>): Promise<TrainerRevenue | undefined> {
    const [revenue] = await db.update(trainerRevenues).set(data).where(eq(trainerRevenues.id, id)).returning();
    return revenue;
  }

  async deleteTrainerRevenue(id: string): Promise<void> {
    await db.delete(trainerRevenues).where(eq(trainerRevenues.id, id));
  }

  // ─── Trainers for User ───
  async getTrainersForUser(userId: string): Promise<Trainer[]> {
    const user = await this.getUser(userId);
    if (!user) return [];
    const members = await db.select().from(trainerMembers)
      .where(eq(trainerMembers.memberEmail, user.email));
    const trainerIds = members.map(m => m.trainerId);
    if (trainerIds.length === 0) return [];
    const result: Trainer[] = [];
    for (const tid of trainerIds) {
      const t = await this.getTrainer(tid);
      if (t) result.push(t);
    }
    return result;
  }

  // ─── Analysis Records ───
  async getAnalysisRecords(userId: string, analysisType?: string): Promise<AnalysisRecord[]> {
    if (analysisType) {
      return db.select().from(analysisRecords)
        .where(and(eq(analysisRecords.userId, userId), eq(analysisRecords.analysisType, analysisType)))
        .orderBy(desc(analysisRecords.analyzedAt));
    }
    return db.select().from(analysisRecords)
      .where(eq(analysisRecords.userId, userId))
      .orderBy(desc(analysisRecords.analyzedAt));
  }

  async createAnalysisRecord(data: Omit<AnalysisRecord, "id" | "createdAt">): Promise<AnalysisRecord> {
    const [record] = await db.insert(analysisRecords).values(data).returning();
    return record;
  }

  async getAnalysisRecord(id: string): Promise<AnalysisRecord | undefined> {
    const [record] = await db.select().from(analysisRecords).where(eq(analysisRecords.id, id));
    return record;
  }
}

export const storage = new DatabaseStorage();
