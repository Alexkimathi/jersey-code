import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { getAdminFromToken } from "@/lib/auth/admin";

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
    const blob = await put(`banners/${Date.now()}.${ext}`, req.body, {
      access: "public",
      contentType: req.headers.get("content-type") ?? "video/mp4",
      allowOverwrite: true,
    });
    return NextResponse.json({ url: blob.url });
  } catch (err) {
    console.error("Banner video upload failed:", err);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}
