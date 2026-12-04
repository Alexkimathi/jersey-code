import { NextRequest, NextResponse } from "next/server";
import { getAdminFromToken } from "@/lib/auth/admin";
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

  if (!req.body) {
    return NextResponse.json({ error: "No file body received" }, { status: 400 });
  }

  try {
    const contentType = req.headers.get("content-type") ?? "video/mp4";
    const chunks: Uint8Array[] = [];
    for await (const chunk of req.body as unknown as AsyncIterable<Uint8Array>) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);
    const blob = new Blob([buffer], { type: contentType });
    const url = await uploadToSupabase(`banners/${Date.now()}.${ext}`, blob, contentType);
    return NextResponse.json({ url });
  } catch (err) {
    console.error("Banner video upload failed:", err);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}
