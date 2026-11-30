import type { Pool } from "pg";
import { cleanupTestAccounts } from "./test-cleanup";

/**
 * Scheduled removal of throwaway accounts left behind by automated test /
 * verification runs, so they never accumulate in production.
 *
 * - Runs automatically once per day at CLEANUP_HOUR_UTC (default 18:00 UTC =
 *   03:00 KST) when enabled.
 * - Enabled when NODE_ENV === "production", or forced on/off with
 *   TEST_CLEANUP_SCHEDULE=on|off.
 * - Manual trigger stays available via `npm run db:cleanup-test`
 *   (scripts/cleanup-test-accounts.ts).
 */

const DEFAULT_CLEANUP_HOUR_UTC = 18; // 03:00 KST

let timer: ReturnType<typeof setTimeout> | null = null;

export async function runScheduledCleanup(pool: Pool): Promise<void> {
  const startedAt = Date.now();
  try {
    const result = await cleanupTestAccounts(pool);
    const related = Object.entries(result.relatedRows)
      .map(([table, count]) => `${table}=${count}`)
      .join(", ");
    console.log(
      `[test-cleanup] Deleted ${result.deletedUsers} test account(s) in ${Date.now() - startedAt}ms` +
        (result.emails.length ? ` (${result.emails.join(", ")})` : "") +
        (related ? ` | related rows: ${related}` : ""),
    );
  } catch (err) {
    console.error("[test-cleanup] Scheduled cleanup failed:", err);
  }
}

function msUntilNextRun(hourUtc: number): number {
  const now = new Date();
  const next = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    hourUtc, 0, 0, 0,
  ));
  if (next.getTime() <= now.getTime()) {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  return next.getTime() - now.getTime();
}

export function startTestCleanupScheduler(pool: Pool): void {
  const override = (process.env.TEST_CLEANUP_SCHEDULE || "").toLowerCase();
  const enabled =
    override === "on" ||
    (override !== "off" && process.env.NODE_ENV === "production");

  if (!enabled) {
    console.log("[test-cleanup] Scheduler disabled (enable with NODE_ENV=production or TEST_CLEANUP_SCHEDULE=on)");
    return;
  }
  if (timer) return; // already scheduled

  const hourUtc = Number.isInteger(Number(process.env.CLEANUP_HOUR_UTC))
    ? Number(process.env.CLEANUP_HOUR_UTC)
    : DEFAULT_CLEANUP_HOUR_UTC;

  const scheduleNext = () => {
    const delay = msUntilNextRun(hourUtc);
    console.log(
      `[test-cleanup] Next scheduled run in ${Math.round(delay / 60000)} min (daily at ${String(hourUtc).padStart(2, "0")}:00 UTC)`,
    );
    timer = setTimeout(async () => {
      await runScheduledCleanup(pool);
      scheduleNext();
    }, delay);
    (timer as unknown as { unref?: () => void }).unref?.();
  };

  scheduleNext();
}
