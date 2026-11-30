/**
 * Mock for server/db.ts used by server-side integration tests.
 * Provides a no-op pool so logAiUsage() can call pool.query() without
 * a real database connection.
 */
export const pool = {
  query: async () => ({ rows: [] }),
};
