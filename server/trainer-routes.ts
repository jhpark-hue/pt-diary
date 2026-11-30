import { type Express, type Request, type Response } from "express";
import bcrypt from "bcrypt";
import crypto from "crypto";
import { storage } from "./storage";
import { pool } from "./db";
import { generateToken, generateRefreshToken, getTrainerIdFromRequest, storeRefreshToken } from "./jwt";

export function registerTrainerRoutes(app: Express) {
  // ─── Trainer Auth ───
  app.post("/api/trainer/register", async (req: Request, res: Response) => {
    try {
      const { email, password, name, phone } = req.body;
      if (!email || !password || !name) {
        return res.status(400).json({ message: "이메일, 비밀번호, 이름을 입력해 주세요." });
      }
      if (password.length < 6) {
        return res.status(400).json({ message: "비밀번호는 6자 이상이어야 합니다." });
      }
      const existing = await storage.getTrainerByEmail(email);
      if (existing) {
        return res.status(409).json({ message: "이미 가입된 이메일입니다." });
      }
      const approvalToken = crypto.randomBytes(32).toString("hex");
      const trainer = await storage.createTrainer({ email, password, name, phone, approvalToken });
      console.log(`New trainer registration pending approval: ${name} (${email})`);

      return res.status(201).json({
        message: "가입 요청이 완료되었습니다. 관리자 승인 후 로그인할 수 있습니다.",
      });
    } catch (error) {
      console.error("Trainer register error:", error);
      return res.status(500).json({ message: "서버 오류가 발생했습니다." });
    }
  });

  app.get("/api/trainer/approve", async (req: Request, res: Response) => {
    return res.redirect("/admin#trainers");
  });

  app.post("/api/trainer/login", async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ message: "이메일과 비밀번호를 입력해 주세요." });
      }
      const trainer = await storage.getTrainerByEmail(email);
      if (!trainer) {
        return res.status(401).json({ message: "이메일 또는 비밀번호가 올바르지 않습니다." });
      }
      const isValid = await bcrypt.compare(password, trainer.password);
      if (!isValid) {
        return res.status(401).json({ message: "이메일 또는 비밀번호가 올바르지 않습니다." });
      }
      if (!trainer.approved) {
        return res.status(403).json({ message: "관리자 승인 대기 중입니다. 승인 후 로그인할 수 있습니다." });
      }
      req.session.trainerId = trainer.id;
      const token = generateToken({ trainerId: trainer.id, type: "trainer" });
      const refreshToken = generateRefreshToken({ trainerId: trainer.id, type: "trainer" });
      await storeRefreshToken(refreshToken, undefined, trainer.id);
      return res.json({
        id: trainer.id, email: trainer.email, name: trainer.name,
        phone: trainer.phone, bio: trainer.bio, specialties: trainer.specialties,
        career: trainer.career, certifications: trainer.certifications,
        profilePhoto: trainer.profilePhoto, fullBodyPhoto: trainer.fullBodyPhoto,
        philosophy: trainer.philosophy, approved: trainer.approved,
        token,
        refreshToken,
      });
    } catch (error) {
      console.error("Trainer login error:", error);
      return res.status(500).json({ message: "서버 오류가 발생했습니다." });
    }
  });

  app.post("/api/trainer/logout", (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ message: "로그아웃 실패" });
      }
      return res.json({ message: "로그아웃되었습니다." });
    });
  });

  app.get("/api/trainer/me", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    const trainer = await storage.getTrainer(trainerId);
    if (!trainer) {
      return res.status(404).json({ message: "트레이너를 찾을 수 없습니다." });
    }
    const token = generateToken({ trainerId: trainer.id, type: "trainer" });
    return res.json({
      id: trainer.id, email: trainer.email, name: trainer.name,
      phone: trainer.phone, bio: trainer.bio, specialties: trainer.specialties,
      career: trainer.career, certifications: trainer.certifications,
      profilePhoto: trainer.profilePhoto, fullBodyPhoto: trainer.fullBodyPhoto,
      philosophy: trainer.philosophy, approved: trainer.approved,
      token,
    });
  });

  app.put("/api/trainer/profile", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    const { name, phone, bio, specialties, career, certifications, profilePhoto, fullBodyPhoto, philosophy } = req.body;
    const trainer = await storage.updateTrainer(trainerId, { name, phone, bio, specialties, career, certifications, profilePhoto, fullBodyPhoto, philosophy });
    if (!trainer) return res.status(404).json({ message: "트레이너를 찾을 수 없습니다." });
    return res.json({
      id: trainer.id, email: trainer.email, name: trainer.name,
      phone: trainer.phone, bio: trainer.bio, specialties: trainer.specialties,
      career: trainer.career, certifications: trainer.certifications,
      profilePhoto: trainer.profilePhoto, fullBodyPhoto: trainer.fullBodyPhoto,
      philosophy: trainer.philosophy, approved: trainer.approved,
    });
  });

  // ─── Members ───
  app.get("/api/trainer/members", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    const members = await storage.getTrainerMembers(trainerId);
    return res.json(members);
  });

  app.post("/api/trainer/members", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    const { memberName, memberEmail, memberPhone, notes } = req.body;
    if (!memberName) return res.status(400).json({ message: "회원 이름을 입력해 주세요." });
    let userId: string | null = null;
    if (memberEmail) {
      const userResult = await pool.query("SELECT id FROM users WHERE email = $1", [memberEmail]);
      if (userResult.rows.length > 0) userId = userResult.rows[0].id;
    }
    const member = await storage.createTrainerMember({
      trainerId, memberName, memberEmail, memberPhone, notes, userId,
    });
    return res.status(201).json(member);
  });

  app.put("/api/trainer/members/:id", async (req: Request, res: Response) => {
    if (!getTrainerIdFromRequest(req)) return res.status(401).json({ message: "로그인이 필요합니다." });
    const member = await storage.updateTrainerMember(req.params.id as string, req.body);
    return res.json(member);
  });

  app.delete("/api/trainer/members/:id", async (req: Request, res: Response) => {
    if (!getTrainerIdFromRequest(req)) return res.status(401).json({ message: "로그인이 필요합니다." });
    await storage.deleteTrainerMember(req.params.id as string);
    return res.json({ message: "삭제되었습니다." });
  });

  // ─── Videos ───
  app.get("/api/trainer/videos", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    const videos = await storage.getTrainerVideos(trainerId);
    return res.json(videos);
  });

  app.post("/api/trainer/videos", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    const { title, description, videoUrl, category, targetMember } = req.body;
    if (!title || !videoUrl) return res.status(400).json({ message: "제목과 영상 URL을 입력해 주세요." });
    const video = await storage.createTrainerVideo({
      trainerId, title, description, videoUrl, category, targetMember,
    });
    return res.status(201).json(video);
  });

  app.put("/api/trainer/videos/:id", async (req: Request, res: Response) => {
    if (!getTrainerIdFromRequest(req)) return res.status(401).json({ message: "로그인이 필요합니다." });
    const video = await storage.updateTrainerVideo(req.params.id as string, req.body);
    return res.json(video);
  });

  app.delete("/api/trainer/videos/:id", async (req: Request, res: Response) => {
    if (!getTrainerIdFromRequest(req)) return res.status(401).json({ message: "로그인이 필요합니다." });
    await storage.deleteTrainerVideo(req.params.id as string);
    return res.json({ message: "삭제되었습니다." });
  });

  // ─── Schedules ───
  app.get("/api/trainer/schedules", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    const schedules = await storage.getTrainerSchedules(trainerId);
    return res.json(schedules);
  });

  app.post("/api/trainer/schedules", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    const { memberId, memberName, date, timeSlot, duration, notes, status } = req.body;
    if (!date || !timeSlot) return res.status(400).json({ message: "날짜와 시간을 입력해 주세요." });
    const schedule = await storage.createTrainerSchedule({
      trainerId, memberId, memberName, date, timeSlot,
      duration: duration || 60, notes, status: status || "scheduled",
    });
    return res.status(201).json(schedule);
  });

  app.put("/api/trainer/schedules/:id", async (req: Request, res: Response) => {
    if (!getTrainerIdFromRequest(req)) return res.status(401).json({ message: "로그인이 필요합니다." });
    const schedule = await storage.updateTrainerSchedule(req.params.id as string, req.body);
    return res.json(schedule);
  });

  app.delete("/api/trainer/schedules/:id", async (req: Request, res: Response) => {
    if (!getTrainerIdFromRequest(req)) return res.status(401).json({ message: "로그인이 필요합니다." });
    await storage.deleteTrainerSchedule(req.params.id as string);
    return res.json({ message: "삭제되었습니다." });
  });

  // ─── Routines ───
  app.get("/api/trainer/routines", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    const routines = await storage.getTrainerRoutines(trainerId);
    return res.json(routines);
  });

  app.post("/api/trainer/routines", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    const { title, description, exercises } = req.body;
    if (!title) return res.status(400).json({ message: "루틴 제목을 입력해 주세요." });
    const routine = await storage.createTrainerRoutine({
      trainerId, title, description, exercises,
    });
    return res.status(201).json(routine);
  });

  app.put("/api/trainer/routines/:id", async (req: Request, res: Response) => {
    if (!getTrainerIdFromRequest(req)) return res.status(401).json({ message: "로그인이 필요합니다." });
    const routine = await storage.updateTrainerRoutine(req.params.id as string, req.body);
    return res.json(routine);
  });

  app.delete("/api/trainer/routines/:id", async (req: Request, res: Response) => {
    if (!getTrainerIdFromRequest(req)) return res.status(401).json({ message: "로그인이 필요합니다." });
    await storage.deleteTrainerRoutine(req.params.id as string);
    return res.json({ message: "삭제되었습니다." });
  });

  app.get("/api/trainer/routine-stats", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const stats = await pool.query(
        `SELECT r.id, r.title, r.description,
                COUNT(rul.id) as total_usage,
                COUNT(DISTINCT rul.user_id) as unique_users,
                MAX(rul.completed_at) as last_used
         FROM trainer_routines r
         LEFT JOIN routine_usage_logs rul ON rul.routine_id = r.id AND rul.routine_type = 'trainer'
         WHERE r.trainer_id = $1
         GROUP BY r.id, r.title, r.description
         ORDER BY total_usage DESC`,
        [trainerId]
      );
      const totalUsage = await pool.query(
        `SELECT COUNT(*) as total FROM routine_usage_logs WHERE trainer_id = $1 AND routine_type = 'trainer'`,
        [trainerId]
      );
      return res.json({
        routines: stats.rows,
        totalUsage: parseInt(totalUsage.rows[0]?.total || "0"),
      });
    } catch (error) {
      console.error("Get trainer routine stats error:", error);
      return res.status(500).json({ message: "루틴 통계 조회 실패" });
    }
  });

  // ─── Events ───
  app.get("/api/trainer/events", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    const events = await storage.getTrainerEvents(trainerId);
    return res.json(events);
  });

  app.post("/api/trainer/events", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    const { title, description, imageUrl, eventType, location, onlineUrl, date, timeSlot, duration, maxParticipants, price, category } = req.body;
    if (!title || !date || !timeSlot) return res.status(400).json({ message: "제목, 날짜, 시간을 입력해 주세요." });
    const event = await storage.createTrainerEvent({
      trainerId, title, description,
      imageUrl: imageUrl || null,
      eventType: eventType || "offline", location, onlineUrl,
      date, timeSlot, duration: duration || 60,
      maxParticipants: maxParticipants || 10, currentParticipants: 0,
      price: price || 0, category, isActive: true,
    });
    return res.status(201).json(event);
  });

  app.put("/api/trainer/events/:id", async (req: Request, res: Response) => {
    if (!getTrainerIdFromRequest(req)) return res.status(401).json({ message: "로그인이 필요합니다." });
    const event = await storage.updateTrainerEvent(req.params.id as string, req.body);
    return res.json(event);
  });

  app.delete("/api/trainer/events/:id", async (req: Request, res: Response) => {
    if (!getTrainerIdFromRequest(req)) return res.status(401).json({ message: "로그인이 필요합니다." });
    await storage.deleteTrainerEvent(req.params.id as string);
    return res.json({ message: "삭제되었습니다." });
  });

  app.get("/api/trainer/events/:id/registrations", async (req: Request, res: Response) => {
    if (!getTrainerIdFromRequest(req)) return res.status(401).json({ message: "로그인이 필요합니다." });
    const registrations = await storage.getEventRegistrations(req.params.id as string);
    return res.json(registrations);
  });

  // ─── Revenues ───
  app.get("/api/trainer/revenues", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    const revenues = await storage.getTrainerRevenues(trainerId);
    return res.json(revenues);
  });

  app.post("/api/trainer/revenues", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    const { date, amount, category, memberName, description } = req.body;
    if (!date || !amount || !category) return res.status(400).json({ message: "날짜, 금액, 카테고리를 입력해 주세요." });
    const revenue = await storage.createTrainerRevenue({
      trainerId, date, amount, category, memberName, description,
    });
    return res.status(201).json(revenue);
  });

  app.put("/api/trainer/revenues/:id", async (req: Request, res: Response) => {
    if (!getTrainerIdFromRequest(req)) return res.status(401).json({ message: "로그인이 필요합니다." });
    const revenue = await storage.updateTrainerRevenue(req.params.id as string, req.body);
    return res.json(revenue);
  });

  app.delete("/api/trainer/revenues/:id", async (req: Request, res: Response) => {
    if (!getTrainerIdFromRequest(req)) return res.status(401).json({ message: "로그인이 필요합니다." });
    await storage.deleteTrainerRevenue(req.params.id as string);
    return res.json({ message: "삭제되었습니다." });
  });

  // ─── Member Linking (auto-link by email) ───
  app.post("/api/trainer/members/:id/link", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const member = await storage.getTrainerMember(req.params.id as string);
      if (!member || member.trainerId !== trainerId) return res.status(404).json({ message: "회원을 찾을 수 없습니다." });
      if (!member.memberEmail) return res.status(400).json({ message: "회원 이메일이 등록되어 있지 않습니다." });
      const userResult = await pool.query("SELECT id FROM users WHERE email = $1", [member.memberEmail]);
      if (userResult.rows.length === 0) return res.status(404).json({ message: "해당 이메일로 가입된 회원이 없습니다." });
      const userId = userResult.rows[0].id;
      await pool.query("UPDATE trainer_members SET user_id = $1 WHERE id = $2", [userId, member.id]);
      return res.json({ userId, message: "회원 연결이 완료되었습니다." });
    } catch (error) {
      console.error("Member link error:", error);
      return res.status(500).json({ message: "서버 오류가 발생했습니다." });
    }
  });

  // ─── Trainer PT Lessons for Members (uses trainer_pt_lessons table, no userId required) ───
  app.get("/api/trainer/members/:memberId/pt-lessons", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const member = await storage.getTrainerMember(req.params.memberId as string);
      if (!member || member.trainerId !== trainerId) return res.status(404).json({ message: "회원을 찾을 수 없습니다." });
      const result = await pool.query(
        "SELECT id, trainer_id, member_id, schedule_id, data, signature, status, created_at, updated_at FROM trainer_pt_lessons WHERE trainer_id = $1 AND member_id = $2 ORDER BY created_at DESC",
        [trainerId, req.params.memberId]
      );
      return res.json(result.rows.map((r: any) => ({
        id: r.id,
        trainerId: r.trainer_id,
        memberId: r.member_id,
        scheduleId: r.schedule_id,
        data: r.data,
        signature: r.signature,
        status: r.status,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })));
    } catch (error) {
      console.error("Get member PT lessons error:", error);
      return res.status(500).json({ message: "수업 일지 조회 실패" });
    }
  });

  app.post("/api/trainer/members/:memberId/pt-lessons", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const member = await storage.getTrainerMember(req.params.memberId as string);
      if (!member || member.trainerId !== trainerId) return res.status(404).json({ message: "회원을 찾을 수 없습니다." });
      const { data, signature, scheduleId, status } = req.body;
      if (!data) return res.status(400).json({ message: "수업 내용을 입력해 주세요." });
      const result = await pool.query(
        `INSERT INTO trainer_pt_lessons (trainer_id, member_id, schedule_id, data, signature, status)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [trainerId, req.params.memberId, scheduleId || null, JSON.stringify(data), signature || null, status || "completed"]
      );
      if (scheduleId) {
        await pool.query("UPDATE trainer_schedules SET status = 'completed' WHERE id = $1 AND trainer_id = $2", [scheduleId, trainerId]);
      }
      const row = result.rows[0];
      return res.status(201).json({
        id: row.id, trainerId: row.trainer_id, memberId: row.member_id,
        scheduleId: row.schedule_id, data: row.data, signature: row.signature,
        status: row.status, createdAt: row.created_at,
      });
    } catch (error) {
      console.error("Save trainer PT lesson error:", error);
      return res.status(500).json({ message: "수업 일지 저장 실패" });
    }
  });

  app.put("/api/trainer/members/:memberId/pt-lessons/:lessonId", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const { data, signature, status } = req.body;
      const updates: string[] = [];
      const values: any[] = [];
      let idx = 1;
      if (data !== undefined) { updates.push(`data = $${idx}`); values.push(JSON.stringify(data)); idx++; }
      if (signature !== undefined) { updates.push(`signature = $${idx}`); values.push(signature); idx++; }
      if (status !== undefined) { updates.push(`status = $${idx}`); values.push(status); idx++; }
      updates.push(`updated_at = NOW()`);
      if (updates.length <= 1) return res.status(400).json({ message: "수정할 내용이 없습니다." });
      values.push(req.params.lessonId, trainerId);
      const result = await pool.query(
        `UPDATE trainer_pt_lessons SET ${updates.join(", ")} WHERE id = $${idx} AND trainer_id = $${idx + 1} RETURNING *`,
        values
      );
      if (result.rows.length === 0) return res.status(404).json({ message: "수업 일지를 찾을 수 없습니다." });
      const row = result.rows[0];
      return res.json({
        id: row.id, trainerId: row.trainer_id, memberId: row.member_id,
        data: row.data, signature: row.signature, status: row.status,
      });
    } catch (error) {
      console.error("Update trainer PT lesson error:", error);
      return res.status(500).json({ message: "수업 일지 수정 실패" });
    }
  });

  app.delete("/api/trainer/members/:memberId/pt-lessons/:lessonId", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      await pool.query(
        "DELETE FROM trainer_pt_lessons WHERE id = $1 AND trainer_id = $2",
        [req.params.lessonId, trainerId]
      );
      return res.json({ success: true });
    } catch (error) {
      console.error("Delete trainer PT lesson error:", error);
      return res.status(500).json({ message: "수업 일지 삭제 실패" });
    }
  });

  // ─── Connect Requests (Trainer Side) ───
  app.get("/api/trainer/connect-requests", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const result = await pool.query(
        `SELECT cr.id, cr.user_id, cr.status, cr.message, cr.created_at, cr.updated_at,
                u.name as user_name, u.email as user_email, u.profile_image
         FROM trainer_connect_requests cr
         JOIN users u ON u.id = cr.user_id
         WHERE cr.trainer_id = $1
         ORDER BY CASE WHEN cr.status = 'pending' THEN 0 ELSE 1 END, cr.created_at DESC`,
        [trainerId]
      );
      return res.json(result.rows);
    } catch (error) {
      console.error("Get connect requests error:", error);
      return res.status(500).json({ message: "연결 요청 조회 실패" });
    }
  });

  app.put("/api/trainer/connect-requests/:id", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const { status } = req.body;
      if (!status || !["accepted", "rejected"].includes(status)) {
        return res.status(400).json({ message: "유효한 상태값이 필요합니다 (accepted/rejected)." });
      }
      const requestResult = await pool.query(
        "SELECT * FROM trainer_connect_requests WHERE id = $1 AND trainer_id = $2",
        [req.params.id, trainerId]
      );
      if (requestResult.rows.length === 0) {
        return res.status(404).json({ message: "연결 요청을 찾을 수 없습니다." });
      }
      const connectRequest = requestResult.rows[0];
      if (connectRequest.status !== "pending") {
        return res.status(400).json({ message: "이미 처리된 요청입니다." });
      }
      await pool.query(
        "UPDATE trainer_connect_requests SET status = $1, updated_at = NOW() WHERE id = $2",
        [status, req.params.id]
      );
      if (status === "accepted") {
        const user = await storage.getUser(connectRequest.user_id);
        if (user) {
          const existingMember = await pool.query(
            "SELECT id FROM trainer_members WHERE trainer_id = $1 AND user_id = $2",
            [trainerId, connectRequest.user_id]
          );
          if (existingMember.rows.length === 0) {
            await storage.createTrainerMember({
              trainerId,
              memberName: user.name,
              memberEmail: user.email,
              memberPhone: null,
              notes: connectRequest.message || null,
              userId: user.id,
            });
          }
        }
      }
      return res.json({ success: true, status });
    } catch (error) {
      console.error("Update connect request error:", error);
      return res.status(500).json({ message: "연결 요청 처리 실패" });
    }
  });

  // ─── Trainer View Member Condition Checks ───
  app.get("/api/trainer/members/:memberId/condition-checks", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const member = await storage.getTrainerMember(req.params.memberId as string);
      if (!member || member.trainerId !== trainerId) return res.status(404).json({ message: "회원을 찾을 수 없습니다." });
      const userId = member.userId;
      if (!userId) return res.json([]);
      const result = await pool.query(
        "SELECT id, record_type, data, created_at FROM workout_records WHERE user_id = $1 AND record_type = 'condition_check' ORDER BY created_at DESC",
        [userId]
      );
      return res.json(result.rows);
    } catch (error) {
      console.error("Get member condition checks error:", error);
      return res.status(500).json({ message: "컨디션 조회 실패" });
    }
  });

  // ─── Exercise Guides ───
  app.get("/api/trainer/exercise-guides", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    const guides = await storage.getExerciseGuides(trainerId);
    return res.json(guides);
  });

  app.get("/api/exercise-guides", async (_req: Request, res: Response) => {
    const guides = await storage.getAllExerciseGuides();
    return res.json(guides);
  });

  app.post("/api/trainer/exercise-guides", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    const { exerciseName, equipmentType, videoUrl, description, targetMuscles } = req.body;
    if (!exerciseName || !equipmentType || !videoUrl) {
      return res.status(400).json({ message: "운동 이름, 기구 유형, 영상 URL을 입력해 주세요." });
    }
    const guide = await storage.createExerciseGuide({
      trainerId,
      exerciseName, equipmentType, videoUrl,
      description: description || null,
      targetMuscles: targetMuscles || null,
    });
    return res.status(201).json(guide);
  });

  app.put("/api/trainer/exercise-guides/:id", async (req: Request, res: Response) => {
    if (!getTrainerIdFromRequest(req)) return res.status(401).json({ message: "로그인이 필요합니다." });
    const guide = await storage.updateExerciseGuide(req.params.id as string, req.body);
    return res.json(guide);
  });

  app.delete("/api/trainer/exercise-guides/:id", async (req: Request, res: Response) => {
    if (!getTrainerIdFromRequest(req)) return res.status(401).json({ message: "로그인이 필요합니다." });
    await storage.deleteExerciseGuide(req.params.id as string);
    return res.json({ message: "삭제되었습니다." });
  });

  app.get("/api/trainer/video-feedback", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const result = await pool.query(
        `SELECT vfr.id, vfr.exercise_name, vfr.member_message, vfr.status,
                vfr.trainer_feedback, vfr.created_at, vfr.reviewed_at,
                u.name as member_name
         FROM video_feedback_requests vfr
         JOIN users u ON u.id = vfr.user_id
         WHERE vfr.trainer_id = $1 AND vfr.feedback_type = 'trainer'
         ORDER BY CASE WHEN vfr.status = 'pending' THEN 0 ELSE 1 END, vfr.created_at DESC
         LIMIT 50`,
        [trainerId]
      );
      return res.json(result.rows);
    } catch (error) {
      console.error("Get trainer video feedback error:", error);
      return res.status(500).json({ message: "피드백 요청 조회 실패" });
    }
  });

  app.get("/api/trainer/video-feedback/:id", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const result = await pool.query(
        `SELECT vfr.*, u.name as member_name
         FROM video_feedback_requests vfr
         JOIN users u ON u.id = vfr.user_id
         WHERE vfr.id = $1 AND vfr.trainer_id = $2`,
        [req.params.id, trainerId]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ message: "피드백 요청을 찾을 수 없습니다." });
      }
      return res.json(result.rows[0]);
    } catch (error) {
      console.error("Get video feedback detail error:", error);
      return res.status(500).json({ message: "피드백 상세 조회 실패" });
    }
  });

  app.put("/api/trainer/video-feedback/:id", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const { trainerFeedback, postureScore } = req.body;
      if (!trainerFeedback || trainerFeedback.trim().length === 0) {
        return res.status(400).json({ message: "피드백 내용을 입력해 주세요." });
      }
      const scoreVal = postureScore ? parseInt(postureScore) : null;
      const result = await pool.query(
        `UPDATE video_feedback_requests
         SET trainer_feedback = $1, status = 'reviewed', reviewed_at = NOW(), posture_score = $4
         WHERE id = $2 AND trainer_id = $3
         RETURNING *`,
        [trainerFeedback, req.params.id, trainerId, scoreVal]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ message: "피드백 요청을 찾을 수 없습니다." });
      }
      const row = result.rows[0];
      if (scoreVal && scoreVal >= 1 && scoreVal <= 100) {
        await pool.query(
          `INSERT INTO posture_tracking (user_id, trainer_id, exercise_name, feedback_id, posture_score, notes, recorded_at)
           VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
          [row.user_id, trainerId, row.exercise_name, row.id, scoreVal, trainerFeedback]
        );
      }
      return res.json({ success: true });
    } catch (error) {
      console.error("Update video feedback error:", error);
      return res.status(500).json({ message: "피드백 제출 실패" });
    }
  });

  app.post("/api/trainer/posture-capture", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const { memberId, exerciseName, frameBase64, trainerFeedback, postureScore } = req.body;
      if (!memberId || !exerciseName || !frameBase64) {
        return res.status(400).json({ message: "회원, 운동명, 자세 사진을 모두 입력해 주세요." });
      }
      const memberCheck = await pool.query(
        `SELECT id FROM trainer_members WHERE trainer_id = $1 AND member_id = $2 AND status = 'approved'`,
        [trainerId, memberId]
      );
      if (memberCheck.rows.length === 0) {
        return res.status(403).json({ message: "담당 회원이 아닙니다." });
      }
      const scoreVal = postureScore ? parseInt(postureScore) : null;
      const feedbackResult = await pool.query(
        `INSERT INTO video_feedback_requests (user_id, trainer_id, exercise_name, frame_base64, feedback_type, status, trainer_feedback, initiated_by, posture_score, reviewed_at)
         VALUES ($1, $2, $3, $4, 'trainer', $5, $6, 'trainer', $7, $8)
         RETURNING id`,
        [
          memberId, trainerId, exerciseName, frameBase64,
          trainerFeedback ? 'reviewed' : 'pending',
          trainerFeedback || null,
          scoreVal,
          trainerFeedback ? new Date() : null
        ]
      );
      const feedbackId = feedbackResult.rows[0].id;
      if (scoreVal && scoreVal >= 1 && scoreVal <= 100) {
        await pool.query(
          `INSERT INTO posture_tracking (user_id, trainer_id, exercise_name, feedback_id, posture_score, notes, recorded_at)
           VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
          [memberId, trainerId, exerciseName, feedbackId, scoreVal, trainerFeedback || null]
        );
      }
      return res.json({ success: true, feedbackId });
    } catch (error) {
      console.error("Posture capture error:", error);
      return res.status(500).json({ message: "자세 촬영 저장 실패" });
    }
  });

  app.get("/api/trainer/posture-history/:memberId", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const { memberId } = req.params;
      const { exerciseName } = req.query;
      let query = `SELECT pt.*, vfr.frame_base64, vfr.trainer_feedback, vfr.ai_analysis, vfr.status as feedback_status
                    FROM posture_tracking pt
                    LEFT JOIN video_feedback_requests vfr ON vfr.id = pt.feedback_id
                    WHERE pt.user_id = $1 AND pt.trainer_id = $2`;
      const params: any[] = [memberId, trainerId];
      if (exerciseName) {
        query += ` AND pt.exercise_name = $3`;
        params.push(exerciseName);
      }
      query += ` ORDER BY pt.recorded_at DESC`;
      const result = await pool.query(query, params);
      const exercises = await pool.query(
        `SELECT DISTINCT exercise_name, COUNT(*)::int as count, AVG(posture_score)::int as avg_score
         FROM posture_tracking WHERE user_id = $1 AND trainer_id = $2
         GROUP BY exercise_name ORDER BY count DESC`,
        [memberId, trainerId]
      );
      return res.json({ records: result.rows, exercises: exercises.rows });
    } catch (error) {
      console.error("Posture history error:", error);
      return res.status(500).json({ message: "자세 기록 조회 실패" });
    }
  });

  // ─── Member Meal Records (Trainer view) ───
  app.get("/api/trainer/members/:memberId/meal-records", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const { memberId } = req.params;
      const member = await pool.query(
        "SELECT user_id FROM trainer_members WHERE id = $1 AND trainer_id = $2",
        [memberId, trainerId]
      );
      if (member.rows.length === 0) return res.status(404).json({ message: "회원을 찾을 수 없습니다." });

      const userId = member.rows[0].user_id;
      if (!userId) return res.json({ records: [], summary: null });

      const records = await pool.query(
        `SELECT id, meal_type, total_calories, protein, carbs, fat, fiber, sodium, meal_date, created_at
         FROM meal_records WHERE user_id = $1 ORDER BY meal_date DESC, created_at DESC LIMIT 30`,
        [userId]
      );

      const summaryResult = await pool.query(
        `SELECT AVG(total_calories) as avg_calories, AVG(protein) as avg_protein,
                AVG(carbs) as avg_carbs, AVG(fat) as avg_fat, COUNT(*) as record_count
         FROM meal_records WHERE user_id = $1
         AND meal_date >= (CURRENT_DATE - INTERVAL '7 days')::text`,
        [userId]
      );
      const s = summaryResult.rows[0];
      const summary = s.record_count > 0 ? {
        avgCalories: parseFloat(s.avg_calories) || 0,
        avgProtein: parseFloat(s.avg_protein) || 0,
        avgCarbs: parseFloat(s.avg_carbs) || 0,
        avgFat: parseFloat(s.avg_fat) || 0,
        recordCount: parseInt(s.record_count) || 0,
      } : null;

      return res.json({ records: records.rows, summary });
    } catch (err) {
      console.error("Trainer meal records error:", err);
      return res.status(500).json({ message: "식단 기록 조회 실패" });
    }
  });

  // ─── Diet Note (Goal) ───
  app.get("/api/trainer/members/:memberId/diet-note", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const result = await pool.query(
        "SELECT * FROM trainer_diet_notes WHERE trainer_id = $1 AND member_id = $2",
        [trainerId, req.params.memberId]
      );
      if (result.rows.length === 0) return res.json(null);
      return res.json(result.rows[0]);
    } catch (err) {
      console.error("Get diet note error:", err);
      return res.status(500).json({ message: "식단 목표 조회 실패" });
    }
  });

  app.post("/api/trainer/members/:memberId/diet-note", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const { dailyCalories, proteinTarget, carbTarget, fatTarget, dietNotes } = req.body;
      const result = await pool.query(
        `INSERT INTO trainer_diet_notes (trainer_id, member_id, daily_calories, protein_target, carb_target, fat_target, diet_notes, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
         ON CONFLICT (trainer_id, member_id)
         DO UPDATE SET daily_calories = $3, protein_target = $4, carb_target = $5,
           fat_target = $6, diet_notes = $7, updated_at = NOW()
         RETURNING *`,
        [trainerId, req.params.memberId, dailyCalories || 2000, proteinTarget || 120, carbTarget || 200, fatTarget || 60, dietNotes || null]
      );
      return res.json(result.rows[0]);
    } catch (err) {
      console.error("Save diet note error:", err);
      return res.status(500).json({ message: "식단 목표 저장 실패" });
    }
  });
}

declare module "express-session" {
  interface SessionData {
    trainerId?: string;
  }
}
