import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { del } from "@vercel/blob";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { banners } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { deleteFromSupabase } from "@/lib/supabase-storage";

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  // Fetch current video URL before nulling so we can delete the blob
  const [row] = await db
    .select({ videoUrl: banners.videoUrl })
    .from(banners)
    .where(eq(banners.position, "background"))
    .limit(1);

  await db.update(banners).set({ videoUrl: null }).where(eq(banners.position, "background"));

  revalidatePath('/', 'layout');

  if (row?.videoUrl) {
    if (row.videoUrl.includes("blob.vercel-storage.com")) {
      await del(row.videoUrl).catch(err => console.warn("Could not delete video blob:", err));
    } else {
      await deleteFromSupabase([row.videoUrl]);
    }
  }

  return NextResponse.json({ ok: true });
}
