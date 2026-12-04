/**
 * One-off script: upsert a super_admin account.
 * Usage: node --env-file=.env.production scripts/upsert-admin.mjs
 */
import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";

const email = "admin@jerseystore.com";
const password = "Amdmin1234";
const role = "super_admin";

const sql = neon(process.env.DATABASE_URL);

const hash = await bcrypt.hash(password, 10);

const result = await sql`
  INSERT INTO admin_users (id, email, password_hash, role, created_at)
  VALUES (gen_random_uuid(), ${email}, ${hash}, ${role}, now())
  ON CONFLICT (email)
  DO UPDATE SET password_hash = ${hash}, role = ${role}
  RETURNING id, email, role
`;

console.log("Done:", result[0]);
