import type { Express, Request, Response } from "express";
import OpenAI from "openai";
import { pool } from "./db";
import { getTrainerIdFromRequest, getUserIdFromRequest } from "./jwt";
import {
  createTrainerRecoveryStateHandlers,
} from "../lib/recovery-state";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const MODEL_COSTS: Record<string, { input: number; output: number }> = {
  "gpt-4o": { input: 0.0025, output: 0.01 },
  "gpt-5-mini": { input: 0.00015, output: 0.0006 },
  "gpt-5.2": { input: 0.003, output: 0.012 },
  "gpt-4.1": { input: 0.002, output: 0.008 },
};

async function logAiUsage(endpoint: string, model: string, response: any, userId?: string | null) {
  try {
    const usage = response?.usage;
    const promptTokens = usage?.prompt_tokens || 0;
    const completionTokens = usage?.completion_tokens || 0;
    const totalTokens = promptTokens + completionTokens;
    const costs = MODEL_COSTS[model] || MODEL_COSTS["gpt-4o"];
    const estimatedCost = (promptTokens / 1000) * costs.input + (completionTokens / 1000) * costs.output;
    await pool.query(
      `INSERT INTO ai_usage_logs (endpoint, model, prompt_tokens, completion_tokens, total_tokens, estimated_cost, user_id) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [endpoint, model, promptTokens, completionTokens, totalTokens, estimatedCost, userId || null]
    );
  } catch (e) {
    console.error("AI usage log error:", e);
  }
}

function normalizeItems(items: any): any[] {
  if (!Array.isArray(items)) return [];
  return items.map((it: any) => ({
    name: typeof it?.name === "string" ? it.name : "",
    detail: typeof it?.detail === "string" ? it.detail : "",
    done: typeof it?.done === "boolean" ? it.done : false,
    completedAt: it?.completedAt || null,
  }));
}

function mapSchedule(row: any): any {
  return {
    id: row.id,
    trainerId: row.trainer_id,
    memberId: row.member_id,
    ptLessonId: row.pt_lesson_id,
    title: row.title,
    scheduledDate: row.scheduled_date,
    items: Array.isArray(row.items) ? row.items : [],
    status: row.status,
    aiGenerated: row.ai_generated,
    trainerNote: row.trainer_note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    memberName: row.member_name !== undefined ? row.member_name : undefined,
    trainerName: row.trainer_name !== undefined ? row.trainer_name : undefined,
  };
}

// Recovery workout schedule routes (trainer + member + AI draft)
export function registerRecoveryRoutes(app: Express) {
  const trainerStateHandlers = createTrainerRecoveryStateHandlers({
    query: (sql, values) => pool.query(sql, values),
    getTrainerId: getTrainerIdFromRequest,
    normalizeItems,
    mapSchedule,
  });
  // ─── Trainer: list recovery schedules ───
  app.get("/api/trainer/recovery-schedules", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const memberId = req.query.memberId as string | undefined;
      let result;
      if (memberId) {
        const member = await pool.query(
          "SELECT id FROM trainer_members WHERE id = $1 AND trainer_id = $2",
          [memberId, trainerId]
        );
        if (member.rows.length === 0) return res.status(404).json({ message: "회원을 찾을 수 없습니다." });
        result = await pool.query(
          `SELECT rs.*, tm.member_name
           FROM recovery_schedules rs
           LEFT JOIN trainer_members tm ON tm.id = rs.member_id
           WHERE rs.trainer_id = $1 AND rs.member_id = $2
           ORDER BY rs.created_at DESC`,
          [trainerId, memberId]
        );
      } else {
        result = await pool.query(
          `SELECT rs.*, tm.member_name
           FROM recovery_schedules rs
           LEFT JOIN trainer_members tm ON tm.id = rs.member_id
           WHERE rs.trainer_id = $1
           ORDER BY rs.created_at DESC`,
          [trainerId]
        );
      }
      return res.json({ schedules: result.rows.map(mapSchedule) });
    } catch (error) {
      console.error("Get recovery schedules error:", error);
      return res.status(500).json({ message: "회복 스케줄 조회 실패" });
    }
  });

  // ─── Trainer: AI draft ───
  app.post("/api/trainer/recovery-schedules/ai-draft", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const { memberId } = req.body;
      if (!memberId) return res.status(400).json({ message: "회원 ID를 입력해 주세요." });
      const member = await pool.query(
        "SELECT id, user_id FROM trainer_members WHERE id = $1 AND trainer_id = $2",
        [memberId, trainerId]
      );
      if (member.rows.length === 0) return res.status(404).json({ message: "회원을 찾을 수 없습니다." });
      const userId = member.rows[0].user_id;

      const ptLessonsResult = await pool.query(
        "SELECT id, data, created_at FROM trainer_pt_lessons WHERE trainer_id = $1 AND member_id = $2 ORDER BY created_at DESC LIMIT 3",
        [trainerId, memberId]
      );
      const ptLessons = ptLessonsResult.rows;

      let workoutRecords: any[] = [];
      if (userId) {
        const workoutResult = await pool.query(
          "SELECT record_type, data, created_at FROM workout_records WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10",
          [userId]
        );
        workoutRecords = workoutResult.rows;
      }

      const latestPtLessonId = ptLessons.length > 0 ? ptLessons[0].id : null;

      const prompt = `당신은 전문 피트니스 트레이너입니다. 아래 회원의 최근 PT 수업 일지와 운동 기록을 분석하여, 회원이 내일 수행할 회복(리커버리) 운동 스케줄을 작성해 주세요.

최근 PT 수업 일지 (최대 3회, 최신순):
${JSON.stringify(ptLessons.map((l: any) => ({ date: l.created_at, data: l.data })), null, 2)}

최근 운동 기록 (최대 10회, 최신순):
${JSON.stringify(workoutRecords.map((w: any) => ({ type: w.record_type, date: w.created_at, data: w.data })), null, 2)}

반드시 아래 JSON 형식으로만 응답하세요 (다른 텍스트 없이). 모든 텍스트는 한국어로 작성하세요:

{
  "title": "회복 스케줄 제목 (예: '하체 집중 후 회복 루틴')",
  "scheduledDate": "YYYY-MM-DD (반드시 내일 날짜)",
  "items": [
    { "name": "운동/스트레칭 이름", "detail": "세트/반복/시간 등 구체적 방법 (예: '3세트 x 15회', '30초 유지 x 3회')" }
  ],
  "trainerNote": "이 회복 스케줄을 추천하는 근거와 주의사항 (한국어, 2-3문장)"
}

작성 기준:
- items는 4-6개 작성하세요 (스트레칭, 폼롤러, 가벼운 유산소, 모빌리티 운동 등 회복에 적합한 항목)
- 각 item의 detail에는 세트/반복/시간(duration)을 구체적으로 명시하세요
- 최근 수업/운동에서 사용한 근육 부위를 고려하여 회복이 필요한 부위 위주로 구성하세요
- scheduledDate는 반드시 내일 날짜로 설정하세요`;

      const response = await openai.chat.completions.create({
        model: "gpt-5-mini",
        messages: [
          { role: "system", content: "당신은 전문 피트니스 회복 코치입니다. JSON 형식으로만 응답하세요. 모든 텍스트는 한국어로 작성하세요." },
          { role: "user", content: prompt },
        ],
        max_completion_tokens: 2000,
        response_format: { type: "json_object" },
      });

      const content = response.choices[0]?.message?.content || "{}";
      logAiUsage("recovery-schedule-draft", "gpt-5-mini", response, userId);

      let draft: any;
      try {
        draft = JSON.parse(content);
      } catch {
        draft = null;
      }

      if (!draft || !draft.title || !Array.isArray(draft.items) || draft.items.length === 0) {
        console.error("Recovery draft rejected: invalid AI response");
        return res.status(500).json({ message: "회복 스케줄 생성에 실패했습니다. 다시 시도해 주세요." });
      }

      const items = draft.items.map((it: any) => ({
        name: typeof it?.name === "string" ? it.name : "",
        detail: typeof it?.detail === "string" ? it.detail : "",
        done: false,
        completedAt: null,
      }));

      const insertResult = await pool.query(
        `INSERT INTO recovery_schedules (trainer_id, member_id, pt_lesson_id, title, scheduled_date, items, status, ai_generated, trainer_note)
         VALUES ($1, $2, $3, $4, $5, $6, 'draft', true, $7) RETURNING *`,
        [
          trainerId,
          memberId,
          latestPtLessonId,
          draft.title,
          draft.scheduledDate || "",
          JSON.stringify(items),
          draft.trainerNote || null,
        ]
      );

      return res.status(201).json({ schedule: mapSchedule(insertResult.rows[0]) });
    } catch (error) {
      console.error("Recovery AI draft error:", error);
      return res.status(500).json({ message: "회복 스케줄 생성 중 오류가 발생했습니다." });
    }
  });

  // ─── Trainer: create draft ───
  app.post("/api/trainer/recovery-schedules", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const { memberId, title, scheduledDate, items, trainerNote, ptLessonId } = req.body;
      if (!memberId || !title || !scheduledDate) {
        return res.status(400).json({ message: "회원, 제목, 날짜를 입력해 주세요." });
      }
      const member = await pool.query(
        "SELECT id FROM trainer_members WHERE id = $1 AND trainer_id = $2",
        [memberId, trainerId]
      );
      if (member.rows.length === 0) return res.status(404).json({ message: "회원을 찾을 수 없습니다." });

      const normalizedItems = normalizeItems(items);
      const result = await pool.query(
        `INSERT INTO recovery_schedules (trainer_id, member_id, pt_lesson_id, title, scheduled_date, items, status, ai_generated, trainer_note)
         VALUES ($1, $2, $3, $4, $5, $6, 'draft', false, $7) RETURNING *`,
        [trainerId, memberId, ptLessonId || null, title, scheduledDate, JSON.stringify(normalizedItems), trainerNote || null]
      );
      return res.status(201).json({ schedule: mapSchedule(result.rows[0]) });
    } catch (error) {
      console.error("Create recovery schedule error:", error);
      return res.status(500).json({ message: "회복 스케줄 생성 실패" });
    }
  });

  // ─── Trainer: update ───
  app.put("/api/trainer/recovery-schedules/:id", trainerStateHandlers.update);

  // ─── Trainer: assign ───
  app.post("/api/trainer/recovery-schedules/:id/assign", trainerStateHandlers.assign);

  // ─── Trainer: delete ───
  app.delete("/api/trainer/recovery-schedules/:id", async (req: Request, res: Response) => {
    const trainerId = getTrainerIdFromRequest(req);
    if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const result = await pool.query(
        "DELETE FROM recovery_schedules WHERE id = $1 AND trainer_id = $2 RETURNING id",
        [req.params.id, trainerId]
      );
      if (result.rows.length === 0) return res.status(404).json({ message: "회복 스케줄을 찾을 수 없습니다." });
      return res.json({ message: "삭제되었습니다." });
    } catch (error) {
      console.error("Delete recovery schedule error:", error);
      return res.status(500).json({ message: "회복 스케줄 삭제 실패" });
    }
  });

  // ─── Member: list own assigned/completed schedules ───
  app.get("/api/recovery-schedules", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const result = await pool.query(
        `SELECT rs.*, t.name as trainer_name
         FROM recovery_schedules rs
         JOIN trainer_members tm ON tm.id = rs.member_id
         LEFT JOIN trainers t ON t.id = rs.trainer_id
         WHERE tm.user_id = $1 AND rs.status IN ('assigned', 'completed')
         ORDER BY rs.created_at DESC`,
        [userId]
      );
      return res.json({ schedules: result.rows.map(mapSchedule) });
    } catch (error) {
      console.error("Get member recovery schedules error:", error);
      return res.status(500).json({ message: "회복 스케줄 조회 실패" });
    }
  });

  // ─── Member: toggle item done ───
  app.put("/api/recovery-schedules/:id/items/:index", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const { done } = req.body;
      if (typeof done !== "boolean") {
        return res.status(400).json({ message: "done 값(boolean)이 필요합니다." });
      }
      const result = await pool.query(
        `SELECT rs.*, t.name as trainer_name
         FROM recovery_schedules rs
         JOIN trainer_members tm ON tm.id = rs.member_id
         LEFT JOIN trainers t ON t.id = rs.trainer_id
         WHERE rs.id = $1 AND tm.user_id = $2`,
        [req.params.id, userId]
      );
      if (result.rows.length === 0) return res.status(404).json({ message: "회복 스케줄을 찾을 수 없습니다." });
      const row = result.rows[0];
      if (!["assigned", "completed"].includes(row.status)) {
        return res.status(400).json({ message: "배정된 회복 스케줄만 수정할 수 있습니다." });
      }
      const items = Array.isArray(row.items) ? row.items : [];
      const index = parseInt(req.params.index as string, 10);
      if (isNaN(index) || index < 0 || index >= items.length) {
        return res.status(400).json({ message: "유효하지 않은 항목입니다." });
      }
      items[index] = {
        ...items[index],
        done,
        completedAt: done ? new Date().toISOString() : null,
      };
      const allDone = items.length > 0 && items.every((it: any) => it.done);
      const newStatus = allDone ? "completed" : "assigned";
      const updateResult = await pool.query(
        `UPDATE recovery_schedules SET items = $1, status = $2, updated_at = NOW()
         WHERE id = $3 RETURNING *`,
        [JSON.stringify(items), newStatus, req.params.id]
      );
      const updated = mapSchedule(updateResult.rows[0]);
      updated.trainerName = row.trainer_name;
      return res.json({ schedule: updated });
    } catch (error) {
      console.error("Toggle recovery item error:", error);
      return res.status(500).json({ message: "회복 항목 수정 실패" });
    }
  });
}
