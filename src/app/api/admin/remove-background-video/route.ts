import { NextRequest, NextResponse } from "next/server";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { banners } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await db.update(banners).set({ videoUrl: null }).where(eq(banners.position, "background"));

  return NextResponse.json({ ok: true });
}
