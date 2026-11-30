/**
 * Mock for server/storage.ts used by server-side integration tests.
 * The /api/ai/outdoor-plan route does not call storage directly, but the
 * module is imported at the top of ai-routes.ts so it must resolve cleanly.
 */
export const storage = {};
