import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { adminUsers, adminPermissions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { verifyPassword } from "@/lib/auth/password";
import { signAdminToken } from "@/lib/auth/jwt";

// In-memory rate limiter — resets on server restart.
const attempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    req.headers.get("x-real-ip") ??
    "unknown";

  const now = Date.now();
  const entry = attempts.get(ip);

  if (entry && now < entry.resetAt && entry.count >= MAX_ATTEMPTS) {
    const minutesLeft = Math.ceil((entry.resetAt - now) / 60_000);
    return NextResponse.json(
      {
        error: `Too many login attempts. Try again in ${minutesLeft} minute${
          minutesLeft !== 1 ? "s" : ""
        }.`,
      },
      { status: 429 }
    );
  }

  let email: string, password: string;
  try {
    const body = await req.json();
    email = body.email;
    password = body.password;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!email || !password) {
    return NextResponse.json(
      { error: "Email and password are required" },
      { status: 400 }
    );
  }

  // Look up admin by email
  const [admin] = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.email, email.toLowerCase().trim()))
    .limit(1);

  const isValid = admin ? await verifyPassword(password, admin.passwordHash) : false;

  if (!admin || !isValid) {
    const current = attempts.get(ip) ?? { count: 0, resetAt: now + WINDOW_MS };
    const resetAt = now >= current.resetAt ? now + WINDOW_MS : current.resetAt;
    attempts.set(ip, { count: current.count + 1, resetAt });

    const remaining = MAX_ATTEMPTS - (current.count + 1);
    const message =
      remaining > 0
        ? `Invalid email or password. ${remaining} attempt${remaining !== 1 ? "s" : ""} remaining.`
        : "Invalid email or password.";

    return NextResponse.json({ error: message }, { status: 401 });
  }

  attempts.delete(ip);

  // Load permissions for regular admin role
  let permissions = null;
  if (admin.role === "admin") {
    const [perms] = await db
      .select()
      .from(adminPermissions)
      .where(eq(adminPermissions.adminId, admin.id))
      .limit(1);
    if (perms) {
      permissions = {
        can_create: perms.canCreate,
        can_edit: perms.canEdit,
        can_hide: perms.canHide,
      };
    }
  }

  const access_token = await signAdminToken({
    id: admin.id,
    email: admin.email,
    role: admin.role,
    permissions,
  });

  return NextResponse.json({ access_token });
}
