import { NextRequest, NextResponse } from "next/server";
import { getAdminFromToken } from "@/lib/auth/admin";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const BUCKET = "product-images";

/**
 * Returns a Supabase signed upload URL so the browser can upload the video
 * file directly to Supabase Storage without routing the bytes through Vercel.
 */
export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { filename } = (await req.json()) as { filename: string };
  const ext = filename.split(".").pop()?.toLowerCase() ?? "mp4";
  const allowed = ["mp4", "webm", "mov", "ogg"];
  if (!allowed.includes(ext)) {
    return NextResponse.json({ error: "Unsupported video format" }, { status: 400 });
  }

  const path = `banners/hero.${ext}`;

  // Ask Supabase for a signed upload URL
  const res = await fetch(
    `${SUPABASE_URL}/storage/v1/object/sign/upload/${BUCKET}/${path}`,
    {
      method: "POST",
      headers: {
        apikey: SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ upsert: true }),
    },
  );

  if (!res.ok) {
    const text = await res.text();
    console.error("Failed to create signed upload URL:", text);
    return NextResponse.json({ error: "Could not generate upload URL." }, { status: 500 });
  }

  const data = (await res.json()) as { url: string };
  // data.url is a relative path like /storage/v1/object/upload/sign/...?token=...
  const uploadUrl = `${SUPABASE_URL}${data.url}`;
  const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`;

  return NextResponse.json({ uploadUrl, publicUrl });
}
