import jwt from "jsonwebtoken";
import crypto from "crypto";
import type { Request } from "express";
import { pool } from "./db";

const configuredJwtSecret = process.env.JWT_SECRET;
if (!configuredJwtSecret) throw new Error("JWT_SECRET must be set");
const JWT_SECRET = configuredJwtSecret;
const JWT_EXPIRY = "7d";
const REFRESH_TOKEN_EXPIRY = "30d";

export type JwtUserPayload = { userId: string; type: "user" };
export type JwtTrainerPayload = { trainerId: string; type: "trainer" };
export type JwtPayload = JwtUserPayload | JwtTrainerPayload;

export function generateToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRY });
}

export function verifyToken(token: string): JwtPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
    return decoded;
  } catch {
    return null;
  }
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateRefreshToken(payload: JwtPayload): string {
  return jwt.sign({ ...payload, tokenType: "refresh" }, JWT_SECRET, { expiresIn: REFRESH_TOKEN_EXPIRY });
}

export function verifyRefreshToken(token: string): (JwtPayload & { tokenType: string }) | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload & { tokenType: string };
    if (decoded.tokenType !== "refresh") return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function storeRefreshToken(token: string, userId?: string, trainerId?: string): Promise<void> {
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await pool.query(
    `INSERT INTO refresh_tokens (token_hash, user_id, trainer_id, expires_at) VALUES ($1, $2, $3, $4)`,
    [tokenHash, userId || null, trainerId || null, expiresAt]
  );
}

export async function validateRefreshToken(token: string): Promise<boolean> {
  const tokenHash = hashToken(token);
  const result = await pool.query(
    `SELECT id FROM refresh_tokens WHERE token_hash = $1 AND revoked = false AND expires_at > NOW()`,
    [tokenHash]
  );
  return result.rows.length > 0;
}

export async function revokeRefreshToken(token: string): Promise<void> {
  const tokenHash = hashToken(token);
  await pool.query(
    `UPDATE refresh_tokens SET revoked = true WHERE token_hash = $1`,
    [tokenHash]
  );
}

export async function revokeAllUserTokens(userId: string): Promise<void> {
  await pool.query(
    `UPDATE refresh_tokens SET revoked = true WHERE user_id = $1 AND revoked = false`,
    [userId]
  );
}

export async function revokeAllTrainerTokens(trainerId: string): Promise<void> {
  await pool.query(
    `UPDATE refresh_tokens SET revoked = true WHERE trainer_id = $1 AND revoked = false`,
    [trainerId]
  );
}

export function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }
  return null;
}

export function getUserIdFromRequest(req: Request): string | null {
  const token = extractToken(req);
  if (token) {
    const payload = verifyToken(token);
    if (payload && "userId" in payload && payload.type === "user") {
      return payload.userId;
    }
  }
  return req.session?.userId || null;
}

export function getTrainerIdFromRequest(req: Request): string | null {
  const token = extractToken(req);
  if (token) {
    const payload = verifyToken(token);
    if (payload && "trainerId" in payload && payload.type === "trainer") {
      return payload.trainerId;
    }
  }
  return (req.session as any)?.trainerId || null;
}
