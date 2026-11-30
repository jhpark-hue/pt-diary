import type { Express, Request, Response } from "express";
import { createServer, type Server } from "node:http";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import bcrypt from "bcrypt";
import { storage } from "./storage";
import { pool } from "./db";
import { insertUserSchema } from "@shared/schema";
import crypto from "crypto";
import { registerTrainerRoutes } from "./trainer-routes";
import { registerAIRoutes } from "./ai-routes";
import { registerAdminRoutes } from "./admin-routes";
import { registerGeocodeRoutes } from "./geocode-routes";
import { registerRecoveryRoutes } from "./recovery-routes";
import { generateToken, generateRefreshToken, verifyRefreshToken, getUserIdFromRequest, storeRefreshToken, validateRefreshToken, revokeRefreshToken, revokeAllUserTokens } from "./jwt";

declare module "express-session" {
  interface SessionData {
    userId: string;
    oauthState?: string;
  }
}

function getBaseUrl(req: Request): string {
  const forwardedProto = req.header("x-forwarded-proto") || req.protocol || "https";
  const forwardedHost = req.header("x-forwarded-host") || req.get("host");
  return `${forwardedProto}://${forwardedHost}`;
}

function getSuccessHtml(): string {
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>로그인 성공</title>
<style>
body{display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;font-family:sans-serif;background:#f5f5f5;}
.box{text-align:center;padding:40px;background:white;border-radius:16px;box-shadow:0 2px 10px rgba(0,0,0,0.1);}
h2{color:#1B2A4A;margin-bottom:8px;}
p{color:#666;margin-bottom:20px;}
</style>
</head>
<body>
<div class="box">
<h2>로그인 성공!</h2>
<p>앱으로 돌아가 주세요.</p>
<script>
try { window.close(); } catch(e) {}
setTimeout(function(){ document.querySelector('p').textContent = '이 창을 닫고 앱으로 돌아가 주세요.'; }, 500);
</script>
</div>
</body>
</html>`;
}

function getErrorHtml(message: string): string {
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>로그인 실패</title>
<style>
body{display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;font-family:sans-serif;background:#f5f5f5;}
.box{text-align:center;padding:40px;background:white;border-radius:16px;box-shadow:0 2px 10px rgba(0,0,0,0.1);}
h2{color:#e74c3c;margin-bottom:8px;}
p{color:#666;}
</style>
</head>
<body>
<div class="box">
<h2>로그인 실패</h2>
<p>${message}</p>
<script>setTimeout(function(){ try { window.close(); } catch(e) {} }, 3000);</script>
</div>
</body>
</html>`;
}

async function findOrCreateSocialUser(
  provider: string,
  providerId: string,
  email: string,
  name: string,
) {
  let user = await storage.getUserByProvider(provider, providerId);
  if (user) return user;

  const existingByEmail = await storage.getUserByEmail(email);
  if (existingByEmail) {
    await storage.updateUser(existingByEmail.id, { provider, providerId });
    return existingByEmail;
  }

  return await storage.createSocialUser({ email, name, provider, providerId });
}

export async function registerRoutes(app: Express): Promise<Server> {
  const PgSession = connectPgSimple(session);

  app.use(
    session({
      store: new PgSession({
        pool: pool,
        tableName: "session",
        createTableIfMissing: true,
      }),
      secret: process.env.SESSION_SECRET!,
      resave: false,
      saveUninitialized: false,
      cookie: {
        maxAge: 30 * 24 * 60 * 60 * 1000,
        httpOnly: true,
        secure: false,
        sameSite: "lax",
      },
    }),
  );

  // Dev-only: remove throwaway accounts left behind by automated test runs.
  // Test flows should register accounts matching TEST_EMAIL_PATTERNS
  // (preferred: <anything>@e2e.test), then hit this endpoint when done.
  if (process.env.NODE_ENV !== "production") {
    app.post("/api/test/cleanup", async (_req: Request, res: Response) => {
      try {
        const { cleanupTestAccounts } = await import("./test-cleanup");
        const result = await cleanupTestAccounts(pool);
        return res.json(result);
      } catch (error) {
        console.error("Test cleanup error:", error);
        return res.status(500).json({ message: "테스트 계정 정리 중 오류가 발생했습니다." });
      }
    });
  }

  app.post("/api/auth/register", async (req: Request, res: Response) => {
    try {
      const { email, password, name } = req.body;

      if (!email || !password || !name) {
        return res.status(400).json({ message: "이메일, 비밀번호, 이름을 입력해 주세요." });
      }

      if (password.length < 6) {
        return res.status(400).json({ message: "비밀번호는 6자 이상이어야 합니다." });
      }

      const existing = await storage.getUserByEmail(email);
      if (existing) {
        return res.status(409).json({ message: "이미 가입된 이메일입니다." });
      }

      const user = await storage.createUser({ email, password, name });
      req.session.userId = user.id;
      const token = generateToken({ userId: user.id, type: "user" });
      const refreshToken = generateRefreshToken({ userId: user.id, type: "user" });
      await storeRefreshToken(refreshToken, user.id);

      return res.status(201).json({
        id: user.id,
        email: user.email,
        name: user.name,
        instagramHandle: user.instagramHandle,
        inbodyData: user.inbodyData,
        token,
        refreshToken,
      });
    } catch (error) {
      console.error("Register error:", error);
      return res.status(500).json({ message: "서버 오류가 발생했습니다." });
    }
  });

  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ message: "이메일과 비밀번호를 입력해 주세요." });
      }

      const user = await storage.getUserByEmail(email);
      if (!user || !user.password) {
        return res.status(401).json({ message: "이메일 또는 비밀번호가 올바르지 않습니다." });
      }

      const isValid = await bcrypt.compare(password, user.password);
      if (!isValid) {
        return res.status(401).json({ message: "이메일 또는 비밀번호가 올바르지 않습니다." });
      }

      req.session.userId = user.id;
      const token = generateToken({ userId: user.id, type: "user" });
      const refreshToken = generateRefreshToken({ userId: user.id, type: "user" });
      await storeRefreshToken(refreshToken, user.id);

      return res.json({
        id: user.id,
        email: user.email,
        name: user.name,
        instagramHandle: user.instagramHandle,
        inbodyData: user.inbodyData,
        token,
        refreshToken,
      });
    } catch (error) {
      console.error("Login error:", error);
      return res.status(500).json({ message: "서버 오류가 발생했습니다." });
    }
  });

  app.get("/api/auth/me", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }

    const user = await storage.getUser(userId);
    if (!user) {
      return res.status(401).json({ message: "사용자를 찾을 수 없습니다." });
    }

    const token = generateToken({ userId: user.id, type: "user" });

    return res.json({
      id: user.id,
      email: user.email,
      name: user.name,
      provider: user.provider,
      instagramHandle: user.instagramHandle,
      inbodyData: user.inbodyData,
      profileImage: user.profileImage,
      bodyImage: user.bodyImage,
      predictedBodyImage: user.predictedBodyImage,
      token,
    });
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ message: "로그아웃 실패" });
      }
      return res.json({ message: "로그아웃 되었습니다." });
    });
  });

  app.post("/api/auth/refresh", async (req: Request, res: Response) => {
    try {
      const { refreshToken } = req.body;
      if (!refreshToken) {
        return res.status(400).json({ message: "리프레시 토큰이 필요합니다." });
      }

      const payload = verifyRefreshToken(refreshToken);
      if (!payload) {
        return res.status(401).json({ message: "유효하지 않은 리프레시 토큰입니다." });
      }

      const isValid = await validateRefreshToken(refreshToken);
      if (!isValid) {
        return res.status(401).json({ message: "만료되었거나 무효화된 리프레시 토큰입니다." });
      }

      await revokeRefreshToken(refreshToken);

      if ("userId" in payload && payload.type === "user") {
        const user = await storage.getUser(payload.userId);
        if (!user) {
          return res.status(401).json({ message: "사용자를 찾을 수 없습니다." });
        }
        const newToken = generateToken({ userId: user.id, type: "user" });
        const newRefreshToken = generateRefreshToken({ userId: user.id, type: "user" });
        await storeRefreshToken(newRefreshToken, user.id);
        return res.json({ token: newToken, refreshToken: newRefreshToken });
      }

      if ("trainerId" in payload && payload.type === "trainer") {
        const newToken = generateToken({ trainerId: payload.trainerId, type: "trainer" });
        const newRefreshToken = generateRefreshToken({ trainerId: payload.trainerId, type: "trainer" });
        await storeRefreshToken(newRefreshToken, undefined, payload.trainerId);
        return res.json({ token: newToken, refreshToken: newRefreshToken });
      }

      return res.status(401).json({ message: "유효하지 않은 토큰 타입입니다." });
    } catch (error) {
      console.error("Token refresh error:", error);
      return res.status(500).json({ message: "토큰 갱신 중 오류가 발생했습니다." });
    }
  });

  app.put("/api/user/profile", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }

    try {
      const { name, instagramHandle, inbodyData, profileImage, bodyImage, predictedBodyImage } = req.body;
      const updateData: any = {};
      if (name !== undefined) updateData.name = name;
      if (instagramHandle !== undefined) updateData.instagramHandle = instagramHandle;
      if (inbodyData !== undefined) updateData.inbodyData = inbodyData;
      if (profileImage !== undefined) updateData.profileImage = profileImage;
      if (bodyImage !== undefined) updateData.bodyImage = bodyImage;
      if (predictedBodyImage !== undefined) updateData.predictedBodyImage = predictedBodyImage;

      const user = await storage.updateUser(userId, updateData);
      if (!user) {
        return res.status(404).json({ message: "사용자를 찾을 수 없습니다." });
      }

      return res.json({
        id: user.id,
        email: user.email,
        name: user.name,
        instagramHandle: user.instagramHandle,
        inbodyData: user.inbodyData,
        profileImage: user.profileImage,
        bodyImage: user.bodyImage,
        predictedBodyImage: user.predictedBodyImage,
      });
    } catch (error) {
      console.error("Profile update error:", error);
      return res.status(500).json({ message: "프로필 업데이트 실패" });
    }
  });

  // ─── Kakao OAuth ───
  app.get("/api/auth/kakao", (req: Request, res: Response) => {
    const clientId = process.env.KAKAO_CLIENT_ID;
    if (!clientId) {
      return res.status(500).send(getErrorHtml("카카오 로그인이 설정되지 않았습니다."));
    }
    const state = crypto.randomBytes(16).toString("hex");
    req.session.oauthState = state;
    const redirectUri = `${getBaseUrl(req)}/api/auth/kakao/callback`;
    const url = `https://kauth.kakao.com/oauth/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&state=${state}`;
    return res.redirect(url);
  });

  app.get("/api/auth/kakao/callback", async (req: Request, res: Response) => {
    try {
      const { code, state } = req.query;
      if (!code || state !== req.session.oauthState) {
        return res.status(400).send(getErrorHtml("잘못된 요청입니다."));
      }
      delete req.session.oauthState;

      const clientId = process.env.KAKAO_CLIENT_ID!;
      const clientSecret = process.env.KAKAO_CLIENT_SECRET || "";
      const redirectUri = `${getBaseUrl(req)}/api/auth/kakao/callback`;

      const tokenRes = await fetch("https://kauth.kakao.com/oauth/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          client_id: clientId,
          ...(clientSecret ? { client_secret: clientSecret } : {}),
          redirect_uri: redirectUri,
          code: code as string,
        }),
      });
      const tokenData = await tokenRes.json() as any;
      if (!tokenData.access_token) {
        console.error("Kakao token error:", tokenData);
        return res.status(400).send(getErrorHtml("카카오 인증에 실패했습니다."));
      }

      const profileRes = await fetch("https://kapi.kakao.com/v2/user/me", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const profile = await profileRes.json() as any;

      const kakaoId = String(profile.id);
      const kakaoAccount = profile.kakao_account || {};
      const email = kakaoAccount.email || `kakao_${kakaoId}@kakao.local`;
      const name = kakaoAccount.profile?.nickname || profile.properties?.nickname || "카카오 사용자";

      const user = await findOrCreateSocialUser("kakao", kakaoId, email, name);
      req.session.userId = user.id;

      return res.send(getSuccessHtml());
    } catch (error) {
      console.error("Kakao callback error:", error);
      return res.status(500).send(getErrorHtml("카카오 로그인 중 오류가 발생했습니다."));
    }
  });

  // ─── Naver OAuth ───
  app.get("/api/auth/naver", (req: Request, res: Response) => {
    const clientId = process.env.NAVER_CLIENT_ID;
    if (!clientId) {
      return res.status(500).send(getErrorHtml("네이버 로그인이 설정되지 않았습니다."));
    }
    const state = crypto.randomBytes(16).toString("hex");
    req.session.oauthState = state;
    const redirectUri = `${getBaseUrl(req)}/api/auth/naver/callback`;
    const url = `https://nid.naver.com/oauth2.0/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&state=${state}`;
    return res.redirect(url);
  });

  app.get("/api/auth/naver/callback", async (req: Request, res: Response) => {
    try {
      const { code, state } = req.query;
      if (!code || state !== req.session.oauthState) {
        return res.status(400).send(getErrorHtml("잘못된 요청입니다."));
      }
      delete req.session.oauthState;

      const clientId = process.env.NAVER_CLIENT_ID!;
      const clientSecret = process.env.NAVER_CLIENT_SECRET!;
      const redirectUri = `${getBaseUrl(req)}/api/auth/naver/callback`;

      const tokenRes = await fetch(
        `https://nid.naver.com/oauth2.0/token?grant_type=authorization_code&client_id=${clientId}&client_secret=${clientSecret}&code=${code}&state=${state}`,
      );
      const tokenData = await tokenRes.json() as any;
      if (!tokenData.access_token) {
        console.error("Naver token error:", tokenData);
        return res.status(400).send(getErrorHtml("네이버 인증에 실패했습니다."));
      }

      const profileRes = await fetch("https://openapi.naver.com/v1/nid/me", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const profileData = await profileRes.json() as any;
      const profile = profileData.response || {};

      const naverId = profile.id;
      const email = profile.email || `naver_${naverId}@naver.local`;
      const name = profile.name || profile.nickname || "네이버 사용자";

      const user = await findOrCreateSocialUser("naver", naverId, email, name);
      req.session.userId = user.id;

      return res.send(getSuccessHtml());
    } catch (error) {
      console.error("Naver callback error:", error);
      return res.status(500).send(getErrorHtml("네이버 로그인 중 오류가 발생했습니다."));
    }
  });

  // ─── Google OAuth ───
  app.get("/api/auth/google", (req: Request, res: Response) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      return res.status(500).send(getErrorHtml("구글 로그인이 설정되지 않았습니다."));
    }
    const state = crypto.randomBytes(16).toString("hex");
    req.session.oauthState = state;
    const redirectUri = `${getBaseUrl(req)}/api/auth/google/callback`;
    const scope = encodeURIComponent("openid email profile");
    const url = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${scope}&state=${state}&access_type=offline&prompt=consent`;
    return res.redirect(url);
  });

  app.get("/api/auth/google/callback", async (req: Request, res: Response) => {
    try {
      const { code, state } = req.query;
      if (!code || state !== req.session.oauthState) {
        return res.status(400).send(getErrorHtml("잘못된 요청입니다."));
      }
      delete req.session.oauthState;

      const clientId = process.env.GOOGLE_CLIENT_ID!;
      const clientSecret = process.env.GOOGLE_CLIENT_SECRET!;
      const redirectUri = `${getBaseUrl(req)}/api/auth/google/callback`;

      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          code: code as string,
        }),
      });
      const tokenData = await tokenRes.json() as any;
      if (!tokenData.access_token) {
        console.error("Google token error:", tokenData);
        return res.status(400).send(getErrorHtml("구글 인증에 실패했습니다."));
      }

      const profileRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const profile = await profileRes.json() as any;

      const googleId = profile.id;
      const email = profile.email || `google_${googleId}@google.local`;
      const name = profile.name || "구글 사용자";

      const user = await findOrCreateSocialUser("google", googleId, email, name);
      req.session.userId = user.id;

      return res.send(getSuccessHtml());
    } catch (error) {
      console.error("Google callback error:", error);
      return res.status(500).send(getErrorHtml("구글 로그인 중 오류가 발생했습니다."));
    }
  });

  app.get("/api/trainers/recommended", async (req: Request, res: Response) => {
    try {
      const trainersWithMembers = await storage.getAllTrainersWithMembers();
      const safeTrainers = trainersWithMembers.map((t) => ({
        id: t.id,
        name: t.name,
        specialties: t.specialties || "",
        bio: t.bio || "",
        career: t.career || "",
        certifications: t.certifications || "",
        profilePhoto: t.profilePhoto || null,
        fullBodyPhoto: t.fullBodyPhoto || null,
        philosophy: t.philosophy || "",
        memberCount: t.memberCount,
      }));
      return res.json(safeTrainers);
    } catch (error) {
      console.error("Recommended trainers error:", error);
      return res.status(500).json({ message: "트레이너 목록 조회 실패" });
    }
  });

  // ─── Public Events ───
  app.get("/api/events/active", async (_req: Request, res: Response) => {
    try {
      const events = await storage.getAllActiveEvents();
      const sanitized = events.map((ev) => ({
        ...ev,
        imageUrl: ev.imageUrl ? `/api/events/${ev.id}/poster` : null,
      }));
      return res.json(sanitized);
    } catch (error) {
      console.error("Active events error:", error);
      return res.status(500).json({ message: "이벤트 조회 실패" });
    }
  });

  app.get("/api/events/:id/poster", async (req: Request, res: Response) => {
    try {
      const event = await storage.getTrainerEvent(req.params.id as string);
      if (!event || !event.imageUrl) {
        return res.status(404).json({ message: "이미지 없음" });
      }
      const match = event.imageUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        return res.status(400).json({ message: "잘못된 이미지 형식" });
      }
      const contentType = match[1];
      const buffer = Buffer.from(match[2], "base64");
      res.set("Content-Type", contentType);
      res.set("Cache-Control", "public, max-age=86400");
      return res.send(buffer);
    } catch (error) {
      console.error("Poster image error:", error);
      return res.status(500).json({ message: "이미지 조회 실패" });
    }
  });

  app.post("/api/events/:id/register", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    try {
      const event = await storage.getTrainerEvent(req.params.id as string);
      if (!event) return res.status(404).json({ message: "이벤트를 찾을 수 없습니다." });
      if (!event.isActive) return res.status(400).json({ message: "종료된 이벤트입니다." });
      if (event.maxParticipants && event.currentParticipants && event.currentParticipants >= event.maxParticipants) {
        return res.status(400).json({ message: "정원이 초과되었습니다." });
      }
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: "사용자를 찾을 수 없습니다." });

      const existing = await storage.getUserEventRegistrations(userId);
      if (existing.some((r) => r.eventId === req.params.id)) {
        return res.status(400).json({ message: "이미 등록된 이벤트입니다." });
      }

      const reg = await storage.createEventRegistration({
        eventId: req.params.id as string,
        userId: userId,
        userName: user.name,
        status: "registered",
      });
      return res.status(201).json(reg);
    } catch (error) {
      console.error("Event registration error:", error);
      return res.status(500).json({ message: "이벤트 등록 실패" });
    }
  });

  app.delete("/api/events/:id/register", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    try {
      await storage.cancelEventRegistration(req.params.id as string, userId);
      return res.json({ message: "등록이 취소되었습니다." });
    } catch (error) {
      console.error("Event cancel error:", error);
      return res.status(500).json({ message: "등록 취소 실패" });
    }
  });

  app.get("/api/events/my-registrations", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    try {
      const registrations = await storage.getUserEventRegistrations(userId);
      return res.json(registrations);
    } catch (error) {
      return res.status(500).json({ message: "등록 조회 실패" });
    }
  });

  // ─── Trainer Connect Requests (Member Side) ───
  app.post("/api/trainer/:id/connect-request", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    try {
      const trainerId = req.params.id as string;
      const { message } = req.body;
      const trainer = await storage.getTrainer(trainerId);
      if (!trainer || !trainer.approved) {
        return res.status(404).json({ message: "트레이너를 찾을 수 없습니다." });
      }
      const existing = await pool.query(
        "SELECT id, status FROM trainer_connect_requests WHERE trainer_id = $1 AND user_id = $2 AND status IN ('pending', 'accepted')",
        [trainerId, userId]
      );
      if (existing.rows.length > 0) {
        const status = existing.rows[0].status;
        if (status === "pending") {
          return res.status(400).json({ message: "이미 연결 요청을 보냈습니다." });
        }
        if (status === "accepted") {
          return res.status(400).json({ message: "이미 연결된 트레이너입니다." });
        }
      }
      const alreadyMember = await pool.query(
        "SELECT id FROM trainer_members WHERE trainer_id = $1 AND user_id = $2",
        [trainerId, userId]
      );
      if (alreadyMember.rows.length > 0) {
        return res.status(400).json({ message: "이미 연결된 트레이너입니다." });
      }
      const result = await pool.query(
        `INSERT INTO trainer_connect_requests (trainer_id, user_id, status, message)
         VALUES ($1, $2, 'pending', $3) RETURNING *`,
        [trainerId, userId, message || null]
      );
      return res.status(201).json(result.rows[0]);
    } catch (error) {
      console.error("Connect request error:", error);
      return res.status(500).json({ message: "연결 요청 실패" });
    }
  });

  app.get("/api/my-connect-requests", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    try {
      const result = await pool.query(
        `SELECT cr.id, cr.trainer_id, cr.status, cr.message, cr.created_at,
                t.name as trainer_name
         FROM trainer_connect_requests cr
         JOIN trainers t ON t.id = cr.trainer_id
         WHERE cr.user_id = $1
         ORDER BY cr.created_at DESC`,
        [userId]
      );
      return res.json(result.rows);
    } catch (error) {
      console.error("Get my connect requests error:", error);
      return res.status(500).json({ message: "연결 요청 조회 실패" });
    }
  });

  // ─── Workout Records ───
  app.get("/api/workout-records", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    try {
      const type = req.query.type as string;
      if (!type || !["pt_lesson", "personal_exercise", "condition_check"].includes(type)) {
        return res.status(400).json({ message: "유효한 type 파라미터가 필요합니다." });
      }
      const result = await pool.query(
        "SELECT id, record_type, data, created_at FROM workout_records WHERE user_id = $1 AND record_type = $2 ORDER BY created_at DESC",
        [userId, type]
      );
      return res.json(result.rows);
    } catch (error) {
      console.error("Get workout records error:", error);
      return res.status(500).json({ message: "운동 기록 조회 실패" });
    }
  });

  app.post("/api/workout-records", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    try {
      const { id, recordType, data, createdAt } = req.body;
      if (!id || !recordType || !data || createdAt === undefined) {
        return res.status(400).json({ message: "필수 필드가 누락되었습니다." });
      }
      await pool.query(
        `INSERT INTO workout_records (id, user_id, record_type, data, created_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET data = $4, updated_at = NOW()`,
        [id, userId, recordType, JSON.stringify(data), createdAt]
      );
      return res.status(201).json({ success: true });
    } catch (error) {
      console.error("Save workout record error:", error);
      return res.status(500).json({ message: "운동 기록 저장 실패" });
    }
  });

  app.delete("/api/workout-records/:id", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    try {
      await pool.query(
        "DELETE FROM workout_records WHERE id = $1 AND user_id = $2",
        [req.params.id, userId]
      );
      return res.json({ success: true });
    } catch (error) {
      console.error("Delete workout record error:", error);
      return res.status(500).json({ message: "운동 기록 삭제 실패" });
    }
  });

  app.post("/api/workout-records/sync", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    try {
      const { records } = req.body;
      if (!Array.isArray(records)) {
        return res.status(400).json({ message: "records 배열이 필요합니다." });
      }
      for (const record of records) {
        const { id, recordType, data, createdAt } = record;
        if (!id || !recordType || !data || createdAt === undefined) continue;
        await pool.query(
          `INSERT INTO workout_records (id, user_id, record_type, data, created_at)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (id) DO UPDATE SET data = $4, updated_at = NOW()`,
          [id, userId, recordType, JSON.stringify(data), createdAt]
        );
      }
      const result = await pool.query(
        "SELECT id, record_type, data, created_at FROM workout_records WHERE user_id = $1 ORDER BY created_at DESC",
        [userId]
      );
      return res.json(result.rows);
    } catch (error) {
      console.error("Sync workout records error:", error);
      return res.status(500).json({ message: "운동 기록 동기화 실패" });
    }
  });

  app.post("/api/routine-usage", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    try {
      const { routineId, routineType, routineName, duration } = req.body;
      const validTypes = ["standard", "trainer", "ai", "outdoor"];
      if (!routineId || !routineType || !routineName || !validTypes.includes(routineType)) {
        return res.status(400).json({ message: "필수 필드가 누락되었거나 유효하지 않습니다." });
      }

      let resolvedTrainerId: string | null = null;
      if (routineType === "trainer") {
        const trainerRoutine = await pool.query(
          `SELECT tr.trainer_id FROM trainer_routines tr
           JOIN trainer_members tm ON tm.trainer_id = tr.trainer_id AND tm.user_id = $2
           WHERE tr.id = $1`,
          [routineId, userId]
        );
        if (trainerRoutine.rows.length === 0) {
          return res.status(403).json({ message: "해당 트레이너 루틴에 대한 접근 권한이 없습니다." });
        }
        resolvedTrainerId = trainerRoutine.rows[0].trainer_id;
      }

      await pool.query(
        `INSERT INTO routine_usage_logs (user_id, routine_id, routine_type, trainer_id, routine_name, duration)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [userId, routineId, routineType, resolvedTrainerId, routineName, duration || null]
      );
      return res.status(201).json({ success: true });
    } catch (error) {
      console.error("Log routine usage error:", error);
      return res.status(500).json({ message: "루틴 사용 기록 실패" });
    }
  });

  app.get("/api/trainer/routines/for-user", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    try {
      const linked = await pool.query(
        `SELECT tm.trainer_id, t.name as trainer_name, t.specialties, t.philosophy
         FROM trainer_members tm
         JOIN trainers t ON t.id = tm.trainer_id
         WHERE tm.user_id = $1 AND t.approved = true`,
        [userId]
      );
      if (linked.rows.length === 0) {
        return res.json({ routines: [], trainer: null });
      }
      const trainer = linked.rows[0];
      const routines = await pool.query(
        `SELECT r.*, 
                COALESCE(u.usage_count, 0) as usage_count
         FROM trainer_routines r
         LEFT JOIN (
           SELECT routine_id, COUNT(*) as usage_count 
           FROM routine_usage_logs 
           WHERE routine_type = 'trainer' AND user_id = $2
           GROUP BY routine_id
         ) u ON u.routine_id = r.id
         WHERE r.trainer_id = $1
         ORDER BY r.created_at DESC`,
        [trainer.trainer_id, userId]
      );
      return res.json({
        trainer: {
          id: trainer.trainer_id,
          name: trainer.trainer_name,
          specialties: trainer.specialties,
          philosophy: trainer.philosophy,
        },
        routines: routines.rows,
      });
    } catch (error) {
      console.error("Get trainer routines for user error:", error);
      return res.status(500).json({ message: "트레이너 루틴 조회 실패" });
    }
  });

  app.post("/api/video-feedback", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const { exerciseName, memberMessage, frameBase64, feedbackType, aiAnalysis } = req.body;
      if (!exerciseName || !feedbackType) {
        return res.status(400).json({ message: "운동 이름과 피드백 유형이 필요합니다." });
      }
      const validTypes = ["trainer", "ai"];
      if (!validTypes.includes(feedbackType)) {
        return res.status(400).json({ message: "유효하지 않은 피드백 유형입니다." });
      }

      let trainerId: string | null = null;
      if (feedbackType === "trainer") {
        const linked = await pool.query(
          `SELECT tm.trainer_id FROM trainer_members tm
           JOIN trainers t ON t.id = tm.trainer_id
           WHERE tm.user_id = $1 AND t.approved = true LIMIT 1`,
          [userId]
        );
        if (linked.rows.length === 0) {
          return res.status(400).json({ message: "연결된 트레이너가 없습니다." });
        }
        trainerId = linked.rows[0].trainer_id;
      }

      const aiData = feedbackType === "ai" && aiAnalysis ? (typeof aiAnalysis === "string" ? aiAnalysis : JSON.stringify(aiAnalysis)) : null;
      const status = feedbackType === "ai" && aiData ? "completed" : "pending";

      const result = await pool.query(
        `INSERT INTO video_feedback_requests (user_id, trainer_id, exercise_name, member_message, frame_base64, feedback_type, ai_analysis, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [userId, trainerId, exerciseName, memberMessage || null, frameBase64 || null, feedbackType, aiData, status]
      );
      return res.status(201).json({ success: true, id: result.rows[0].id });
    } catch (error) {
      console.error("Video feedback request error:", error);
      return res.status(500).json({ message: "피드백 요청 실패" });
    }
  });

  app.get("/api/video-feedback/my-requests", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const result = await pool.query(
        `SELECT vfr.id, vfr.exercise_name, vfr.member_message, vfr.feedback_type,
                vfr.status, vfr.trainer_feedback, vfr.ai_analysis,
                vfr.created_at, vfr.reviewed_at, vfr.initiated_by, vfr.posture_score,
                t.name as trainer_name
         FROM video_feedback_requests vfr
         LEFT JOIN trainers t ON t.id = vfr.trainer_id
         WHERE vfr.user_id = $1
         ORDER BY vfr.created_at DESC LIMIT 50`,
        [userId]
      );
      return res.json(result.rows);
    } catch (error) {
      console.error("Get feedback requests error:", error);
      return res.status(500).json({ message: "피드백 요청 목록 조회 실패" });
    }
  });

  app.get("/api/video-feedback/:id/detail", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const result = await pool.query(
        `SELECT vfr.*, t.name as trainer_name
         FROM video_feedback_requests vfr
         LEFT JOIN trainers t ON t.id = vfr.trainer_id
         WHERE vfr.id = $1 AND vfr.user_id = $2`,
        [req.params.id, userId]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ message: "피드백을 찾을 수 없습니다." });
      }
      return res.json(result.rows[0]);
    } catch (error) {
      console.error("Get feedback detail error:", error);
      return res.status(500).json({ message: "피드백 상세 조회 실패" });
    }
  });

  app.get("/api/posture-tracking", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const { exerciseName } = req.query;
      let query = `SELECT pt.*, t.name as trainer_name
                    FROM posture_tracking pt
                    LEFT JOIN trainers t ON t.id = pt.trainer_id
                    WHERE pt.user_id = $1`;
      const params: any[] = [userId];
      if (exerciseName) {
        query += ` AND pt.exercise_name = $2`;
        params.push(exerciseName);
      }
      query += ` ORDER BY pt.recorded_at DESC`;
      const result = await pool.query(query, params);
      const exercises = await pool.query(
        `SELECT DISTINCT exercise_name, COUNT(*)::int as count, AVG(posture_score)::int as avg_score,
                MAX(posture_score) as best_score, MIN(posture_score) as first_score
         FROM posture_tracking WHERE user_id = $1
         GROUP BY exercise_name ORDER BY count DESC`,
        [userId]
      );
      return res.json({ records: result.rows, exercises: exercises.rows });
    } catch (error) {
      console.error("Posture tracking error:", error);
      return res.status(500).json({ message: "자세 추적 조회 실패" });
    }
  });

  app.post("/api/posture-tracking/ai-reanalysis", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req) || undefined;
    if (!userId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const { feedbackId } = req.body;
      if (!feedbackId) return res.status(400).json({ message: "피드백 ID가 필요합니다." });
      const fbResult = await pool.query(
        `SELECT * FROM video_feedback_requests WHERE id = $1 AND user_id = $2`,
        [feedbackId, userId]
      );
      if (fbResult.rows.length === 0) {
        return res.status(404).json({ message: "피드백을 찾을 수 없습니다." });
      }
      const fb = fbResult.rows[0];
      if (!fb.frame_base64) {
        return res.status(400).json({ message: "분석할 이미지가 없습니다." });
      }
      return res.json({ success: true, frameBase64: fb.frame_base64, exerciseName: fb.exercise_name, trainerFeedback: fb.trainer_feedback });
    } catch (error) {
      console.error("AI reanalysis error:", error);
      return res.status(500).json({ message: "AI 재분석 요청 실패" });
    }
  });

  app.get("/api/meal-records", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const { date } = req.query;
      let query = `SELECT id, user_id, meal_type, analysis_result, total_calories, protein, carbs, fat, fiber, sodium, meal_date, created_at FROM meal_records WHERE user_id = $1`;
      const params: any[] = [userId];
      if (date) {
        query += ` AND meal_date = $2`;
        params.push(date);
      }
      query += ` ORDER BY created_at DESC`;
      const result = await pool.query(query, params);
      return res.json(result.rows);
    } catch (error) {
      console.error("Get meal records error:", error);
      return res.status(500).json({ message: "식단 기록 조회 실패" });
    }
  });

  app.post("/api/meal-records", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const { mealType, analysisResult, totalCalories, protein, carbs, fat, fiber, sodium, mealDate } = req.body;
      if (!mealType || !mealDate) {
        return res.status(400).json({ message: "식사 유형과 날짜는 필수입니다." });
      }
      const result = await pool.query(
        `INSERT INTO meal_records (user_id, meal_type, analysis_result, total_calories, protein, carbs, fat, fiber, sodium, meal_date) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
        [userId, mealType, JSON.stringify(analysisResult || {}), totalCalories || 0, protein || 0, carbs || 0, fat || 0, fiber || 0, sodium || 0, mealDate]
      );
      return res.json({ success: true, record: result.rows[0] });
    } catch (error) {
      console.error("Save meal record error:", error);
      return res.status(500).json({ message: "식단 기록 저장 실패" });
    }
  });

  app.get("/api/meal-records/daily-summary", async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) return res.status(401).json({ message: "로그인이 필요합니다." });
    try {
      const date = (req.query.date as string) || new Date().toISOString().split("T")[0];
      const result = await pool.query(
        `SELECT COALESCE(SUM(total_calories), 0) as total_calories, COALESCE(SUM(protein), 0) as total_protein, COALESCE(SUM(carbs), 0) as total_carbs, COALESCE(SUM(fat), 0) as total_fat, COALESCE(SUM(fiber), 0) as total_fiber, COALESCE(SUM(sodium), 0) as total_sodium, COUNT(*) as meal_count FROM meal_records WHERE user_id = $1 AND meal_date = $2`,
        [userId, date]
      );
      const summary = result.rows[0];
      return res.json({
        date,
        totalCalories: parseInt(summary.total_calories),
        totalProtein: parseInt(summary.total_protein),
        totalCarbs: parseInt(summary.total_carbs),
        totalFat: parseInt(summary.total_fat),
        totalFiber: parseInt(summary.total_fiber),
        totalSodium: parseInt(summary.total_sodium),
        mealCount: parseInt(summary.meal_count),
      });
    } catch (error) {
      console.error("Daily summary error:", error);
      return res.status(500).json({ message: "일일 요약 조회 실패" });
    }
  });

  registerTrainerRoutes(app);
  registerAIRoutes(app);
  registerAdminRoutes(app);
  registerGeocodeRoutes(app);
  registerRecoveryRoutes(app);

  const httpServer = createServer(app);
  return httpServer;
}
