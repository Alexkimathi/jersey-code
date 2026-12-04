import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { del } from "@vercel/blob";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { banners } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { deleteFromSupabase } from "@/lib/supabase-storage";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const [row] = await db.select().from(banners).where(eq(banners.id, id)).limit(1);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({
    id: row.id,
    title: row.title,
    subtitle: row.subtitle ?? "",
    image_url: row.imageUrl,
    video_url: row.videoUrl ?? "",
    position: row.position,
    sort_order: row.sortOrder,
    is_active: row.isActive,
    starts_at: row.startsAt?.toISOString().slice(0, 16) ?? "",
    ends_at: row.endsAt?.toISOString().slice(0, 16) ?? "",
  });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;

  let body: {
    title?: string;
    subtitle?: string;
    image_url?: string;
    video_url?: string;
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

  await db
    .update(banners)
    .set({
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.subtitle !== undefined ? { subtitle: body.subtitle || null } : {}),
      ...(body.image_url !== undefined ? { imageUrl: body.image_url } : {}),
      ...(body.video_url !== undefined ? { videoUrl: body.video_url || null } : {}),
      ...(body.sort_order !== undefined ? { sortOrder: body.sort_order } : {}),
      ...(body.is_active !== undefined ? { isActive: body.is_active } : {}),
      ...(body.starts_at !== undefined ? { startsAt: body.starts_at ? new Date(body.starts_at) : null } : {}),
      ...(body.ends_at !== undefined ? { endsAt: body.ends_at ? new Date(body.ends_at) : null } : {}),
    })
    .where(eq(banners.id, id));

  revalidatePath('/', 'layout');
  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;

  // Fetch banner before deletion to capture blob URLs
  const [row] = await db.select().from(banners).where(eq(banners.id, id)).limit(1);

  await db.delete(banners).where(eq(banners.id, id));
  revalidatePath('/', 'layout');

  // Delete associated storage files after DB deletion
  if (row) {
    const urls = [row.imageUrl, row.videoUrl ?? null].filter((u): u is string => typeof u === "string");
    const blobUrls = urls.filter(u => u.includes("blob.vercel-storage.com"));
    const supabaseUrls = urls.filter(u => u.includes("supabase.co"));
    if (blobUrls.length > 0) {
      await del(blobUrls).catch(err => console.warn("Could not delete banner blobs:", err));
    }
    if (supabaseUrls.length > 0) {
      await deleteFromSupabase(supabaseUrls);
    }
  }

  return NextResponse.json({ success: true });
}
