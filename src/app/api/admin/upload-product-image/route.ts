import { NextRequest, NextResponse } from "next/server";
import { put, del } from "@vercel/blob";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("file") as File | null;
  const slot = (formData.get("slot") as string | null) ?? "image";
  const productId = (formData.get("productId") as string | null) ?? "draft";

  if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
  const allowed = ["jpg", "jpeg", "png", "webp", "gif", "avif"];
  if (!allowed.includes(ext)) {
    return NextResponse.json({ error: "Unsupported image format" }, { status: 400 });
  }

  // Delete the old blob before uploading the replacement
  if (productId !== "draft") {
    try {
      const [existing] = await db.select().from(products).where(eq(products.id, productId)).limit(1);
      if (existing) {
        const slotUrlMap: Record<string, string | null | undefined> = {
          image: existing.imageUrl,
          back: existing.backImageUrl,
          side: existing.sideImageUrl,
          badge: existing.badgeUrl,
        };
        const oldUrl = slotUrlMap[slot];
        if (oldUrl?.includes("blob.vercel-storage.com")) {
          await del(oldUrl);
        }
      }
    } catch (err) {
      console.warn("Could not delete old blob:", err);
    }
  }

  try {
    const blob = await put(`products/${productId}/${slot}-${Date.now()}.${ext}`, file, {
      access: "public",
      contentType: file.type,
      allowOverwrite: true,
    });
    return NextResponse.json({ url: blob.url });
  } catch (err) {
    console.error("Product image upload failed:", err);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}
