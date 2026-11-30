import type { Pool } from "pg";

/**
 * Cleanup for throwaway accounts created by automated test / verification runs.
 *
 * Any account whose email matches TEST_EMAIL_PATTERNS is considered a test
 * account. Automated flows should register accounts using one of these
 * patterns (preferred: anything at the @e2e.test domain) so they can be
 * removed by this cleanup.
 */
export const TEST_EMAIL_PATTERNS = ["%@e2e.test"];

// Tables holding rows owned by a user, keyed by their user-id column.
const USER_OWNED_TABLES: Array<{ table: string; column: string }> = [
  { table: "refresh_tokens", column: "user_id" },
  { table: "workout_records", column: "user_id" },
  { table: "member_payments", column: "user_id" },
  { table: "analysis_records", column: "user_id" },
  { table: "event_registrations", column: "user_id" },
  { table: "routine_usage_logs", column: "user_id" },
  { table: "video_feedback_requests", column: "user_id" },
  { table: "posture_tracking", column: "user_id" },
  { table: "trainer_connect_requests", column: "user_id" },
  { table: "data_analytics_logs", column: "user_id" },
  { table: "meal_records", column: "user_id" },
  { table: "ai_usage_logs", column: "user_id" },
  { table: "trainer_members", column: "user_id" },
  { table: "trainer_pt_lessons", column: "member_id" },
  { table: "trainer_diet_notes", column: "member_id" },
  { table: "trainer_schedules", column: "member_id" },
];

export interface CleanupResult {
  deletedUsers: number;
  emails: string[];
  relatedRows: Record<string, number>;
}

export async function cleanupTestAccounts(pool: Pool): Promise<CleanupResult> {
  const whereClause = TEST_EMAIL_PATTERNS.map((_, i) => `email ILIKE $${i + 1}`).join(" OR ");
  const found = await pool.query(
    `SELECT id, email FROM users WHERE ${whereClause}`,
    TEST_EMAIL_PATTERNS,
  );

  const result: CleanupResult = {
    deletedUsers: 0,
    emails: found.rows.map((r: { email: string }) => r.email),
    relatedRows: {},
  };

  if (found.rows.length === 0) return result;

  const ids = found.rows.map((r: { id: string }) => r.id);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const { table, column } of USER_OWNED_TABLES) {
      const del = await client.query(
        `DELETE FROM ${table} WHERE ${column} = ANY($1)`,
        [ids],
      );
      if (del.rowCount) result.relatedRows[table] = del.rowCount;
    }
    const delUsers = await client.query(`DELETE FROM users WHERE id = ANY($1)`, [ids]);
    result.deletedUsers = delUsers.rowCount ?? 0;
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  return result;
}
