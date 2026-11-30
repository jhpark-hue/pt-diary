/**
 * Integration tests for POST /api/ai/outdoor-plan.
 *
 * Strategy: spawn the real Express server (tsx server/index.ts) on an
 * isolated port, with AI_INTEGRATIONS_OPENAI_BASE_URL pointing at a tiny
 * in-process HTTP mock that returns a hard-coded but structurally valid
 * outdoor plan JSON.  Every line of route handler code runs for real;
 * only the external OpenAI network call is intercepted.
 *
 * Run with:
 *   npm run test:outdoor-integration
 */

import { Socket } from "node:net";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";

// ─── Mock OpenAI server ───────────────────────────────────────────────────────

/** A minimal outdoor-plan JSON the real route handler will accept. */
const MOCK_PLAN = JSON.stringify({
  routeType: "걷기/러닝 코스",
  totalDistance: "1.2",
  estimatedTime: "20분",
  estimatedCalories: "80 kcal",
  elevationGain: "10m",
  difficulty: "쉬움",
  summary: "평탄한 지형으로 구성돼 초보자에게 적합해요.",
  courseWaypoints: [
    { order: 1, latitude: 37.5665, longitude: 126.978,  label: "출발지",   elevation: 38, direction: "북동쪽으로 직진",    slope: "평지" },
    { order: 2, latitude: 37.5685, longitude: 126.9793, label: "중간 지점", elevation: 40, direction: "계속 북동쪽",       slope: "완만한 오르막 2%" },
    { order: 3, latitude: 37.5715, longitude: 126.983,  label: "도착지",   elevation: 46, direction: "목적지 도착",       slope: "평지" },
  ],
  segments: [
    {
      name: "출발 구간",
      distance: "0.6km",
      elevationChange: "+2m",
      difficulty: "쉬움",
      startWaypoint: 1,
      endWaypoint: 2,
      direction: "출발지에서 북동쪽으로 600m 직진해요",
      terrainType: "아스팔트",
      slopeInfo: "평균 경사 1%",
      breathingTip: "코로 3초 들이쉬고 입으로 5초 내쉬어요",
      restRecommendation: "구간 중반에 30초 휴식해요",
      bodyTypeExercise: "팔을 가볍게 흔들며 걸어요",
    },
    {
      name: "도착 구간",
      distance: "0.6km",
      elevationChange: "+6m",
      difficulty: "쉬움",
      startWaypoint: 2,
      endWaypoint: 3,
      direction: "중간 지점에서 계속 북동쪽으로 600m 이동해요",
      terrainType: "산책로",
      slopeInfo: "평균 경사 2%",
      breathingTip: "일정한 리듬으로 호흡을 유지해요",
      restRecommendation: "도착 후 스트레칭으로 마무리해요",
      bodyTypeExercise: "어깨를 펴고 허리를 곧게 세워 걸어요",
    },
  ],
  generalTips: [
    "운동 전 충분한 준비 운동을 해요",
    "수분을 자주 보충해요",
    "운동 후 정리 운동을 꼭 해요",
  ],
  bodyTypeExercises: [
    {
      name: "어깨 스트레칭",
      description: "양팔을 앞으로 뻗어 어깨 근육을 이완해요. 10초간 유지해요.",
      targetArea: "어깨",
      duration: "10초 × 3회",
      benefit: "어깨 긴장을 풀어줘 자세 교정에 도움이 돼요",
    },
  ],
  personalizedNote: "꾸준히 걷기 운동을 유지해요. 점진적으로 거리를 늘려가요.",
});

/** OpenAI chat-completions response envelope. */
const OPENAI_RESPONSE = JSON.stringify({
  id: "chatcmpl-test",
  object: "chat.completion",
  created: 1700000000,
  model: "gpt-5-mini",
  choices: [{ index: 0, message: { role: "assistant", content: MOCK_PLAN }, finish_reason: "stop" }],
  usage: { prompt_tokens: 10, completion_tokens: 200, total_tokens: 210 },
});

/**
 * When set, the mock OpenAI server returns this plan JSON string instead of
 * MOCK_PLAN. Lets tests exercise the server-side guard against partial plans.
 */
let mockPlanOverride: string | null = null;

function openAIEnvelope(planJson: string): string {
  return JSON.stringify({
    id: "chatcmpl-test",
    object: "chat.completion",
    created: 1700000000,
    model: "gpt-5-mini",
    choices: [{ index: 0, message: { role: "assistant", content: planJson }, finish_reason: "stop" }],
    usage: { prompt_tokens: 10, completion_tokens: 200, total_tokens: 210 },
  });
}

/**
 * Spin up a minimal HTTP server that handles any POST to a chat-completions
 * path and returns the mock response, then resolve with {server, port}.
 */
async function startMockOpenAI(): Promise<{ server: http.Server; port: number }> {
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(mockPlanOverride !== null ? openAIEnvelope(mockPlanOverride) : OPENAI_RESPONSE);
  });
  server.listen(0);
  await once(server, "listening");
  const port = (server.address() as { port: number }).port;
  return { server, port };
}

// ─── Real server process ──────────────────────────────────────────────────────

const SERVER_STARTUP_TIMEOUT_MS = 30_000;
const TEST_SERVER_PORT = 5099; // isolated port, avoids conflict with dev server

async function startRealServer(openAIMockPort: number): Promise<ChildProcess> {
  const proc = spawn(
    "npx",
    ["tsx", "server/index.ts"],
    {
      env: {
        ...process.env,
        PORT: String(TEST_SERVER_PORT),
        NODE_ENV: "test",
        AI_INTEGRATIONS_OPENAI_BASE_URL: `http://127.0.0.1:${openAIMockPort}`,
        AI_INTEGRATIONS_OPENAI_API_KEY: "sk-test-integration",
      },
      stdio: ["ignore", "pipe", "pipe"],
      detached: false,
    }
  );
  // Prevent the child's stdio pipes from keeping the parent alive after tests.
  // Child stdio pipes are net.Socket instances at runtime, but typed as Readable.
  if (proc.stdout instanceof Socket) proc.stdout.unref();
  if (proc.stderr instanceof Socket) proc.stderr.unref();
  proc.unref();

  // Wait until the server logs that it's ready.
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Server did not start within timeout")),
      SERVER_STARTUP_TIMEOUT_MS
    );

    function check(data: Buffer) {
      if (data.toString().includes("serving on port")) {
        clearTimeout(timer);
        proc.stdout?.off("data", check);
        proc.stderr?.off("data", check);
        resolve();
      }
    }

    proc.stdout?.on("data", check);
    proc.stderr?.on("data", check);
    proc.on("error", (err) => { clearTimeout(timer); reject(err); });
    proc.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited with code ${code} before becoming ready`));
    });
  });

  return proc;
}

// ─── Test lifecycle ───────────────────────────────────────────────────────────

let mockOAI: { server: http.Server; port: number };
let serverProc: ChildProcess;
const baseUrl = `http://127.0.0.1:${TEST_SERVER_PORT}`;

before(async () => {
  mockOAI = await startMockOpenAI();
  serverProc = await startRealServer(mockOAI.port);
}, { timeout: SERVER_STARTUP_TIMEOUT_MS + 5_000 });

after(async () => {
  // SIGKILL ensures the child exits immediately; SIGTERM can leave tsx running.
  serverProc?.kill("SIGKILL");
  await new Promise<void>((r) => mockOAI.server.close(() => r()));
});

// ─── HTTP helper ─────────────────────────────────────────────────────────────

async function postPlan(body: Record<string, unknown>) {
  return fetch(`${baseUrl}/api/ai/outdoor-plan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    startLat: 37.5665,
    startLng: 126.978,
    endLat: 37.5715,
    endLng: 126.983,
    distance: "0.78",
    elevationData: [
      { point: 0, elevation: 38, lat: 37.5665, lng: 126.978 },
      { point: 5, elevation: 42, lat: 37.569,  lng: 126.9805 },
      { point: 10, elevation: 46, lat: 37.5715, lng: 126.983 },
    ],
    mode: "walking",
    radiusKm: 1,
    ...overrides,
  };
}

// ─── Input validation (400 paths) ────────────────────────────────────────────

describe("POST /api/ai/outdoor-plan — input validation", () => {
  it("returns 400 when startLat is missing", async () => {
    const body = validPayload();
    delete (body as any).startLat;
    const res = await postPlan(body);
    assert.strictEqual(res.status, 400, "Missing startLat must return 400");
    const data = await res.json();
    assert.ok(data.message, "400 response must include a message field");
  });

  it("returns 400 when startLng is missing", async () => {
    const body = validPayload();
    delete (body as any).startLng;
    const res = await postPlan(body);
    assert.strictEqual(res.status, 400);
  });

  it("returns 400 when distance is missing", async () => {
    const body = validPayload();
    delete (body as any).distance;
    const res = await postPlan(body);
    assert.strictEqual(res.status, 400);
  });
});

// ─── Successful plan generation ───────────────────────────────────────────────

describe("POST /api/ai/outdoor-plan — successful plan generation", () => {
  it("returns 200 with success:true and a plan object", async () => {
    const res = await postPlan(validPayload());
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.ok(data.plan, "Response must contain a plan object");
  });

  it("plan contains all required top-level fields", async () => {
    const res = await postPlan(validPayload());
    const { plan } = await res.json();
    for (const field of [
      "routeType", "totalDistance", "estimatedTime", "difficulty",
      "summary", "courseWaypoints", "segments", "generalTips",
    ]) {
      assert.ok(
        plan[field] !== undefined && plan[field] !== null,
        `plan.${field} must be present`
      );
    }
  });

  it("plan.segments is a non-empty array with required fields", async () => {
    const res = await postPlan(validPayload());
    const { plan } = await res.json();
    assert.ok(Array.isArray(plan.segments) && plan.segments.length > 0);
    for (const seg of plan.segments) {
      assert.ok(seg.name,         "segment.name required");
      assert.ok(seg.difficulty,   "segment.difficulty required");
      assert.ok(seg.breathingTip, "segment.breathingTip required");
    }
  });

  it("plan.courseWaypoints has numeric lat/lng and a label", async () => {
    const res = await postPlan(validPayload());
    const { plan } = await res.json();
    assert.ok(Array.isArray(plan.courseWaypoints) && plan.courseWaypoints.length > 0);
    for (const wp of plan.courseWaypoints) {
      assert.ok(typeof wp.latitude  === "number", "waypoint.latitude must be a number");
      assert.ok(typeof wp.longitude === "number", "waypoint.longitude must be a number");
      assert.ok(wp.label, "waypoint.label required");
    }
  });

  it("returns 200 for hiking mode", async () => {
    const res = await postPlan(validPayload({ mode: "hiking" }));
    assert.strictEqual(res.status, 200);
    const { plan } = await res.json();
    assert.ok(plan.segments?.length > 0);
  });
});

// ─── GPS fallback (Seoul city-centre coordinates) ─────────────────────────────

describe("POST /api/ai/outdoor-plan — GPS fallback payload", () => {
  it("accepts Seoul fallback coordinates and returns a valid plan", async () => {
    // outdoor-workout.tsx uses (37.5665, 126.978) when GPS is unavailable.
    const res = await postPlan(
      validPayload({ startLat: 37.5665, startLng: 126.978 })
    );
    assert.strictEqual(res.status, 200);
    const { plan } = await res.json();
    assert.ok(plan.segments?.length > 0);
    assert.ok(plan.courseWaypoints?.length > 0);
  });

  it("accepts empty elevationData (open-meteo offline fallback)", async () => {
    const res = await postPlan(validPayload({ elevationData: [] }));
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
  });
});

// ─── bodyAnalysis optional field ──────────────────────────────────────────────

describe("POST /api/ai/outdoor-plan — bodyAnalysis optional field", () => {
  it("returns a valid plan when bodyAnalysis is provided", async () => {
    const res = await postPlan(
      validPayload({
        bodyAnalysis: {
          qualitativeData: { bodyType: "D", bodyTypeDescription: "역삼각형 체형" },
          quantitativeData: { overallAlignment: 4, shoulderBalance: 3 },
          rawResult: {},
        },
      })
    );
    assert.strictEqual(res.status, 200);
    const { plan } = await res.json();
    assert.ok(plan.segments?.length > 0);
  });

  it("returns a valid plan when bodyAnalysis is absent", async () => {
    const body = validPayload();
    delete (body as any).bodyAnalysis;
    const res = await postPlan(body);
    assert.strictEqual(res.status, 200);
    const { plan } = await res.json();
    assert.ok(plan.segments?.length > 0);
  });
});

// ─── Partial AI output guard (500 paths) ─────────────────────────────────────

describe("POST /api/ai/outdoor-plan — partial AI output guard", () => {
  it("returns 500 when the AI plan omits courseWaypoints", async () => {
    const partial = { ...JSON.parse(MOCK_PLAN) };
    delete partial.courseWaypoints;
    mockPlanOverride = JSON.stringify(partial);
    try {
      const res = await postPlan(validPayload());
      assert.strictEqual(res.status, 500);
    } finally {
      mockPlanOverride = null;
    }
  });

  it("returns 500 when the AI plan has courseWaypoints: null", async () => {
    mockPlanOverride = JSON.stringify({ ...JSON.parse(MOCK_PLAN), courseWaypoints: null });
    try {
      const res = await postPlan(validPayload());
      assert.strictEqual(res.status, 500);
    } finally {
      mockPlanOverride = null;
    }
  });

  it("returns 500 when the AI plan omits segments", async () => {
    const partial = { ...JSON.parse(MOCK_PLAN) };
    delete partial.segments;
    mockPlanOverride = JSON.stringify(partial);
    try {
      const res = await postPlan(validPayload());
      assert.strictEqual(res.status, 500);
    } finally {
      mockPlanOverride = null;
    }
  });

  it("returns 500 when segments is an empty array", async () => {
    mockPlanOverride = JSON.stringify({ ...JSON.parse(MOCK_PLAN), segments: [] });
    try {
      const res = await postPlan(validPayload());
      assert.strictEqual(res.status, 500);
    } finally {
      mockPlanOverride = null;
    }
  });
});
