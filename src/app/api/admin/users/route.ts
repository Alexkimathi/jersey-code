import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { adminUsers, adminPermissions } from "@/lib/db/schema";
import { eq, inArray, desc } from "drizzle-orm";
import { getAdminFromToken } from "@/lib/auth/admin";
import { hashPassword } from "@/lib/auth/password";

async function verifySuperAdmin(token: string) {
  const admin = await getAdminFromToken(token);
  if (!admin || admin.role !== "super_admin") return null;
  return admin;
}

export async function GET(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const users = await db
    .select()
    .from(adminUsers)
    .orderBy(desc(adminUsers.createdAt));

  const adminRoleIds = users.filter((u) => u.role === "admin").map((u) => u.id);

  let permsMap: Record<string, typeof adminPermissions.$inferSelect> = {};
  if (adminRoleIds.length > 0) {
    const perms = await db
      .select()
      .from(adminPermissions)
      .where(inArray(adminPermissions.adminId, adminRoleIds));
    permsMap = Object.fromEntries(perms.map((p) => [p.adminId, p]));
  }

  const result = users.map((u) => ({
    id: u.id,
    email: u.email,
    role: u.role,
    full_name: u.fullName,
    created_by: u.createdBy,
    created_at: u.createdAt,
    permissions: u.role === "admin" ? (permsMap[u.id] ?? null) : undefined,
  }));

  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const caller = await verifySuperAdmin(token);
  if (!caller) {
    return NextResponse.json(
      { error: "Only super admins can create admin users" },
      { status: 403 }
    );
  }

  let body: {
    email: string;
    password: string;
    full_name?: string;
    role: string;
    can_create?: boolean;
    can_edit?: boolean;
    can_hide?: boolean;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { email, password, full_name, role, can_create, can_edit, can_hide } = body;

  if (!email || !password) {
    return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
  }
  if (!["admin", "super_admin"].includes(role)) {
    return NextResponse.json({ error: "Invalid role" }, { status: 400 });
  }

  const passwordHash = await hashPassword(password);

  const [newUser] = await db
    .insert(adminUsers)
    .values({
      email: email.toLowerCase().trim(),
      passwordHash,
      role: role as "admin" | "super_admin",
      fullName: full_name?.trim() || null,
      createdBy: caller.id,
    })
    .returning({ id: adminUsers.id });

  if (!newUser) {
    return NextResponse.json({ error: "Failed to create admin user" }, { status: 500 });
  }

  if (role === "admin") {
    await db.insert(adminPermissions).values({
      adminId: newUser.id,
      canCreate: can_create ?? false,
      canEdit: can_edit ?? false,
      canHide: can_hide ?? false,
    });
  }

  return NextResponse.json({ success: true, id: newUser.id });
}
