/**
 * ONE-TIME SETUP ROUTE — DELETE AFTER USE
 * Creates / updates the super_admin account in the production database.
 * Protected by a hardcoded one-time secret.
 */
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { adminUsers } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { eq } from "drizzle-orm";

const SETUP_SECRET = "jersey-setup-xK9mP2";

export async function POST(req: NextRequest) {
  const secret = req.headers.get("x-setup-secret");
  if (secret !== SETUP_SECRET) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const email = "admin@jerseystore.com";
  const password = "Amdmin1234";
  const role = "super_admin" as const;

  const passwordHash = await hashPassword(password);

  const existing = await db
    .select({ id: adminUsers.id })
    .from(adminUsers)
    .where(eq(adminUsers.email, email))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(adminUsers)
      .set({ passwordHash, role })
      .where(eq(adminUsers.email, email));
    return NextResponse.json({ status: "updated", email });
  }

  await db.insert(adminUsers).values({ email, passwordHash, role });
  return NextResponse.json({ status: "created", email });
}
