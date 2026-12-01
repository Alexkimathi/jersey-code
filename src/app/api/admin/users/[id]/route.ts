import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { adminUsers, adminPermissions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getAdminFromToken } from "@/lib/auth/admin";

async function verifySuperAdmin(token: string) {
  const admin = await getAdminFromToken(token);
  if (!admin || admin.role !== "super_admin") return null;
  return admin;
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const caller = await verifySuperAdmin(token);
  if (!caller) {
    return NextResponse.json(
      { error: "Only super admins can delete admin users" },
      { status: 403 }
    );
  }

  if (id === caller.id) {
    return NextResponse.json({ error: "Cannot delete your own account" }, { status: 400 });
  }

  // Delete permissions first (FK constraint), then the user
  await db.delete(adminPermissions).where(eq(adminPermissions.adminId, id));
  await db.delete(adminUsers).where(eq(adminUsers.id, id));

  return NextResponse.json({ success: true });
}
