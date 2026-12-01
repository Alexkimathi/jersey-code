/**
 * One-time script: hash ADMIN_INITIAL_PASSWORD and update all existing
 * admin_users rows in Neon that have no password_hash yet.
 *
 * Usage:
 *   DATABASE_URL=... ADMIN_INITIAL_PASSWORD=... npx tsx scripts/set-admin-passwords.ts
 */
import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";

async function main() {
  const url = process.env.DATABASE_URL;
  const plainPassword = process.env.ADMIN_INITIAL_PASSWORD;

  if (!url) throw new Error("DATABASE_URL is required");
  if (!plainPassword) throw new Error("ADMIN_INITIAL_PASSWORD is required");

  const sql = neon(url);
  const hash = await bcrypt.hash(plainPassword, 10);

  // Update all rows where password_hash is empty / null
  const result = await sql`
    UPDATE admin_users
    SET password_hash = ${hash}
    WHERE password_hash IS NULL OR password_hash = ''
    RETURNING id, email, role
  `;

  console.log(`Updated ${result.length} admin user(s):`);
  for (const row of result) {
    console.log(`  ${row.email} (${row.role}) — ${row.id}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
