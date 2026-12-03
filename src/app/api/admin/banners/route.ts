import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { banners } from "@/lib/db/schema";

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let body: {
    title?: string;
    subtitle?: string;
    image_url?: string;
    video_url?: string;
    position?: string;
    sort_order?: number;
    is_active?: boolean;
    starts_at?: string | null;
    ends_at?: string | null;
  };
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
    subtitle: body.subtitle || null,
    imageUrl: body.image_url || "",
    videoUrl: body.video_url || null,
    position: body.position || "hero",
    sortOrder: body.sort_order ?? 0,
    isActive: body.is_active ?? true,
    startsAt: body.starts_at ? new Date(body.starts_at) : null,
    endsAt: body.ends_at ? new Date(body.ends_at) : null,
  });

  revalidatePath('/', 'layout');
  return NextResponse.json({ success: true });
}
