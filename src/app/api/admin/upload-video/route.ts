import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { banners } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { uploadToSupabase } from "@/lib/supabase-storage";

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const ext = req.headers.get("x-filename")?.split(".").pop()?.toLowerCase() ?? "mp4";
  const allowed = ["mp4", "webm", "mov", "ogg"];
  if (!allowed.includes(ext)) {
    return NextResponse.json({ error: "Unsupported video format" }, { status: 400 });
  }

  const contentType = req.headers.get("content-type") ?? "video/mp4";

  if (!req.body) {
    return NextResponse.json({ error: "No file body received" }, { status: 400 });
  }

  let videoUrl: string;
  try {
    const chunks: Uint8Array[] = [];
    for await (const chunk of req.body as unknown as AsyncIterable<Uint8Array>) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);
    const blob = new Blob([buffer], { type: contentType });
    videoUrl = await uploadToSupabase(`banners/hero.${ext}`, blob, contentType);
  } catch (err) {
    console.error("Video upload failed:", err);
    return NextResponse.json({ error: "Upload to storage failed." }, { status: 500 });
  }

  // Save URL to DB using Drizzle
  const [existing] = await db
    .select({ id: banners.id })
    .from(banners)
    .where(eq(banners.position, "background"))
    .limit(1);

  if (existing) {
    await db.update(banners).set({ videoUrl }).where(eq(banners.id, existing.id));
  } else {
    await db.insert(banners).values({
      title: "Background Video",
      imageUrl: "",
      videoUrl,
      position: "background",
      isActive: true,
      sortOrder: 0,
    });
  }

  revalidatePath('/', 'layout');
  return NextResponse.json({ url: videoUrl });
}
