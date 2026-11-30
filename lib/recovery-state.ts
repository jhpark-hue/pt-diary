export type RecoveryScheduleStatus = "draft" | "assigned" | "completed";
export type TrainerEditableRecoveryField = "title" | "scheduledDate" | "items" | "trainerNote";

const TRAINER_EDITABLE_FIELDS_BY_STATUS: Record<
  RecoveryScheduleStatus,
  ReadonlySet<TrainerEditableRecoveryField>
> = {
  draft: new Set(["title", "scheduledDate", "items", "trainerNote"]),
  assigned: new Set(["trainerNote"]),
  completed: new Set(),
};

export function canAssignRecoverySchedule(status: string): boolean {
  return status === "draft";
}

export function getDisallowedTrainerFields(
  status: string,
  requestedFields: TrainerEditableRecoveryField[],
): TrainerEditableRecoveryField[] | null {
  const editableFields = TRAINER_EDITABLE_FIELDS_BY_STATUS[status as RecoveryScheduleStatus];
  if (!editableFields) return null;
  return requestedFields.filter((field) => !editableFields.has(field));
}

type QueryResult = { rows: any[] };
type RecoveryStateRouteDependencies = {
  query: (sql: string, values: any[]) => Promise<QueryResult>;
  getTrainerId: (req: any) => string | null;
  normalizeItems: (items: any) => any[];
  mapSchedule: (row: any) => any;
};

export function createTrainerRecoveryStateHandlers(deps: RecoveryStateRouteDependencies) {
  return {
    update: async (req: any, res: any) => {
      const trainerId = deps.getTrainerId(req);
      if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
      try {
        const existing = await deps.query(
          "SELECT id, status FROM recovery_schedules WHERE id = $1 AND trainer_id = $2",
          [req.params.id, trainerId],
        );
        if (existing.rows.length === 0) {
          return res.status(404).json({ message: "회복 스케줄을 찾을 수 없습니다." });
        }

        const { title, scheduledDate, items, trainerNote } = req.body;
        const requestedFields = (["title", "scheduledDate", "items", "trainerNote"] as TrainerEditableRecoveryField[])
          .filter((field) => req.body[field] !== undefined);
        const status = existing.rows[0].status;
        const disallowedFields = getDisallowedTrainerFields(status, requestedFields);
        if (disallowedFields === null) {
          return res.status(409).json({ message: "알 수 없는 상태의 회복 스케줄은 수정할 수 없습니다." });
        }
        if (disallowedFields.length > 0) {
          const message = status === "assigned"
            ? "배정된 회복 스케줄은 트레이너 메모만 수정할 수 있습니다."
            : "완료된 회복 스케줄은 수정할 수 없습니다.";
          return res.status(409).json({ message, disallowedFields });
        }

        const updates: string[] = [];
        const values: any[] = [];
        let idx = 1;
        if (title !== undefined) { updates.push(`title = $${idx}`); values.push(title); idx++; }
        if (scheduledDate !== undefined) { updates.push(`scheduled_date = $${idx}`); values.push(scheduledDate); idx++; }
        if (items !== undefined) { updates.push(`items = $${idx}`); values.push(JSON.stringify(deps.normalizeItems(items))); idx++; }
        if (trainerNote !== undefined) { updates.push(`trainer_note = $${idx}`); values.push(trainerNote); idx++; }
        updates.push("updated_at = NOW()");
        if (updates.length <= 1) return res.status(400).json({ message: "수정할 내용이 없습니다." });

        values.push(req.params.id, trainerId, status);
        const result = await deps.query(
          `UPDATE recovery_schedules SET ${updates.join(", ")}
           WHERE id = $${idx} AND trainer_id = $${idx + 1} AND status = $${idx + 2} RETURNING *`,
          values,
        );
        if (result.rows.length === 0) {
          return res.status(409).json({ message: "회복 스케줄 상태가 변경되었습니다. 다시 시도해 주세요." });
        }
        return res.json({ schedule: deps.mapSchedule(result.rows[0]) });
      } catch (error) {
        console.error("Update recovery schedule error:", error);
        return res.status(500).json({ message: "회복 스케줄 수정 실패" });
      }
    },

    assign: async (req: any, res: any) => {
      const trainerId = deps.getTrainerId(req);
      if (!trainerId) return res.status(401).json({ message: "로그인이 필요합니다." });
      try {
        const result = await deps.query(
          `UPDATE recovery_schedules SET status = 'assigned', updated_at = NOW()
           WHERE id = $1 AND trainer_id = $2 AND status = 'draft' RETURNING *`,
          [req.params.id, trainerId],
        );
        if (result.rows.length === 0) {
          const existing = await deps.query(
            "SELECT status FROM recovery_schedules WHERE id = $1 AND trainer_id = $2",
            [req.params.id, trainerId],
          );
          if (existing.rows.length === 0) {
            return res.status(404).json({ message: "회복 스케줄을 찾을 수 없습니다." });
          }
          if (canAssignRecoverySchedule(existing.rows[0].status)) {
            return res.status(409).json({ message: "회복 스케줄 상태가 변경되었습니다. 다시 시도해 주세요." });
          }
          return res.status(409).json({
            message: "초안 상태의 회복 스케줄만 배정할 수 있습니다.",
            currentStatus: existing.rows[0].status,
          });
        }
        return res.json({ schedule: deps.mapSchedule(result.rows[0]) });
      } catch (error) {
        console.error("Assign recovery schedule error:", error);
        return res.status(500).json({ message: "회복 스케줄 배정 실패" });
      }
    },
  };
}