import { NextRequest, NextResponse } from "next/server";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { banners } from "@/lib/db/schema";
import { eq, asc } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const rows = await db
    .select({ id: banners.id, title: banners.title, isActive: banners.isActive, sortOrder: banners.sortOrder })
    .from(banners)
    .where(eq(banners.position, "marquee"))
    .orderBy(asc(banners.sortOrder));

  return NextResponse.json(
    rows.map((r) => ({ id: r.id, title: r.title, is_active: r.isActive, sort_order: r.sortOrder }))
  );
}

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let body: { title?: string; sort_order?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!body.title?.trim()) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  await db.insert(banners).values({
    title: body.title.trim(),
    imageUrl: "",
    position: "marquee",
    isActive: true,
    sortOrder: body.sort_order ?? 0,
  });

  return NextResponse.json({ success: true });
}
