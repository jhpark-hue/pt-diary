import type { Express, Request, Response, NextFunction } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { db } from "./db";
import { pool } from "./db";
import {
  users, trainers, trainerMembers, analysisRecords, adminUsers, dataAnalyticsLogs,
  trainerEvents, trainerVideos, trainerSchedules, trainerRevenues, trainerPtLessons,
  memberPayments,
} from "@shared/schema";
import { eq, desc, sql, count, and } from "drizzle-orm";

const configuredSessionSecret = process.env.SESSION_SECRET;
if (!configuredSessionSecret) throw new Error("SESSION_SECRET must be set");
const JWT_SECRET = configuredSessionSecret;

function generateAdminToken(adminId: string): string {
  return jwt.sign({ adminId, type: "admin" }, JWT_SECRET, { expiresIn: "8h" });
}

function getAdminIdFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) return null;
  try {
    const decoded = jwt.verify(authHeader.slice(7), JWT_SECRET) as any;
    if (decoded.type === "admin") return decoded.adminId;
    return null;
  } catch {
    return null;
  }
}

function adminAuth(req: Request, res: Response, next: NextFunction) {
  const adminId = getAdminIdFromRequest(req);
  if (!adminId) {
    return res.status(401).json({ message: "관리자 인증이 필요합니다." });
  }
  (req as any).adminId = adminId;
  next();
}

const workoutRecords_table = sql.raw("workout_records");

export function registerAdminRoutes(app: Express) {
  app.post("/api/admin/login", async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ message: "이메일과 비밀번호를 입력해 주세요." });
      }
      const [admin] = await db.select().from(adminUsers).where(eq(adminUsers.email, email));
      if (!admin) {
        return res.status(401).json({ message: "이메일 또는 비밀번호가 올바르지 않습니다." });
      }
      const valid = await bcrypt.compare(password, admin.password);
      if (!valid) {
        return res.status(401).json({ message: "이메일 또는 비밀번호가 올바르지 않습니다." });
      }
      const token = generateAdminToken(admin.id);
      return res.json({ token, admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role } });
    } catch (error) {
      console.error("Admin login error:", error);
      return res.status(500).json({ message: "서버 오류" });
    }
  });

  app.get("/api/admin/me", adminAuth, async (req: Request, res: Response) => {
    try {
      const [admin] = await db.select().from(adminUsers).where(eq(adminUsers.id, (req as any).adminId));
      if (!admin) return res.status(404).json({ message: "관리자를 찾을 수 없습니다." });
      return res.json({ id: admin.id, email: admin.email, name: admin.name, role: admin.role });
    } catch (error) {
      return res.status(500).json({ message: "서버 오류" });
    }
  });

  app.get("/api/admin/dashboard", adminAuth, async (_req: Request, res: Response) => {
    try {
      const totalUsersResult = await pool.query("SELECT COUNT(*) as cnt FROM users");
      const totalTrainersResult = await pool.query("SELECT COUNT(*) as cnt FROM trainers WHERE approved = true");
      const pendingTrainersResult = await pool.query("SELECT COUNT(*) as cnt FROM trainers WHERE approved = false");
      const totalWorkoutRecords = await pool.query("SELECT COUNT(*) as cnt FROM workout_records");
      const totalAnalysis = await pool.query("SELECT COUNT(*) as cnt FROM analysis_records");
      const totalEvents = await pool.query("SELECT COUNT(*) as cnt FROM trainer_events WHERE is_active = true");

      const tierCounts = await pool.query("SELECT COALESCE(tier, 'general') as tier, COUNT(*) as cnt FROM users GROUP BY tier ORDER BY cnt DESC");
      const statusCounts = await pool.query("SELECT COALESCE(status, 'active') as status, COUNT(*) as cnt FROM users GROUP BY status ORDER BY cnt DESC");

      const recentUsers = await pool.query("SELECT id, name, email, tier, status, created_at FROM users ORDER BY created_at DESC LIMIT 5");

      const newUsersToday = await pool.query("SELECT COUNT(*) as cnt FROM users WHERE created_at >= CURRENT_DATE");
      const newUsersWeek = await pool.query("SELECT COUNT(*) as cnt FROM users WHERE created_at >= CURRENT_DATE - INTERVAL '7 days'");
      const newUsersMonth = await pool.query("SELECT COUNT(*) as cnt FROM users WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'");

      const workoutByType = await pool.query("SELECT record_type, COUNT(*) as cnt FROM workout_records GROUP BY record_type ORDER BY cnt DESC");
      const analysisByType = await pool.query("SELECT analysis_type, COUNT(*) as cnt FROM analysis_records GROUP BY analysis_type ORDER BY cnt DESC");

      let aiUsageSummary = { totalCalls: 0, totalCost: 0, todayCalls: 0, todayCost: 0, byEndpoint: [] as any[] };
      try {
        const aiTotal = await pool.query("SELECT COUNT(*) as cnt, COALESCE(SUM(estimated_cost), 0) as total_cost FROM ai_usage_logs");
        const aiToday = await pool.query("SELECT COUNT(*) as cnt, COALESCE(SUM(estimated_cost), 0) as total_cost FROM ai_usage_logs WHERE created_at >= CURRENT_DATE");
        const aiByEndpoint = await pool.query("SELECT endpoint, COUNT(*) as cnt, COALESCE(SUM(estimated_cost), 0) as total_cost, COALESCE(SUM(total_tokens), 0) as total_tokens FROM ai_usage_logs GROUP BY endpoint ORDER BY total_cost DESC");
        aiUsageSummary = {
          totalCalls: parseInt(aiTotal.rows[0].cnt),
          totalCost: parseFloat(aiTotal.rows[0].total_cost),
          todayCalls: parseInt(aiToday.rows[0].cnt),
          todayCost: parseFloat(aiToday.rows[0].total_cost),
          byEndpoint: aiByEndpoint.rows,
        };
      } catch (e) {}

      let pendingTrainersList: any[] = [];
      try {
        const pending = await pool.query("SELECT id, name, email, phone, specialties, created_at FROM trainers WHERE approved = false ORDER BY created_at DESC LIMIT 10");
        pendingTrainersList = pending.rows;
      } catch (e) {}

      return res.json({
        totalUsers: parseInt(totalUsersResult.rows[0].cnt),
        totalTrainers: parseInt(totalTrainersResult.rows[0].cnt),
        pendingTrainers: parseInt(pendingTrainersResult.rows[0].cnt),
        totalWorkoutRecords: parseInt(totalWorkoutRecords.rows[0].cnt),
        totalAnalysis: parseInt(totalAnalysis.rows[0].cnt),
        totalActiveEvents: parseInt(totalEvents.rows[0].cnt),
        tierDistribution: tierCounts.rows,
        statusDistribution: statusCounts.rows,
        recentUsers: recentUsers.rows,
        newUsersToday: parseInt(newUsersToday.rows[0].cnt),
        newUsersWeek: parseInt(newUsersWeek.rows[0].cnt),
        newUsersMonth: parseInt(newUsersMonth.rows[0].cnt),
        workoutByType: workoutByType.rows,
        analysisByType: analysisByType.rows,
        aiUsage: aiUsageSummary,
        pendingTrainersList,
      });
    } catch (error) {
      console.error("Dashboard error:", error);
      return res.status(500).json({ message: "대시보드 데이터 조회 실패" });
    }
  });

  app.get("/api/admin/members", adminAuth, async (req: Request, res: Response) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const search = (req.query.search as string) || "";
      const tierFilter = (req.query.tier as string) || "";
      const statusFilter = (req.query.status as string) || "";
      const offset = (page - 1) * limit;

      let whereClause = "WHERE 1=1";
      const params: any[] = [];
      let paramIdx = 1;

      if (search) {
        whereClause += ` AND (u.name ILIKE $${paramIdx} OR u.email ILIKE $${paramIdx})`;
        params.push(`%${search}%`);
        paramIdx++;
      }
      if (tierFilter) {
        whereClause += ` AND u.tier = $${paramIdx}`;
        params.push(tierFilter);
        paramIdx++;
      }
      if (statusFilter) {
        whereClause += ` AND u.status = $${paramIdx}`;
        params.push(statusFilter);
        paramIdx++;
      }

      const countResult = await pool.query(
        `SELECT COUNT(*) as cnt FROM users u ${whereClause}`, params
      );
      const total = parseInt(countResult.rows[0].cnt);

      const membersResult = await pool.query(
        `SELECT u.id, u.name, u.email, u.provider, u.tier, u.status, u.instagram_handle, u.created_at,
        (SELECT COUNT(*) FROM workout_records wr WHERE wr.user_id = u.id) as workout_count,
        (SELECT COUNT(*) FROM analysis_records ar WHERE ar.user_id = u.id) as analysis_count,
        (SELECT tm.trainer_id FROM trainer_members tm WHERE tm.user_id = u.id LIMIT 1) as linked_trainer_id
        FROM users u ${whereClause}
        ORDER BY u.created_at DESC LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        [...params, limit, offset]
      );

      return res.json({
        members: membersResult.rows,
        total,
        page,
        totalPages: Math.ceil(total / limit),
      });
    } catch (error) {
      console.error("Admin members error:", error);
      return res.status(500).json({ message: "회원 목록 조회 실패" });
    }
  });

  app.put("/api/admin/members/:id/tier", adminAuth, async (req: Request, res: Response) => {
    try {
      const { tier } = req.body;
      const validTiers = ["general", "bronze", "silver", "gold", "vip"];
      if (!validTiers.includes(tier)) {
        return res.status(400).json({ message: "유효하지 않은 등급입니다." });
      }
      await pool.query("UPDATE users SET tier = $1 WHERE id = $2", [tier, req.params.id]);
      return res.json({ success: true });
    } catch (error) {
      return res.status(500).json({ message: "등급 변경 실패" });
    }
  });

  app.put("/api/admin/members/:id/status", adminAuth, async (req: Request, res: Response) => {
    try {
      const { status } = req.body;
      const validStatuses = ["active", "inactive", "suspended"];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ message: "유효하지 않은 상태입니다." });
      }
      await pool.query("UPDATE users SET status = $1 WHERE id = $2", [status, req.params.id]);
      return res.json({ success: true });
    } catch (error) {
      return res.status(500).json({ message: "상태 변경 실패" });
    }
  });

  app.get("/api/admin/members/:id", adminAuth, async (req: Request, res: Response) => {
    try {
      const memberResult = await pool.query(
        `SELECT u.*, 
        (SELECT COUNT(*) FROM workout_records wr WHERE wr.user_id = u.id) as workout_count,
        (SELECT COUNT(*) FROM analysis_records ar WHERE ar.user_id = u.id) as analysis_count
        FROM users u WHERE u.id = $1`, [req.params.id]
      );
      if (memberResult.rows.length === 0) {
        return res.status(404).json({ message: "회원을 찾을 수 없습니다." });
      }

      const workouts = await pool.query(
        "SELECT id, record_type, data, created_at FROM workout_records WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20",
        [req.params.id]
      );

      const analyses = await pool.query(
        "SELECT id, analysis_type, qualitative_data, quantitative_data, analyzed_at FROM analysis_records WHERE user_id = $1 ORDER BY analyzed_at DESC LIMIT 10",
        [req.params.id]
      );

      return res.json({
        member: memberResult.rows[0],
        recentWorkouts: workouts.rows,
        recentAnalyses: analyses.rows,
      });
    } catch (error) {
      return res.status(500).json({ message: "회원 상세 조회 실패" });
    }
  });

  app.get("/api/admin/trainers", adminAuth, async (req: Request, res: Response) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const approvedFilter = req.query.approved as string;
      const offset = (page - 1) * limit;

      let whereClause = "WHERE 1=1";
      const params: any[] = [];
      let paramIdx = 1;

      if (approvedFilter === "true") {
        whereClause += " AND t.approved = true";
      } else if (approvedFilter === "false") {
        whereClause += " AND t.approved = false";
      }

      const countResult = await pool.query(`SELECT COUNT(*) as cnt FROM trainers t ${whereClause}`, params);
      const total = parseInt(countResult.rows[0].cnt);

      const trainersResult = await pool.query(
        `SELECT t.id, t.name, t.email, t.phone, t.specialties, t.approved, t.created_at, t.career, t.certifications,
        (SELECT COUNT(*) FROM trainer_members tm WHERE tm.trainer_id = t.id) as member_count,
        (SELECT COUNT(*) FROM trainer_videos tv WHERE tv.trainer_id = t.id) as video_count,
        (SELECT COUNT(*) FROM trainer_schedules ts WHERE ts.trainer_id = t.id) as schedule_count,
        (SELECT COUNT(*) FROM trainer_events te WHERE te.trainer_id = t.id) as event_count,
        (SELECT COALESCE(SUM(tr.amount), 0) FROM trainer_revenues tr WHERE tr.trainer_id = t.id) as total_revenue
        FROM trainers t ${whereClause}
        ORDER BY t.created_at DESC LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        [...params, limit, offset]
      );

      return res.json({
        trainers: trainersResult.rows,
        total,
        page,
        totalPages: Math.ceil(total / limit),
      });
    } catch (error) {
      console.error("Admin trainers error:", error);
      return res.status(500).json({ message: "트레이너 목록 조회 실패" });
    }
  });

  app.put("/api/admin/trainers/:id/approve", adminAuth, async (req: Request, res: Response) => {
    try {
      const { approved } = req.body;
      await pool.query("UPDATE trainers SET approved = $1 WHERE id = $2", [approved, req.params.id]);
      return res.json({ success: true });
    } catch (error) {
      return res.status(500).json({ message: "승인 상태 변경 실패" });
    }
  });

  app.get("/api/admin/trainers/:id", adminAuth, async (req: Request, res: Response) => {
    try {
      const trainerResult = await pool.query(
        `SELECT t.*,
        (SELECT COUNT(*) FROM trainer_members tm WHERE tm.trainer_id = t.id) as member_count,
        (SELECT COUNT(*) FROM trainer_videos tv WHERE tv.trainer_id = t.id) as video_count,
        (SELECT COUNT(*) FROM trainer_events te WHERE te.trainer_id = t.id) as event_count,
        (SELECT COALESCE(SUM(tr.amount), 0) FROM trainer_revenues tr WHERE tr.trainer_id = t.id) as total_revenue
        FROM trainers t WHERE t.id = $1`, [req.params.id]
      );
      if (trainerResult.rows.length === 0) {
        return res.status(404).json({ message: "트레이너를 찾을 수 없습니다." });
      }

      const members = await pool.query(
        "SELECT id, member_name, member_email, member_phone, user_id, created_at FROM trainer_members WHERE trainer_id = $1 ORDER BY created_at DESC",
        [req.params.id]
      );

      return res.json({
        trainer: trainerResult.rows[0],
        members: members.rows,
      });
    } catch (error) {
      return res.status(500).json({ message: "트레이너 상세 조회 실패" });
    }
  });

  app.get("/api/admin/members/:id/workouts", adminAuth, async (req: Request, res: Response) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const typeFilter = (req.query.type as string) || "";
      const offset = (page - 1) * limit;

      let whereClause = "WHERE user_id = $1";
      const params: any[] = [req.params.id];
      let paramIdx = 2;

      if (typeFilter) {
        whereClause += ` AND record_type = $${paramIdx}`;
        params.push(typeFilter);
        paramIdx++;
      }

      const countResult = await pool.query(
        `SELECT COUNT(*) as cnt FROM workout_records ${whereClause}`, params
      );
      const total = parseInt(countResult.rows[0].cnt);

      const workouts = await pool.query(
        `SELECT id, record_type, data, created_at, updated_at 
         FROM workout_records ${whereClause}
         ORDER BY created_at DESC LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        [...params, limit, offset]
      );

      return res.json({
        workouts: workouts.rows,
        total,
        page,
        totalPages: Math.ceil(total / limit),
      });
    } catch (error) {
      console.error("Member workouts error:", error);
      return res.status(500).json({ message: "운동 기록 조회 실패" });
    }
  });

  app.get("/api/admin/members/:id/analyses", adminAuth, async (req: Request, res: Response) => {
    try {
      const analyses = await pool.query(
        `SELECT id, analysis_type, qualitative_data, quantitative_data, raw_result, analyzed_at, created_at
         FROM analysis_records WHERE user_id = $1 ORDER BY analyzed_at DESC`,
        [req.params.id]
      );

      return res.json({ analyses: analyses.rows });
    } catch (error) {
      console.error("Member analyses error:", error);
      return res.status(500).json({ message: "분석 기록 조회 실패" });
    }
  });

  app.get("/api/admin/members/:id/body-trend", adminAuth, async (req: Request, res: Response) => {
    try {
      const analyses = await pool.query(
        `SELECT id, analysis_type, qualitative_data, quantitative_data, analyzed_at
         FROM analysis_records WHERE user_id = $1 AND analysis_type = 'body'
         ORDER BY analyzed_at ASC`,
        [req.params.id]
      );

      const workoutSummary = await pool.query(
        `SELECT 
           COUNT(*) as total_workouts,
           COUNT(CASE WHEN data->>'activityLevel' LIKE '야외%' THEN 1 END) as outdoor_count,
           COUNT(CASE WHEN data->>'activityLevel' IN ('헬스장', '홈트레이닝') AND (data->>'dailyReport' LIKE '[%]%완료%' OR data->>'dailyReport' LIKE '[%]%done ·%') THEN 1 END) as routine_count,
           COUNT(CASE WHEN data->>'activityLevel' NOT LIKE '야외%' AND ((data->>'dailyReport' NOT LIKE '[%]%완료%' AND data->>'dailyReport' NOT LIKE '[%]%done ·%') OR data->>'dailyReport' IS NULL) THEN 1 END) as personal_count
         FROM workout_records WHERE user_id = $1 AND record_type = 'personal_exercise'`,
        [req.params.id]
      );

      const routineRecords = await pool.query(
        `SELECT data, created_at FROM workout_records 
         WHERE user_id = $1 AND record_type = 'personal_exercise' 
         AND data->>'activityLevel' IN ('헬스장', '홈트레이닝')
         AND (data->>'dailyReport' LIKE '[%]%완료%' OR data->>'dailyReport' LIKE '[%]%done ·%')
         ORDER BY created_at DESC LIMIT 20`,
        [req.params.id]
      );

      const outdoorRecords = await pool.query(
        `SELECT data, created_at FROM workout_records 
         WHERE user_id = $1 AND record_type = 'personal_exercise' 
         AND data->>'activityLevel' LIKE '야외%'
         ORDER BY created_at DESC LIMIT 20`,
        [req.params.id]
      );

      return res.json({
        bodyAnalyses: analyses.rows,
        workoutSummary: workoutSummary.rows[0] || {},
        routineRecords: routineRecords.rows,
        outdoorRecords: outdoorRecords.rows,
      });
    } catch (error) {
      console.error("Member body trend error:", error);
      return res.status(500).json({ message: "체형 변화 추이 조회 실패" });
    }
  });

  app.get("/api/admin/members/:id/payments", adminAuth, async (req: Request, res: Response) => {
    try {
      const payments = await pool.query(
        `SELECT id, amount, payment_type, description, payment_date, status, created_at
         FROM member_payments WHERE user_id = $1 ORDER BY payment_date DESC`,
        [req.params.id]
      );
      const totalResult = await pool.query(
        `SELECT COALESCE(SUM(amount), 0) as total FROM member_payments WHERE user_id = $1 AND status = 'completed'`,
        [req.params.id]
      );
      return res.json({
        payments: payments.rows,
        totalPaid: parseInt(totalResult.rows[0].total),
      });
    } catch (error) {
      return res.status(500).json({ message: "결제 내역 조회 실패" });
    }
  });

  app.get("/api/admin/revenue/overview", adminAuth, async (_req: Request, res: Response) => {
    try {
      const memberRevenueTotal = await pool.query(
        `SELECT COALESCE(SUM(amount), 0) as total FROM member_payments WHERE status = 'completed'`
      );
      const trainerRevenueTotal = await pool.query(
        `SELECT COALESCE(SUM(amount), 0) as total FROM trainer_revenues`
      );
      const paidMembersCount = await pool.query(
        `SELECT COUNT(DISTINCT user_id) as cnt FROM member_payments WHERE status = 'completed'`
      );
      const monthlyMemberRevenue = await pool.query(
        `SELECT SUBSTRING(payment_date, 1, 7) as month, SUM(amount) as total, COUNT(*) as cnt
         FROM member_payments WHERE status = 'completed'
         GROUP BY SUBSTRING(payment_date, 1, 7)
         ORDER BY month DESC LIMIT 12`
      );
      const monthlyTrainerRevenue = await pool.query(
        `SELECT SUBSTRING(date, 1, 7) as month, SUM(amount) as total, COUNT(*) as cnt
         FROM trainer_revenues
         GROUP BY SUBSTRING(date, 1, 7)
         ORDER BY month DESC LIMIT 12`
      );
      const revenueByPaymentType = await pool.query(
        `SELECT payment_type, SUM(amount) as total, COUNT(*) as cnt
         FROM member_payments WHERE status = 'completed'
         GROUP BY payment_type ORDER BY total DESC`
      );
      const revenueByTrainerCategory = await pool.query(
        `SELECT category, SUM(amount) as total, COUNT(*) as cnt
         FROM trainer_revenues GROUP BY category ORDER BY total DESC`
      );
      const topPayingMembers = await pool.query(
        `SELECT u.id, u.name, u.email, u.tier, SUM(mp.amount) as total_paid, COUNT(mp.id) as payment_count
         FROM member_payments mp JOIN users u ON u.id = mp.user_id
         WHERE mp.status = 'completed'
         GROUP BY u.id, u.name, u.email, u.tier
         ORDER BY total_paid DESC LIMIT 10`
      );
      const topRevenueTrainers = await pool.query(
        `SELECT t.id, t.name, t.email, SUM(tr.amount) as total_revenue, COUNT(tr.id) as revenue_count,
         (SELECT COUNT(*) FROM trainer_members tm WHERE tm.trainer_id = t.id) as member_count
         FROM trainer_revenues tr JOIN trainers t ON t.id = tr.trainer_id
         GROUP BY t.id, t.name, t.email
         ORDER BY total_revenue DESC LIMIT 10`
      );

      return res.json({
        memberRevenueTotal: parseInt(memberRevenueTotal.rows[0].total),
        trainerRevenueTotal: parseInt(trainerRevenueTotal.rows[0].total),
        paidMembersCount: parseInt(paidMembersCount.rows[0].cnt),
        monthlyMemberRevenue: monthlyMemberRevenue.rows,
        monthlyTrainerRevenue: monthlyTrainerRevenue.rows,
        revenueByPaymentType: revenueByPaymentType.rows,
        revenueByTrainerCategory: revenueByTrainerCategory.rows,
        topPayingMembers: topPayingMembers.rows,
        topRevenueTrainers: topRevenueTrainers.rows,
      });
    } catch (error) {
      console.error("Revenue overview error:", error);
      return res.status(500).json({ message: "매출 개요 조회 실패" });
    }
  });

  app.get("/api/admin/revenue/members", adminAuth, async (req: Request, res: Response) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const search = (req.query.search as string) || "";
      const offset = (page - 1) * limit;

      let whereClause = "WHERE 1=1";
      const params: any[] = [];
      let paramIdx = 1;

      if (search) {
        whereClause += ` AND (u.name ILIKE $${paramIdx} OR u.email ILIKE $${paramIdx})`;
        params.push(`%${search}%`);
        paramIdx++;
      }

      const countResult = await pool.query(
        `SELECT COUNT(*) as cnt FROM member_payments mp JOIN users u ON u.id = mp.user_id ${whereClause}`, params
      );
      const total = parseInt(countResult.rows[0].cnt);

      const payments = await pool.query(
        `SELECT mp.id, mp.amount, mp.payment_type, mp.description, mp.payment_date, mp.status, mp.created_at,
         u.id as user_id, u.name as user_name, u.email as user_email, u.tier as user_tier
         FROM member_payments mp JOIN users u ON u.id = mp.user_id ${whereClause}
         ORDER BY mp.payment_date DESC LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        [...params, limit, offset]
      );

      return res.json({
        payments: payments.rows,
        total,
        page,
        totalPages: Math.ceil(total / limit),
      });
    } catch (error) {
      console.error("Revenue members error:", error);
      return res.status(500).json({ message: "회원 매출 조회 실패" });
    }
  });

  app.post("/api/admin/revenue/members", adminAuth, async (req: Request, res: Response) => {
    try {
      const { userId, amount, paymentType, description, paymentDate, status } = req.body;
      if (!userId || !amount || !paymentType || !paymentDate) {
        return res.status(400).json({ message: "필수 항목을 입력해 주세요." });
      }
      await pool.query(
        `INSERT INTO member_payments (user_id, amount, payment_type, description, payment_date, status)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [userId, amount, paymentType, description || '', paymentDate, status || 'completed']
      );
      return res.json({ success: true });
    } catch (error) {
      console.error("Add member payment error:", error);
      return res.status(500).json({ message: "결제 등록 실패" });
    }
  });

  app.delete("/api/admin/revenue/members/:id", adminAuth, async (req: Request, res: Response) => {
    try {
      await pool.query("DELETE FROM member_payments WHERE id = $1", [req.params.id]);
      return res.json({ success: true });
    } catch (error) {
      return res.status(500).json({ message: "결제 삭제 실패" });
    }
  });

  app.get("/api/admin/revenue/trainers", adminAuth, async (req: Request, res: Response) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const trainerId = (req.query.trainerId as string) || "";
      const offset = (page - 1) * limit;

      let whereClause = "WHERE 1=1";
      const params: any[] = [];
      let paramIdx = 1;

      if (trainerId) {
        whereClause += ` AND tr.trainer_id = $${paramIdx}`;
        params.push(trainerId);
        paramIdx++;
      }

      const countResult = await pool.query(
        `SELECT COUNT(*) as cnt FROM trainer_revenues tr ${whereClause}`, params
      );
      const total = parseInt(countResult.rows[0].cnt);

      const revenues = await pool.query(
        `SELECT tr.id, tr.trainer_id, tr.date, tr.amount, tr.category, tr.member_name, tr.description, tr.created_at,
         t.name as trainer_name, t.email as trainer_email
         FROM trainer_revenues tr JOIN trainers t ON t.id = tr.trainer_id ${whereClause}
         ORDER BY tr.date DESC LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        [...params, limit, offset]
      );

      return res.json({
        revenues: revenues.rows,
        total,
        page,
        totalPages: Math.ceil(total / limit),
      });
    } catch (error) {
      console.error("Revenue trainers error:", error);
      return res.status(500).json({ message: "트레이너 매출 조회 실패" });
    }
  });

  app.post("/api/admin/revenue/trainers", adminAuth, async (req: Request, res: Response) => {
    try {
      const { trainerId, date, amount, category, memberName, description } = req.body;
      if (!trainerId || !date || !amount || !category) {
        return res.status(400).json({ message: "필수 항목을 입력해 주세요." });
      }
      await pool.query(
        `INSERT INTO trainer_revenues (trainer_id, date, amount, category, member_name, description)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [trainerId, date, amount, category, memberName || '', description || '']
      );
      return res.json({ success: true });
    } catch (error) {
      console.error("Add trainer revenue error:", error);
      return res.status(500).json({ message: "매출 등록 실패" });
    }
  });

  app.delete("/api/admin/revenue/trainers/:id", adminAuth, async (req: Request, res: Response) => {
    try {
      await pool.query("DELETE FROM trainer_revenues WHERE id = $1", [req.params.id]);
      return res.json({ success: true });
    } catch (error) {
      return res.status(500).json({ message: "매출 삭제 실패" });
    }
  });

  app.get("/api/admin/revenue/trainers-list", adminAuth, async (_req: Request, res: Response) => {
    try {
      const trainers = await pool.query(
        `SELECT id, name, email FROM trainers WHERE approved = true ORDER BY name`
      );
      return res.json({ trainers: trainers.rows });
    } catch (error) {
      return res.status(500).json({ message: "트레이너 목록 조회 실패" });
    }
  });

  app.get("/api/admin/revenue/members-list", adminAuth, async (_req: Request, res: Response) => {
    try {
      const members = await pool.query(
        `SELECT id, name, email, tier FROM users ORDER BY name LIMIT 200`
      );
      return res.json({ members: members.rows });
    } catch (error) {
      return res.status(500).json({ message: "회원 목록 조회 실패" });
    }
  });

  app.get("/api/admin/data-analytics", adminAuth, async (req: Request, res: Response) => {
    try {
      const workoutStats = await pool.query(`
        SELECT record_type, COUNT(*) as cnt,
        COUNT(DISTINCT user_id) as unique_users
        FROM workout_records GROUP BY record_type
      `);

      const analysisStats = await pool.query(`
        SELECT analysis_type, COUNT(*) as cnt,
        COUNT(DISTINCT user_id) as unique_users
        FROM analysis_records GROUP BY analysis_type
      `);

      const dailyWorkouts = await pool.query(`
        SELECT DATE(to_timestamp(created_at / 1000)) as date, COUNT(*) as cnt
        FROM workout_records
        WHERE created_at > EXTRACT(EPOCH FROM NOW() - INTERVAL '30 days') * 1000
        GROUP BY DATE(to_timestamp(created_at / 1000))
        ORDER BY date DESC LIMIT 30
      `);

      const userGrowth = await pool.query(`
        SELECT DATE(created_at) as date, COUNT(*) as cnt
        FROM users
        WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
        GROUP BY DATE(created_at) ORDER BY date
      `);

      const topActiveUsers = await pool.query(`
        SELECT u.id, u.name, u.email, u.tier,
        COUNT(wr.id) as workout_count
        FROM users u
        LEFT JOIN workout_records wr ON wr.user_id = u.id
        GROUP BY u.id, u.name, u.email, u.tier
        ORDER BY workout_count DESC LIMIT 10
      `);

      const trainerPerformance = await pool.query(`
        SELECT t.id, t.name, t.email,
        (SELECT COUNT(*) FROM trainer_members tm WHERE tm.trainer_id = t.id) as member_count,
        (SELECT COALESCE(SUM(tr.amount), 0) FROM trainer_revenues tr WHERE tr.trainer_id = t.id) as total_revenue,
        (SELECT COUNT(*) FROM trainer_pt_lessons tpl WHERE tpl.trainer_id = t.id) as lesson_count
        FROM trainers t WHERE t.approved = true
        ORDER BY member_count DESC
      `);

      const dataVolume = await pool.query(`
        SELECT 
        (SELECT COUNT(*) FROM workout_records) as workouts,
        (SELECT COUNT(*) FROM analysis_records) as analyses,
        (SELECT COUNT(*) FROM trainer_pt_lessons) as pt_lessons,
        (SELECT COUNT(*) FROM trainer_events) as events,
        (SELECT COUNT(*) FROM event_registrations) as registrations
      `);

      const routineStats = await pool.query(`
        SELECT data->>'activityLevel' as activity_level, COUNT(*) as cnt,
        COUNT(DISTINCT user_id) as unique_users
        FROM workout_records 
        WHERE record_type = 'personal_exercise'
        AND data->>'activityLevel' IN ('헬스장', '홈트레이닝')
        AND (data->>'dailyReport' LIKE '[%]%완료%' OR data->>'dailyReport' LIKE '[%]%done ·%')
        GROUP BY data->>'activityLevel'
      `);

      const outdoorStats = await pool.query(`
        SELECT data->>'activityLevel' as activity_level, COUNT(*) as cnt,
        COUNT(DISTINCT user_id) as unique_users
        FROM workout_records 
        WHERE record_type = 'personal_exercise'
        AND data->>'activityLevel' LIKE '야외%'
        GROUP BY data->>'activityLevel'
      `);

      const recentRoutines = await pool.query(`
        SELECT u.name as user_name, wr.data, wr.created_at
        FROM workout_records wr
        JOIN users u ON u.id = wr.user_id
        WHERE wr.record_type = 'personal_exercise'
        AND wr.data->>'activityLevel' IN ('헬스장', '홈트레이닝')
        AND (wr.data->>'dailyReport' LIKE '[%]%완료%' OR wr.data->>'dailyReport' LIKE '[%]%done ·%')
        ORDER BY wr.created_at DESC LIMIT 15
      `);

      const recentOutdoor = await pool.query(`
        SELECT u.name as user_name, wr.data, wr.created_at
        FROM workout_records wr
        JOIN users u ON u.id = wr.user_id
        WHERE wr.record_type = 'personal_exercise'
        AND wr.data->>'activityLevel' LIKE '야외%'
        ORDER BY wr.created_at DESC LIMIT 15
      `);

      const routineUsageStats = await pool.query(`
        SELECT routine_type, COUNT(*) as total_usage,
        COUNT(DISTINCT user_id) as unique_users
        FROM routine_usage_logs
        GROUP BY routine_type
      `);

      const routineUsageByTrainer = await pool.query(`
        SELECT t.name as trainer_name, rul.routine_name,
        COUNT(*) as usage_count,
        COUNT(DISTINCT rul.user_id) as unique_users
        FROM routine_usage_logs rul
        LEFT JOIN trainers t ON t.id = rul.trainer_id
        WHERE rul.trainer_id IS NOT NULL
        GROUP BY t.name, rul.routine_name
        ORDER BY usage_count DESC LIMIT 20
      `);

      const topRoutines = await pool.query(`
        SELECT routine_name, routine_type, COUNT(*) as usage_count,
        COUNT(DISTINCT user_id) as unique_users
        FROM routine_usage_logs
        GROUP BY routine_name, routine_type
        ORDER BY usage_count DESC LIMIT 15
      `);

      const dailyRoutineUsage = await pool.query(`
        SELECT DATE(completed_at) as date, COUNT(*) as cnt
        FROM routine_usage_logs
        WHERE completed_at >= CURRENT_DATE - INTERVAL '30 days'
        GROUP BY DATE(completed_at)
        ORDER BY date DESC LIMIT 30
      `);

      return res.json({
        workoutStats: workoutStats.rows,
        analysisStats: analysisStats.rows,
        dailyWorkouts: dailyWorkouts.rows,
        userGrowth: userGrowth.rows,
        topActiveUsers: topActiveUsers.rows,
        trainerPerformance: trainerPerformance.rows,
        dataVolume: dataVolume.rows[0],
        routineStats: routineStats.rows,
        outdoorStats: outdoorStats.rows,
        recentRoutines: recentRoutines.rows,
        recentOutdoor: recentOutdoor.rows,
        routineUsageStats: routineUsageStats.rows,
        routineUsageByTrainer: routineUsageByTrainer.rows,
        topRoutines: topRoutines.rows,
        dailyRoutineUsage: dailyRoutineUsage.rows,
      });
    } catch (error) {
      console.error("Data analytics error:", error);
      return res.status(500).json({ message: "데이터 분석 조회 실패" });
    }
  });

  // ==================== 회원권(멤버십) 관리 ====================

  app.get("/api/admin/memberships", adminAuth, async (req: Request, res: Response) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 15;
      const search = (req.query.search as string) || "";
      const filter = (req.query.filter as string) || ""; // active | expiring | expired
      const offset = (page - 1) * limit;

      let whereClause = "WHERE 1=1";
      const params: any[] = [];
      let paramIdx = 1;

      if (search) {
        whereClause += ` AND (u.name ILIKE $${paramIdx} OR u.email ILIKE $${paramIdx})`;
        params.push(`%${search}%`);
        paramIdx++;
      }
      if (filter === "active") {
        whereClause += ` AND ms.status = 'active' AND ms.end_date >= to_char(CURRENT_DATE, 'YYYY-MM-DD')`;
      } else if (filter === "expiring") {
        whereClause += ` AND ms.status = 'active' AND ms.end_date >= to_char(CURRENT_DATE, 'YYYY-MM-DD') AND ms.end_date <= to_char(CURRENT_DATE + INTERVAL '30 days', 'YYYY-MM-DD')`;
      } else if (filter === "expired") {
        whereClause += ` AND (ms.status = 'expired' OR ms.end_date < to_char(CURRENT_DATE, 'YYYY-MM-DD'))`;
      }

      const countResult = await pool.query(
        `SELECT COUNT(*) as cnt FROM memberships ms JOIN users u ON u.id = ms.user_id ${whereClause}`,
        params
      );
      const total = parseInt(countResult.rows[0].cnt);

      const rows = await pool.query(
        `SELECT ms.id, ms.user_id, ms.plan_name, ms.start_date, ms.end_date,
         ms.pt_sessions_total, ms.pt_sessions_used, ms.price, ms.status, ms.memo, ms.created_at,
         u.name as user_name, u.email as user_email, u.tier as user_tier,
         (ms.end_date < to_char(CURRENT_DATE, 'YYYY-MM-DD')) as is_past_end
         FROM memberships ms JOIN users u ON u.id = ms.user_id ${whereClause}
         ORDER BY ms.end_date DESC LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        [...params, limit, offset]
      );

      return res.json({
        memberships: rows.rows,
        total,
        page,
        totalPages: Math.ceil(total / limit),
      });
    } catch (error) {
      console.error("Memberships list error:", error);
      return res.status(500).json({ message: "회원권 목록 조회 실패" });
    }
  });

  app.get("/api/admin/members/:id/memberships", adminAuth, async (req: Request, res: Response) => {
    try {
      const rows = await pool.query(
        `SELECT id, user_id, plan_name, start_date, end_date, pt_sessions_total, pt_sessions_used,
         price, status, memo, created_at
         FROM memberships WHERE user_id = $1 ORDER BY start_date DESC`,
        [req.params.id]
      );
      return res.json({ memberships: rows.rows });
    } catch (error) {
      return res.status(500).json({ message: "회원권 조회 실패" });
    }
  });

  app.post("/api/admin/memberships", adminAuth, async (req: Request, res: Response) => {
    try {
      const { userId, planName, startDate, endDate, ptSessionsTotal, ptSessionsUsed, price, status, memo } = req.body;
      if (!userId || !planName || !startDate || !endDate) {
        return res.status(400).json({ message: "필수 항목을 입력해 주세요." });
      }
      await pool.query(
        `INSERT INTO memberships (user_id, plan_name, start_date, end_date, pt_sessions_total, pt_sessions_used, price, status, memo)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [userId, planName, startDate, endDate, ptSessionsTotal || 0, ptSessionsUsed || 0, price || 0, status || "active", memo || ""]
      );
      return res.json({ success: true });
    } catch (error) {
      console.error("Add membership error:", error);
      return res.status(500).json({ message: "회원권 등록 실패" });
    }
  });

  app.put("/api/admin/memberships/:id", adminAuth, async (req: Request, res: Response) => {
    try {
      const { planName, startDate, endDate, ptSessionsTotal, ptSessionsUsed, price, status, memo } = req.body;
      if (!planName || !startDate || !endDate) {
        return res.status(400).json({ message: "필수 항목을 입력해 주세요." });
      }
      await pool.query(
        `UPDATE memberships SET plan_name = $1, start_date = $2, end_date = $3,
         pt_sessions_total = $4, pt_sessions_used = $5, price = $6, status = $7, memo = $8, updated_at = NOW()
         WHERE id = $9`,
        [planName, startDate, endDate, ptSessionsTotal || 0, ptSessionsUsed || 0, price || 0, status || "active", memo || "", req.params.id]
      );
      return res.json({ success: true });
    } catch (error) {
      console.error("Update membership error:", error);
      return res.status(500).json({ message: "회원권 수정 실패" });
    }
  });

  app.delete("/api/admin/memberships/:id", adminAuth, async (req: Request, res: Response) => {
    try {
      await pool.query("DELETE FROM memberships WHERE id = $1", [req.params.id]);
      return res.json({ success: true });
    } catch (error) {
      return res.status(500).json({ message: "회원권 삭제 실패" });
    }
  });

  // ==================== 출석 관리 ====================

  app.get("/api/admin/attendance/summary", adminAuth, async (_req: Request, res: Response) => {
    try {
      const todayResult = await pool.query(
        `SELECT COUNT(*) as cnt FROM gym_attendance WHERE visit_date = to_char(CURRENT_DATE, 'YYYY-MM-DD')`
      );
      const weekResult = await pool.query(
        `SELECT COUNT(*) as cnt FROM gym_attendance WHERE visit_date >= to_char(CURRENT_DATE - INTERVAL '6 days', 'YYYY-MM-DD')`
      );
      const uniqueTodayResult = await pool.query(
        `SELECT COUNT(DISTINCT user_id) as cnt FROM gym_attendance WHERE visit_date = to_char(CURRENT_DATE, 'YYYY-MM-DD')`
      );
      const daily = await pool.query(
        `SELECT visit_date, COUNT(*) as cnt, COUNT(DISTINCT user_id) as unique_users
         FROM gym_attendance
         WHERE visit_date >= to_char(CURRENT_DATE - INTERVAL '13 days', 'YYYY-MM-DD')
         GROUP BY visit_date ORDER BY visit_date ASC`
      );
      const recent = await pool.query(
        `SELECT ga.id, ga.user_id, ga.visit_date, ga.check_in_at, ga.source,
         u.name as user_name, u.email as user_email
         FROM gym_attendance ga JOIN users u ON u.id = ga.user_id
         ORDER BY ga.check_in_at DESC LIMIT 20`
      );
      return res.json({
        todayCount: parseInt(todayResult.rows[0].cnt),
        weekCount: parseInt(weekResult.rows[0].cnt),
        uniqueTodayCount: parseInt(uniqueTodayResult.rows[0].cnt),
        dailyTrend: daily.rows,
        recentCheckIns: recent.rows,
      });
    } catch (error) {
      console.error("Attendance summary error:", error);
      return res.status(500).json({ message: "출석 요약 조회 실패" });
    }
  });

  app.post("/api/admin/attendance", adminAuth, async (req: Request, res: Response) => {
    try {
      const { userId, visitDate, source } = req.body;
      if (!userId || !visitDate) {
        return res.status(400).json({ message: "회원과 방문일을 입력해 주세요." });
      }
      await pool.query(
        `INSERT INTO gym_attendance (user_id, visit_date, source) VALUES ($1, $2, $3)`,
        [userId, visitDate, source || "manual"]
      );
      return res.json({ success: true });
    } catch (error) {
      console.error("Add attendance error:", error);
      return res.status(500).json({ message: "출석 등록 실패" });
    }
  });

  app.delete("/api/admin/attendance/:id", adminAuth, async (req: Request, res: Response) => {
    try {
      await pool.query("DELETE FROM gym_attendance WHERE id = $1", [req.params.id]);
      return res.json({ success: true });
    } catch (error) {
      return res.status(500).json({ message: "출석 삭제 실패" });
    }
  });

  app.get("/api/admin/members/:id/attendance", adminAuth, async (req: Request, res: Response) => {
    try {
      const rows = await pool.query(
        `SELECT id, visit_date, check_in_at, check_out_at, source
         FROM gym_attendance WHERE user_id = $1 ORDER BY visit_date DESC LIMIT 100`,
        [req.params.id]
      );
      const totalResult = await pool.query(
        `SELECT COUNT(*) as cnt FROM gym_attendance WHERE user_id = $1`,
        [req.params.id]
      );
      return res.json({
        attendance: rows.rows,
        total: parseInt(totalResult.rows[0].cnt),
      });
    } catch (error) {
      return res.status(500).json({ message: "출석 내역 조회 실패" });
    }
  });

  // ==================== 월별 매출 요약 ====================

  app.get("/api/admin/revenue/monthly-summary", adminAuth, async (_req: Request, res: Response) => {
    try {
      const memberMonthly = await pool.query(
        `SELECT SUBSTRING(payment_date, 1, 7) as month, COALESCE(SUM(amount), 0) as total, COUNT(*) as cnt
         FROM member_payments WHERE status = 'completed'
         AND payment_date >= to_char(CURRENT_DATE - INTERVAL '6 months', 'YYYY-MM-01')
         GROUP BY SUBSTRING(payment_date, 1, 7) ORDER BY month ASC`
      );
      const trainerMonthly = await pool.query(
        `SELECT SUBSTRING(date, 1, 7) as month, COALESCE(SUM(amount), 0) as total, COUNT(*) as cnt
         FROM trainer_revenues
         WHERE date >= to_char(CURRENT_DATE - INTERVAL '6 months', 'YYYY-MM-01')
         GROUP BY SUBSTRING(date, 1, 7) ORDER BY month ASC`
      );
      return res.json({
        memberMonthly: memberMonthly.rows,
        trainerMonthly: trainerMonthly.rows,
      });
    } catch (error) {
      console.error("Monthly summary error:", error);
      return res.status(500).json({ message: "월별 매출 요약 조회 실패" });
    }
  });

  // ==================== 트레이너 성과 (배정 회원수 + 이번달 PT + 매출) ====================

  app.get("/api/admin/trainers/performance", adminAuth, async (_req: Request, res: Response) => {
    try {
      const rows = await pool.query(
        `SELECT t.id, t.name, t.email, t.approved,
         (SELECT COUNT(*) FROM trainer_members tm WHERE tm.trainer_id = t.id) as assigned_members,
         (SELECT COUNT(*) FROM trainer_pt_lessons tpl WHERE tpl.trainer_id = t.id
           AND tpl.created_at >= date_trunc('month', CURRENT_DATE)) as pt_lessons_month,
         (SELECT COUNT(*) FROM trainer_pt_lessons tpl WHERE tpl.trainer_id = t.id) as pt_lessons_total,
         (SELECT COALESCE(SUM(tr.amount), 0) FROM trainer_revenues tr WHERE tr.trainer_id = t.id) as total_revenue,
         (SELECT COALESCE(SUM(tr.amount), 0) FROM trainer_revenues tr WHERE tr.trainer_id = t.id
           AND tr.date >= to_char(date_trunc('month', CURRENT_DATE), 'YYYY-MM-DD')) as revenue_month
         FROM trainers t WHERE t.approved = true
         ORDER BY assigned_members DESC, total_revenue DESC`
      );
      return res.json({ trainers: rows.rows });
    } catch (error) {
      console.error("Trainer performance error:", error);
      return res.status(500).json({ message: "트레이너 성과 조회 실패" });
    }
  });

  // ==================== CRM 통계 대시보드 ====================

  app.get("/api/admin/crm/stats", adminAuth, async (_req: Request, res: Response) => {
    try {
      const newMembersMonthly = await pool.query(
        `SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') as month, COUNT(*) as cnt
         FROM users
         WHERE created_at >= date_trunc('month', CURRENT_DATE - INTERVAL '5 months')
         GROUP BY date_trunc('month', created_at) ORDER BY month ASC`
      );
      const newMembersThisMonth = await pool.query(
        `SELECT COUNT(*) as cnt FROM users WHERE created_at >= date_trunc('month', CURRENT_DATE)`
      );
      const expiringCount = await pool.query(
        `SELECT COUNT(*) as cnt FROM memberships
         WHERE status = 'active' AND end_date >= to_char(CURRENT_DATE, 'YYYY-MM-DD')
         AND end_date <= to_char(CURRENT_DATE + INTERVAL '30 days', 'YYYY-MM-DD')`
      );
      const activeMembershipsCount = await pool.query(
        `SELECT COUNT(*) as cnt FROM memberships
         WHERE status = 'active' AND end_date >= to_char(CURRENT_DATE, 'YYYY-MM-DD')`
      );
      const attendanceTrend = await pool.query(
        `SELECT visit_date, COUNT(*) as cnt
         FROM gym_attendance
         WHERE visit_date >= to_char(CURRENT_DATE - INTERVAL '13 days', 'YYYY-MM-DD')
         GROUP BY visit_date ORDER BY visit_date ASC`
      );
      const revenueTrend = await pool.query(
        `SELECT month, COALESCE(SUM(total), 0) as total FROM (
           SELECT SUBSTRING(payment_date, 1, 7) as month, SUM(amount) as total
           FROM member_payments WHERE status = 'completed'
           AND payment_date >= to_char(CURRENT_DATE - INTERVAL '5 months', 'YYYY-MM-01')
           GROUP BY SUBSTRING(payment_date, 1, 7)
           UNION ALL
           SELECT SUBSTRING(date, 1, 7) as month, SUM(amount) as total
           FROM trainer_revenues
           WHERE date >= to_char(CURRENT_DATE - INTERVAL '5 months', 'YYYY-MM-01')
           GROUP BY SUBSTRING(date, 1, 7)
         ) sub GROUP BY month ORDER BY month ASC`
      );
      return res.json({
        newMembersMonthly: newMembersMonthly.rows,
        newMembersThisMonth: parseInt(newMembersThisMonth.rows[0].cnt),
        expiringCount: parseInt(expiringCount.rows[0].cnt),
        activeMembershipsCount: parseInt(activeMembershipsCount.rows[0].cnt),
        attendanceTrend: attendanceTrend.rows,
        revenueTrend: revenueTrend.rows,
      });
    } catch (error) {
      console.error("CRM stats error:", error);
      return res.status(500).json({ message: "CRM 통계 조회 실패" });
    }
  });
}
