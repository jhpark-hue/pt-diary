/**
 * Integration tests for recovery schedule assignment.
 *
 * Runs a real Express server against the configured PostgreSQL database and
 * verifies the draft -> assigned transition through authenticated HTTP calls.
 *
 * Run with:
 *   npm run test:recovery-assignment-integration
 */

import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { Socket } from "node:net";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";

const TEST_SERVER_PORT = 5101;
const SERVER_STARTUP_TIMEOUT_MS = 30_000;
const BASE_URL = `http://127.0.0.1:${TEST_SERVER_PORT}`;
const JWT_SECRET = process.env.JWT_SECRET || "";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const ownerTrainerId = randomUUID();
const otherTrainerId = randomUUID();
const ownerToken = jwt.sign(
  { trainerId: ownerTrainerId, type: "trainer" },
  JWT_SECRET,
  { expiresIn: "5m" },
);
const otherToken = jwt.sign(
  { trainerId: otherTrainerId, type: "trainer" },
  JWT_SECRET,
  { expiresIn: "5m" },
);

const scheduleIds = {
  concurrentDraft: randomUUID(),
  assigned: randomUUID(),
  completed: randomUUID(),
  foreignDraft: randomUUID(),
};

let serverProcess: ChildProcess;

async function startRealServer(): Promise<ChildProcess> {
  const proc = spawn("npx", ["tsx", "server/index.ts"], {
    env: {
      ...process.env,
      PORT: String(TEST_SERVER_PORT),
      NODE_ENV: "test",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  if (proc.stdout instanceof Socket) proc.stdout.unref();
  if (proc.stderr instanceof Socket) proc.stderr.unref();
  proc.unref();

  await new Promise<void>((resolve, reject) => {
    const output: string[] = [];
    const timer = setTimeout(() => {
      reject(new Error(`Server did not start within timeout:\n${output.join("")}`));
    }, SERVER_STARTUP_TIMEOUT_MS);

    function check(data: Buffer) {
      const text = data.toString();
      output.push(text);
      if (text.includes("serving on port")) {
        clearTimeout(timer);
        proc.stdout?.off("data", check);
        proc.stderr?.off("data", check);
        resolve();
      }
    }

    proc.stdout?.on("data", check);
    proc.stderr?.on("data", check);
    proc.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    proc.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited with code ${code} before becoming ready:\n${output.join("")}`));
    });
  });

  return proc;
}

async function insertSchedule(id: string, trainerId: string, status: string) {
  await pool.query(
    `INSERT INTO recovery_schedules
       (id, trainer_id, member_id, title, scheduled_date, items, status, ai_generated)
     VALUES ($1, $2, $3, $4, $5, $6, $7, false)`,
    [
      id,
      trainerId,
      randomUUID(),
      `assignment-integration-${id}`,
      "2026-09-17",
      JSON.stringify([{ name: "호흡", detail: "5분", done: false, completedAt: null }]),
      status,
    ],
  );
}

async function assign(scheduleId: string, token = ownerToken) {
  const response = await fetch(
    `${BASE_URL}/api/trainer/recovery-schedules/${scheduleId}/assign`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  return {
    status: response.status,
    body: await response.json() as any,
  };
}

before(async () => {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required for the recovery assignment integration test");
  }

  await Promise.all([
    insertSchedule(scheduleIds.concurrentDraft, ownerTrainerId, "draft"),
    insertSchedule(scheduleIds.assigned, ownerTrainerId, "assigned"),
    insertSchedule(scheduleIds.completed, ownerTrainerId, "completed"),
    insertSchedule(scheduleIds.foreignDraft, otherTrainerId, "draft"),
  ]);
  serverProcess = await startRealServer();
}, { timeout: SERVER_STARTUP_TIMEOUT_MS + 10_000 });

after(async () => {
  serverProcess?.kill("SIGKILL");
  await pool.query(
    "DELETE FROM recovery_schedules WHERE id = ANY($1::varchar[])",
    [Object.values(scheduleIds)],
  );
  await pool.end();
});

describe("POST /api/trainer/recovery-schedules/:id/assign", () => {
  it("allows exactly one of two concurrent assignments for the same draft", async () => {
    const responses = await Promise.all([
      assign(scheduleIds.concurrentDraft),
      assign(scheduleIds.concurrentDraft),
    ]);

    assert.deepEqual(
      responses.map(({ status }) => status).sort(),
      [200, 409],
    );
    assert.equal(responses.find(({ status }) => status === 200)?.body.schedule.status, "assigned");
    assert.equal(responses.find(({ status }) => status === 409)?.body.currentStatus, "assigned");

    const persisted = await pool.query(
      "SELECT status FROM recovery_schedules WHERE id = $1",
      [scheduleIds.concurrentDraft],
    );
    assert.equal(persisted.rows[0].status, "assigned");
  });

  it("rejects reassignment of assigned and completed schedules", async () => {
    const [assignedResponse, completedResponse] = await Promise.all([
      assign(scheduleIds.assigned),
      assign(scheduleIds.completed),
    ]);

    assert.equal(assignedResponse.status, 409);
    assert.equal(assignedResponse.body.currentStatus, "assigned");
    assert.equal(completedResponse.status, 409);
    assert.equal(completedResponse.body.currentStatus, "completed");
  });

  it("does not reveal or assign a schedule owned by another trainer", async () => {
    const response = await assign(scheduleIds.foreignDraft, ownerToken);

    assert.equal(response.status, 404);
    const persisted = await pool.query(
      "SELECT status FROM recovery_schedules WHERE id = $1",
      [scheduleIds.foreignDraft],
    );
    assert.equal(persisted.rows[0].status, "draft");
  });
});
