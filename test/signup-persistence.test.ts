/**
 * Integration tests for task: "Make sure new-user signup actually saves the account".
 *
 * Runs against the real dev backend (http://localhost:5000, `npm run server:dev`)
 * and the dev database. Verifies that:
 *  1. POST /api/auth/register persists the user row and login works afterwards.
 *  2. POST /api/test/cleanup deletes ONLY accounts matching the test-email
 *     patterns, leaves real-looking accounts intact, and honestly reports
 *     exactly which accounts it deleted.
 *
 * Run with:
 *   npm run test:signup
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

const BASE = process.env.TEST_BASE_URL || 'http://localhost:5000';
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

const suffix = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const realEmail = `signup_check_${suffix}@gmail.com`;
const testEmail = `signup_check_${suffix}@e2e.test`;
const PASSWORD = 'secret123';

async function post(path: string, body?: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, json: (await res.json()) as any };
}

before(async () => {
  // Fail fast with a clear message if the backend is not running.
  await fetch(`${BASE}/api/auth/me`).catch(() => {
    throw new Error(`Backend not reachable at ${BASE} — start it with \`npm run server:dev\``);
  });
});

after(async () => {
  await pool.query('DELETE FROM users WHERE email = ANY($1)', [[realEmail, testEmail]]);
  await pool.end();
});

describe('signup persistence', () => {
  it('register persists the user row and login works', async () => {
    const reg = await post('/api/auth/register', {
      email: realEmail,
      password: PASSWORD,
      name: 'Signup Check',
    });
    assert.equal(reg.status, 201, `register should return 201, got ${reg.status}`);
    assert.equal(reg.json.email, realEmail);

    const row = await pool.query('SELECT id, email FROM users WHERE email = $1', [realEmail]);
    assert.equal(row.rowCount, 1, 'user row must exist in the database after signup');
    assert.equal(row.rows[0].id, reg.json.id);

    const login = await post('/api/auth/login', { email: realEmail, password: PASSWORD });
    assert.equal(login.status, 200, 'login must succeed right after signup');
    assert.equal(login.json.id, reg.json.id);
  });

  it('register never returns success without persisting', async () => {
    // Duplicate email must be an honest 409, not a silent success.
    const dup = await post('/api/auth/register', {
      email: realEmail,
      password: PASSWORD,
      name: 'Dup',
    });
    assert.equal(dup.status, 409);
  });
});

describe('test-account cleanup safety', () => {
  it('deletes only test-pattern emails and reports them honestly', async () => {
    const reg = await post('/api/auth/register', {
      email: testEmail,
      password: PASSWORD,
      name: 'E2E Throwaway',
    });
    assert.equal(reg.status, 201);

    const cleanup = await post('/api/test/cleanup');
    assert.equal(cleanup.status, 200);
    assert.ok(
      cleanup.json.emails.includes(testEmail),
      'cleanup must report the test account it deleted',
    );
    assert.ok(
      !cleanup.json.emails.includes(realEmail),
      'cleanup must not touch real-looking accounts',
    );
    assert.equal(
      cleanup.json.deletedUsers,
      cleanup.json.emails.length,
      'reported deleted count must match the reported email list',
    );

    const gone = await pool.query('SELECT 1 FROM users WHERE email = $1', [testEmail]);
    assert.equal(gone.rowCount, 0, 'test account must be gone after cleanup');
    const kept = await pool.query('SELECT 1 FROM users WHERE email = $1', [realEmail]);
    assert.equal(kept.rowCount, 1, 'real account must survive cleanup');

    // A deleted test account must fail login honestly (401), not half-work.
    const login = await post('/api/auth/login', { email: testEmail, password: PASSWORD });
    assert.equal(login.status, 401);
  });
});
