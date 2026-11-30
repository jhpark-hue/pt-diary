/**
 * Mock for server/jwt.ts used by server-side integration tests.
 * The /api/ai/outdoor-plan route does not check auth, but jwt is imported
 * at the module level so it must resolve cleanly.
 */
export function getUserIdFromRequest() {
  return null;
}
export function generateToken() {
  return "mock-token";
}
export function generateRefreshToken() {
  return "mock-refresh-token";
}
export function verifyRefreshToken() {
  return null;
}
export function storeRefreshToken() {}
export function validateRefreshToken() {
  return false;
}
export function revokeRefreshToken() {}
export function revokeAllUserTokens() {}
