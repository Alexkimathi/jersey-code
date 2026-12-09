import { NextRequest, NextResponse } from "next/server";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { uploadToSupabase, deleteFromSupabase } from "@/lib/supabase-storage";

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

  // Delete the old image before uploading the replacement
  if (productId !== "draft") {
    try {
      const [existing] = await db.select().from(products).where(eq(products.id, productId)).limit(1);
      if (existing) {
        const slotUrlMap: Record<string, string | null | undefined> = {
          image: existing.imageUrl,
          front: existing.imageUrl,
          back: existing.backImageUrl,
          side: existing.sideImageUrl,
          badge: existing.badgeUrl,
        };
        const oldUrl = slotUrlMap[slot];
        if (oldUrl) {
          await deleteFromSupabase([oldUrl]);
        }
      }
    } catch (err) {
      console.warn("Could not delete old image:", err);
    }
  }

  try {
    const path = `products/${productId}/${slot}-${Date.now()}.${ext}`;
    const publicUrl = await uploadToSupabase(path, file, file.type || `image/${ext}`);
    return NextResponse.json({ url: publicUrl });
  } catch (err) {
    console.error("Product image upload failed:", err);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}
