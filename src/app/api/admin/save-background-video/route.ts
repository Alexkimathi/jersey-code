import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { banners } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [row] = await db
    .select({ videoUrl: banners.videoUrl })
    .from(banners)
    .where(eq(banners.position, "background"))
    .limit(1);

  return NextResponse.json({ videoUrl: row?.videoUrl ?? null });
}

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { url } = await req.json() as { url: string };
  if (!url) return NextResponse.json({ error: "No URL provided" }, { status: 400 });

  const [existing] = await db
    .select({ id: banners.id })
    .from(banners)
    .where(eq(banners.position, "background"))
    .limit(1);

  if (existing) {
    await db.update(banners).set({ videoUrl: url }).where(eq(banners.id, existing.id));
  } else {
    await db.insert(banners).values({
      title: "Background Video",
      imageUrl: "",
      videoUrl: url,
      position: "background",
      isActive: true,
      sortOrder: 0,
    });
  }

  revalidatePath('/', 'layout');
  return NextResponse.json({ ok: true });
}
