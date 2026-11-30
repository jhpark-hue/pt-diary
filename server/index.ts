import express from "express";
import type { Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import * as fs from "fs";
import * as path from "path";

const app = express();
app.set("trust proxy", 1);
const log = console.log;

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

function setupCors(app: express.Application) {
  app.use((req, res, next) => {
    const origins = new Set<string>();

    if (process.env.REPLIT_DEV_DOMAIN) {
      origins.add(`https://${process.env.REPLIT_DEV_DOMAIN}`);
    }

    if (process.env.REPLIT_DOMAINS) {
      process.env.REPLIT_DOMAINS.split(",").forEach((d: string) => {
        origins.add(`https://${d.trim()}`);
      });
    }

    const origin = req.header("origin");

    // Allow localhost origins for Expo web development (any port)
    const isLocalhost =
      origin?.startsWith("http://localhost:") ||
      origin?.startsWith("http://127.0.0.1:");

    // Allow all Replit dev domains (*.replit.dev) so web canvas preview can reach prod server
    const isReplitDev = origin?.endsWith(".replit.dev") || origin?.endsWith(".kirk.replit.dev");

    if (origin && (origins.has(origin) || isLocalhost || isReplitDev)) {
      res.header("Access-Control-Allow-Origin", origin);
      res.header(
        "Access-Control-Allow-Methods",
        "GET, POST, PUT, DELETE, OPTIONS",
      );
      res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.header("Access-Control-Allow-Credentials", "true");
    }

    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }

    next();
  });
}

function setupBodyParsing(app: express.Application) {
  app.use(
    express.json({
      limit: "20mb",
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    }),
  );

  app.use(express.urlencoded({ extended: false }));
}

function setupRequestLogging(app: express.Application) {
  app.use((req, res, next) => {
    const start = Date.now();
    const path = req.path;
    let capturedJsonResponse: Record<string, unknown> | undefined = undefined;

    const originalResJson = res.json;
    res.json = function (bodyJson, ...args) {
      capturedJsonResponse = bodyJson;
      return originalResJson.apply(res, [bodyJson, ...args]);
    };

    res.on("finish", () => {
      if (!path.startsWith("/api")) return;

      const duration = Date.now() - start;

      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    });

    next();
  });
}

function getAppName(): string {
  try {
    const appJsonPath = path.resolve(process.cwd(), "app.json");
    const appJsonContent = fs.readFileSync(appJsonPath, "utf-8");
    const appJson = JSON.parse(appJsonContent);
    return appJson.expo?.name || "App Landing Page";
  } catch {
    return "App Landing Page";
  }
}

function serveExpoManifest(platform: string, res: Response) {
  const manifestPath = path.resolve(
    process.cwd(),
    "static-build",
    platform,
    "manifest.json",
  );

  if (!fs.existsSync(manifestPath)) {
    return res
      .status(404)
      .json({ error: `Manifest not found for platform: ${platform}` });
  }

  res.setHeader("expo-protocol-version", "1");
  res.setHeader("expo-sfv-version", "0");
  res.setHeader("content-type", "application/json");

  const manifest = fs.readFileSync(manifestPath, "utf-8");
  res.send(manifest);
}

function serveLandingPage({
  req,
  res,
  landingPageTemplate,
  appName,
}: {
  req: Request;
  res: Response;
  landingPageTemplate: string;
  appName: string;
}) {
  const forwardedProto = req.header("x-forwarded-proto");
  const protocol = forwardedProto || req.protocol || "https";
  const forwardedHost = req.header("x-forwarded-host");
  const host = forwardedHost || req.get("host");
  const baseUrl = `${protocol}://${host}`;
  const expsUrl = `${host}`;

  log(`baseUrl`, baseUrl);
  log(`expsUrl`, expsUrl);

  const html = landingPageTemplate
    .replace(/BASE_URL_PLACEHOLDER/g, baseUrl)
    .replace(/EXPS_URL_PLACEHOLDER/g, expsUrl)
    .replace(/APP_NAME_PLACEHOLDER/g, appName);

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.status(200).send(html);
}

function configureExpoAndLanding(app: express.Application) {
  const templatePath = path.resolve(
    process.cwd(),
    "server",
    "templates",
    "landing-page.html",
  );
  const landingPageTemplate = fs.readFileSync(templatePath, "utf-8");
  const appName = getAppName();

  log("Serving static Expo files with dynamic manifest routing");

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith("/api")) {
      return next();
    }

    if (req.path !== "/" && req.path !== "/manifest") {
      return next();
    }

    const platform = req.header("expo-platform");
    if (platform && (platform === "ios" || platform === "android")) {
      return serveExpoManifest(platform, res);
    }

    if (req.path === "/") {
      return serveLandingPage({
        req,
        res,
        landingPageTemplate,
        appName,
      });
    }

    next();
  });

  app.get("/admin", (_req: Request, res: Response) => {
    const adminTemplatePath = path.resolve(process.cwd(), "server", "templates", "admin-dashboard.html");
    const adminHtml = fs.readFileSync(adminTemplatePath, "utf-8");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.status(200).send(adminHtml);
  });

  app.use("/assets", express.static(path.resolve(process.cwd(), "assets")));
  app.use(express.static(path.resolve(process.cwd(), "static-build")));

  const staticBuildDir = path.resolve(process.cwd(), "static-build");
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith("/api") || req.path.startsWith("/admin") || req.path.startsWith("/_expo") || req.path.startsWith("/assets")) {
      return next();
    }
    const indexPath = path.join(staticBuildDir, "index.html");
    if (fs.existsSync(indexPath)) {
      return res.sendFile(indexPath);
    }
    next();
  });

  log("Expo routing: Checking expo-platform header on / and /manifest");
}

function setupErrorHandler(app: express.Application) {
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    const error = err as {
      status?: number;
      statusCode?: number;
      message?: string;
    };

    const status = error.status || error.statusCode || 500;
    const message = error.message || "Internal Server Error";

    console.error("Internal Server Error:", err);

    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ message });
  });
}

async function runMigrations() {
  const pg = await import("pg");
  const pool = new pg.default.Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS provider_id text`);
    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_image text`);
    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS body_image text`);
    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS predicted_body_image text`);
    await pool.query(`CREATE TABLE IF NOT EXISTS trainers (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, name TEXT NOT NULL,
      phone TEXT, bio TEXT, specialties TEXT, profile_photo TEXT,
      approved BOOLEAN NOT NULL DEFAULT false, approval_token TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`ALTER TABLE trainers ADD COLUMN IF NOT EXISTS career text`);
    await pool.query(`ALTER TABLE trainers ADD COLUMN IF NOT EXISTS certifications text`);
    await pool.query(`CREATE TABLE IF NOT EXISTS trainer_members (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      trainer_id VARCHAR NOT NULL, member_name TEXT NOT NULL,
      member_email TEXT, member_phone TEXT, notes TEXT, created_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`ALTER TABLE trainer_members ADD COLUMN IF NOT EXISTS user_id VARCHAR`);
    await pool.query(`CREATE TABLE IF NOT EXISTS trainer_videos (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      trainer_id VARCHAR NOT NULL, title TEXT NOT NULL, description TEXT,
      video_url TEXT NOT NULL, category TEXT, target_member VARCHAR,
      created_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS trainer_schedules (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      trainer_id VARCHAR NOT NULL, member_id VARCHAR, member_name TEXT,
      date TEXT NOT NULL, time_slot TEXT NOT NULL, duration INTEGER DEFAULT 60,
      notes TEXT, status TEXT NOT NULL DEFAULT 'scheduled', created_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS trainer_routines (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      trainer_id VARCHAR NOT NULL, title TEXT NOT NULL, description TEXT,
      exercises JSONB, created_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS exercise_guides (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      trainer_id VARCHAR NOT NULL, exercise_name TEXT NOT NULL,
      equipment_type TEXT NOT NULL, video_url TEXT NOT NULL,
      description TEXT, target_muscles TEXT, created_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`ALTER TABLE trainers ADD COLUMN IF NOT EXISTS full_body_photo TEXT`);
    await pool.query(`ALTER TABLE trainers ADD COLUMN IF NOT EXISTS philosophy TEXT`);
    await pool.query(`CREATE TABLE IF NOT EXISTS trainer_events (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      trainer_id VARCHAR NOT NULL, title TEXT NOT NULL, description TEXT,
      event_type TEXT NOT NULL DEFAULT 'offline', date TEXT NOT NULL,
      time_slot TEXT NOT NULL, max_participants INTEGER NOT NULL DEFAULT 10,
      current_participants INTEGER NOT NULL DEFAULT 0, price INTEGER NOT NULL DEFAULT 0,
      location TEXT, image_url TEXT, is_active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`ALTER TABLE trainer_events ADD COLUMN IF NOT EXISTS online_url TEXT`);
    await pool.query(`ALTER TABLE trainer_events ADD COLUMN IF NOT EXISTS duration INTEGER DEFAULT 60`);
    await pool.query(`ALTER TABLE trainer_events ADD COLUMN IF NOT EXISTS category TEXT`);
    await pool.query(`CREATE TABLE IF NOT EXISTS event_registrations (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      event_id VARCHAR NOT NULL, user_id VARCHAR NOT NULL, user_name TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS trainer_revenues (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      trainer_id VARCHAR NOT NULL, date TEXT NOT NULL, amount INTEGER NOT NULL,
      category TEXT NOT NULL, member_name TEXT, description TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS analysis_records (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id VARCHAR NOT NULL, analysis_type TEXT NOT NULL DEFAULT 'body',
      qualitative_data JSONB, quantitative_data JSONB, raw_result JSONB,
      analyzed_at TIMESTAMP DEFAULT NOW(), created_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS workout_records (
      id VARCHAR PRIMARY KEY,
      user_id VARCHAR NOT NULL,
      record_type TEXT NOT NULL,
      data JSONB NOT NULL,
      created_at BIGINT NOT NULL,
      updated_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_workout_records_user ON workout_records(user_id, record_type)`);

    await pool.query(`CREATE TABLE IF NOT EXISTS trainer_pt_lessons (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      trainer_id VARCHAR NOT NULL, member_id VARCHAR NOT NULL,
      schedule_id VARCHAR, data JSONB NOT NULL,
      signature TEXT, status TEXT NOT NULL DEFAULT 'draft',
      created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW()
    )`);

    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS tier TEXT NOT NULL DEFAULT 'general'`);
    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'`);

    await pool.query(`CREATE TABLE IF NOT EXISTS admin_users (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      created_at TIMESTAMP DEFAULT NOW()
    )`);

    await pool.query(`CREATE TABLE IF NOT EXISTS data_analytics_logs (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id VARCHAR, data_type TEXT NOT NULL, category TEXT NOT NULL,
      metadata JSONB, raw_payload JSONB,
      processed_at TIMESTAMP, created_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_analytics_type ON data_analytics_logs(data_type, category)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_analytics_user ON data_analytics_logs(user_id)`);

    await pool.query(`CREATE TABLE IF NOT EXISTS member_payments (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id VARCHAR NOT NULL, amount INTEGER NOT NULL,
      payment_type TEXT NOT NULL, description TEXT,
      payment_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed',
      created_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_member_payments_user ON member_payments(user_id)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_member_payments_date ON member_payments(payment_date)`);

    await pool.query(`CREATE TABLE IF NOT EXISTS ai_usage_logs (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      endpoint TEXT NOT NULL,
      model TEXT NOT NULL DEFAULT 'gpt-4o',
      prompt_tokens INTEGER DEFAULT 0,
      completion_tokens INTEGER DEFAULT 0,
      total_tokens INTEGER DEFAULT 0,
      estimated_cost NUMERIC(10,6) DEFAULT 0,
      user_id VARCHAR,
      created_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_ai_usage_date ON ai_usage_logs(created_at)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_ai_usage_endpoint ON ai_usage_logs(endpoint)`);

    await pool.query(`CREATE TABLE IF NOT EXISTS routine_usage_logs (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id VARCHAR NOT NULL,
      routine_id VARCHAR,
      routine_type TEXT NOT NULL DEFAULT 'standard',
      trainer_id VARCHAR,
      routine_name TEXT NOT NULL,
      duration INTEGER NOT NULL DEFAULT 0,
      completed_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_routine_usage_user ON routine_usage_logs(user_id)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_routine_usage_trainer ON routine_usage_logs(trainer_id)`);

    await pool.query(`CREATE TABLE IF NOT EXISTS video_feedback_requests (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id VARCHAR NOT NULL,
      trainer_id VARCHAR,
      exercise_name TEXT NOT NULL,
      member_message TEXT,
      frame_base64 TEXT,
      feedback_type TEXT NOT NULL DEFAULT 'trainer',
      status TEXT NOT NULL DEFAULT 'pending',
      trainer_feedback TEXT,
      ai_analysis TEXT,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_video_feedback_user ON video_feedback_requests(user_id)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_video_feedback_trainer ON video_feedback_requests(trainer_id)`);
    await pool.query(`ALTER TABLE video_feedback_requests ADD COLUMN IF NOT EXISTS initiated_by TEXT NOT NULL DEFAULT 'member'`);
    await pool.query(`ALTER TABLE video_feedback_requests ADD COLUMN IF NOT EXISTS posture_score INTEGER`);

    await pool.query(`CREATE TABLE IF NOT EXISTS posture_tracking (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id VARCHAR NOT NULL,
      trainer_id VARCHAR,
      exercise_name TEXT NOT NULL,
      feedback_id VARCHAR,
      posture_score INTEGER NOT NULL,
      form_scores JSONB,
      injury_risk_score INTEGER,
      corrections JSONB,
      notes TEXT,
      recorded_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_posture_tracking_user ON posture_tracking(user_id, exercise_name)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_posture_tracking_feedback ON posture_tracking(feedback_id)`);

    await pool.query(`CREATE TABLE IF NOT EXISTS recovery_schedules (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      trainer_id VARCHAR NOT NULL,
      member_id VARCHAR NOT NULL,
      pt_lesson_id VARCHAR,
      title TEXT NOT NULL,
      scheduled_date TEXT NOT NULL,
      items JSONB NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      ai_generated BOOLEAN NOT NULL DEFAULT false,
      trainer_note TEXT,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_recovery_schedules_trainer ON recovery_schedules(trainer_id, status)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_recovery_schedules_member ON recovery_schedules(member_id, status)`);

    await pool.query(`CREATE TABLE IF NOT EXISTS memberships (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id VARCHAR NOT NULL,
      plan_name TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      pt_sessions_total INTEGER NOT NULL DEFAULT 0,
      pt_sessions_used INTEGER NOT NULL DEFAULT 0,
      price INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      memo TEXT,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_memberships_user ON memberships(user_id, status)`);

    await pool.query(`CREATE TABLE IF NOT EXISTS gym_attendance (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id VARCHAR NOT NULL,
      visit_date TEXT NOT NULL,
      check_in_at TIMESTAMP DEFAULT NOW(),
      check_out_at TIMESTAMP,
      source TEXT NOT NULL DEFAULT 'manual',
      created_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_gym_attendance_user ON gym_attendance(user_id, visit_date)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_gym_attendance_date ON gym_attendance(visit_date)`);

    await pool.query(`CREATE TABLE IF NOT EXISTS trainer_connect_requests (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      trainer_id VARCHAR NOT NULL,
      user_id VARCHAR NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      message TEXT,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_connect_requests_trainer ON trainer_connect_requests(trainer_id, status)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_connect_requests_user ON trainer_connect_requests(user_id)`);

    await pool.query(`CREATE TABLE IF NOT EXISTS refresh_tokens (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      token_hash TEXT NOT NULL,
      user_id VARCHAR,
      trainer_id VARCHAR,
      expires_at TIMESTAMP NOT NULL,
      revoked BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_refresh_tokens_hash ON refresh_tokens(token_hash)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens(user_id)`);

    await pool.query(`CREATE TABLE IF NOT EXISTS meal_records (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id VARCHAR NOT NULL,
      meal_type VARCHAR NOT NULL DEFAULT 'lunch',
      analysis_result JSONB,
      total_calories REAL DEFAULT 0,
      protein REAL DEFAULT 0,
      carbs REAL DEFAULT 0,
      fat REAL DEFAULT 0,
      fiber REAL DEFAULT 0,
      sodium REAL DEFAULT 0,
      meal_date VARCHAR NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_meal_records_user ON meal_records(user_id)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_meal_records_date ON meal_records(user_id, meal_date)`);

    await pool.query(`CREATE TABLE IF NOT EXISTS trainer_diet_notes (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      trainer_id VARCHAR NOT NULL,
      member_id VARCHAR NOT NULL,
      daily_calories INTEGER DEFAULT 2000,
      protein_target INTEGER DEFAULT 120,
      carb_target INTEGER DEFAULT 200,
      fat_target INTEGER DEFAULT 60,
      diet_notes TEXT,
      updated_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(trainer_id, member_id)
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_diet_notes_trainer ON trainer_diet_notes(trainer_id, member_id)`);

    log("Database migration check complete");
  } catch (err) {
    console.error("Migration error:", err);
  } finally {
    await pool.end();
  }
}

(async () => {
  await runMigrations();

  setupCors(app);
  setupBodyParsing(app);
  setupRequestLogging(app);

  configureExpoAndLanding(app);

  const server = await registerRoutes(app);

  setupErrorHandler(app);

  // Nightly removal of test accounts left behind by automated verification runs.
  const { startTestCleanupScheduler } = await import("./cleanup-scheduler");
  const { pool } = await import("./db");
  startTestCleanupScheduler(pool);

  const port = parseInt(process.env.PORT || "5000", 10);
  server.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`express server serving on port ${port}`);
    },
  );
})();
