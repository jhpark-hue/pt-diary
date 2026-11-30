// Removes throwaway accounts left behind by automated test runs.
// Usage: npm run db:cleanup-test
import pg from "pg";
import { cleanupTestAccounts, TEST_EMAIL_PATTERNS } from "../server/test-cleanup";

async function main() {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  try {
    console.log("Cleaning up test accounts matching:", TEST_EMAIL_PATTERNS.join(", "));
    const result = await cleanupTestAccounts(pool);
    console.log(`Deleted ${result.deletedUsers} test account(s).`);
    if (result.emails.length) console.log("Emails:", result.emails.join(", "));
    for (const [table, count] of Object.entries(result.relatedRows)) {
      console.log(`  - ${table}: ${count} row(s) removed`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Cleanup failed:", err);
  process.exit(1);
});
