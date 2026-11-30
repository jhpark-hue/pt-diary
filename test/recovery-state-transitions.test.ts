import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  canAssignRecoverySchedule,
  createTrainerRecoveryStateHandlers,
  getDisallowedTrainerFields,
  type TrainerEditableRecoveryField,
} from "../lib/recovery-state.ts";

type Handler = (req: any, res: any) => Promise<unknown>;

function handlers(query: (sql: string, values: any[]) => Promise<{ rows: any[] }>) {
  return createTrainerRecoveryStateHandlers({
    query,
    getTrainerId: (req) => req.trainerId || null,
    normalizeItems: (items) => Array.isArray(items) ? items : [],
    mapSchedule: (row) => ({
      id: row.id,
      status: row.status,
      title: row.title,
      trainerNote: row.trainer_note,
    }),
  });
}

async function invoke(handler: Handler, body: any = {}) {
  const result = { status: 200, body: undefined as any };
  const res = {
    status(code: number) { result.status = code; return res; },
    json(responseBody: any) { result.body = responseBody; return res; },
  };
  await handler({
    trainerId: "trainer-1",
    params: { id: "schedule-1" },
    body,
  }, res);
  return result;
}

const ALL_FIELDS: TrainerEditableRecoveryField[] = [
  "title",
  "scheduledDate",
  "items",
  "trainerNote",
];

describe("recovery schedule state transitions", () => {
  it("allows assignment only from draft", () => {
    assert.equal(canAssignRecoverySchedule("draft"), true);
    assert.equal(canAssignRecoverySchedule("assigned"), false);
    assert.equal(canAssignRecoverySchedule("completed"), false);
    assert.equal(canAssignRecoverySchedule("unknown"), false);
  });

  it("allows every trainer-editable plan field while draft", () => {
    assert.deepEqual(getDisallowedTrainerFields("draft", ALL_FIELDS), []);
  });

  it("allows only trainerNote after assignment", () => {
    assert.deepEqual(
      getDisallowedTrainerFields("assigned", ALL_FIELDS),
      ["title", "scheduledDate", "items"],
    );
    assert.deepEqual(getDisallowedTrainerFields("assigned", ["trainerNote"]), []);
  });

  it("rejects every trainer edit after completion", () => {
    assert.deepEqual(getDisallowedTrainerFields("completed", ALL_FIELDS), ALL_FIELDS);
  });

  it("rejects edits for an unknown persisted status", () => {
    assert.equal(getDisallowedTrainerFields("unknown", ["trainerNote"]), null);
  });
});

describe("recovery schedule route enforcement", () => {
  it("uses the read status as an atomic update predicate", async () => {
    const queries: Array<{ sql: string; values: any[] }> = [];
    const stateHandlers = handlers(async (sql: string, values: any[]) => {
      queries.push({ sql, values });
      return queries.length === 1
        ? { rows: [{ id: "schedule-1", status: "draft" }] }
        : { rows: [{ id: "schedule-1", status: "draft", title: "수정" }] };
    });

    const result = await invoke(stateHandlers.update, { title: "수정" });

    assert.equal(result.status, 200);
    assert.match(queries[1].sql, /AND status = \$4/);
    assert.equal(queries[1].values.at(-1), "draft");
  });

  it("returns 409 when status changes before the update", async () => {
    let queryCount = 0;
    const stateHandlers = handlers(async () => {
      queryCount++;
      return queryCount === 1
        ? { rows: [{ id: "schedule-1", status: "draft" }] }
        : { rows: [] };
    });

    const result = await invoke(stateHandlers.update, { title: "늦은 수정" });

    assert.equal(result.status, 409);
  });

  it("accepts the assigned-screen note-only payload", async () => {
    let queryCount = 0;
    const stateHandlers = handlers(async () => {
      queryCount++;
      return queryCount === 1
        ? { rows: [{ id: "schedule-1", status: "assigned" }] }
        : { rows: [{ id: "schedule-1", status: "assigned", trainer_note: "주의" }] };
    });

    const result = await invoke(stateHandlers.update, { trainerNote: "주의" });

    assert.equal(result.status, 200);
    assert.equal(result.body.schedule.status, "assigned");
  });

  it("rejects a full plan payload after assignment", async () => {
    const stateHandlers = handlers(async () => ({ rows: [{ id: "schedule-1", status: "assigned" }] }));

    const result = await invoke(
      stateHandlers.update,
      { title: "수정", scheduledDate: "2026-09-17", items: [], trainerNote: "주의" },
    );

    assert.equal(result.status, 409);
  });

  it("assigns only through a draft-scoped update and rejects re-assignment", async () => {
    let queryCount = 0;
    const queries: string[] = [];
    const stateHandlers = handlers(async (sql: string) => {
      queries.push(sql);
      queryCount++;
      return queryCount === 1
        ? { rows: [] }
        : { rows: [{ status: "completed" }] };
    });

    const result = await invoke(stateHandlers.assign);

    assert.match(queries[0], /status = 'draft'/);
    assert.equal(result.status, 409);
    assert.equal(result.body.currentStatus, "completed");
  });
});