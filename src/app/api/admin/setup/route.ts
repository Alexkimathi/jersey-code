/**
 * ONE-TIME DIAGNOSTIC — DELETE AFTER USE
 */
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { adminUsers } from "@/lib/db/schema";
import { verifyPassword, hashPassword } from "@/lib/auth/password";
import { eq } from "drizzle-orm";

const SETUP_SECRET = "jersey-setup-xK9mP2";

export async function POST(req: NextRequest) {
  const secret = req.headers.get("x-setup-secret");
  if (secret !== SETUP_SECRET) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const email = "admin@jerseystore.com";
  const password = "Amdmin1234";

  // Fetch the admin row
  const rows = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.email, email))
    .limit(1);

  if (rows.length === 0) {
    // Not found — insert fresh
    const passwordHash = await hashPassword(password);
    await db.insert(adminUsers).values({ email, passwordHash, role: "super_admin" });
    return NextResponse.json({ status: "inserted_fresh", email });
  }

  const admin = rows[0];
  const hashPreview = admin.passwordHash?.slice(0, 10) + "…";
  const isValid = await verifyPassword(password, admin.passwordHash);

  if (!isValid) {
    // Hash doesn't match — force reset
    const passwordHash = await hashPassword(password);
    await db.update(adminUsers).set({ passwordHash }).where(eq(adminUsers.email, email));
    return NextResponse.json({ status: "hash_mismatch_reset", email, old_hash_preview: hashPreview, role: admin.role });
  }

  return NextResponse.json({ status: "credentials_ok", email, role: admin.role });
}
