import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { eq, asc } from "drizzle-orm";

export const maxDuration = 300;

const IMAGE_FIELDS = ["imageUrl", "backImageUrl", "sideImageUrl", "badgeUrl"] as const;
type ImageField = (typeof IMAGE_FIELDS)[number];

/** Parse bucket and object path from a Supabase public storage URL.
 *  Format: https://<project>.supabase.co/storage/v1/object/public/<bucket>/<path...>
 */
function parseSupabaseStorageUrl(url: string): { bucket: string; path: string } | null {
  const match = url.match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/);
  if (!match) return null;
  return { bucket: match[1], path: match[2] };
}

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1] ?? "";
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  if (admin.role !== "super_admin") {
    return NextResponse.json({ error: "super_admin required" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const offset = parseInt(searchParams.get("offset") ?? "0", 10);
  const limit = parseInt(searchParams.get("limit") ?? "50", 10);

  let rawProducts;
  try {
    rawProducts = await db
      .select()
      .from(products)
      .orderBy(asc(products.createdAt))
      .limit(limit)
      .offset(offset);
  } catch (fetchError) {
    const msg = fetchError instanceof Error ? fetchError.message : String(fetchError);
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  let migrated = 0;
  let skipped = 0;
  let failed = 0;
  const errors: string[] = [];
  const urlMappings: Record<string, Partial<Record<ImageField, string>>> = {};

  for (const product of rawProducts) {
    const updates: Partial<Record<ImageField, string>> = {};

    for (const field of IMAGE_FIELDS) {
      const url = product[field] as string | null;
      if (!url) {
        skipped++;
        continue;
      }

      const isAlreadyBlob = url.includes(".blob.vercel-storage.com");
      if (isAlreadyBlob) {
        skipped++;
        continue;
      }

      const isSupabaseStorage = url.includes(".supabase.co/storage");
      const fieldSlug = field.replace("Url", "").replace("Image", "");

      try {
        let fileData: Blob;
        let ext: string;

        if (isSupabaseStorage) {
          const parsed = parseSupabaseStorageUrl(url);
          if (!parsed) {
            errors.push(`${product.id}/${field}: could not parse URL: ${url}`);
            failed++;
            continue;
          }

          // Download from Supabase storage via fetch using the public URL
          const res = await fetch(url);
          if (!res.ok) {
            errors.push(`${product.id}/${field}: download failed ${res.status}: ${url}`);
            failed++;
            continue;
          }
          fileData = await res.blob();
          ext = parsed.path.split(".").pop()?.toLowerCase() ?? "jpg";
        } else {
          // External URL (CDN, TheSportsDB, etc.) — fetch directly
          const res = await fetch(url);
          if (!res.ok) {
            errors.push(`${product.id}/${field}: fetch failed ${res.status}: ${url}`);
            failed++;
            continue;
          }
          fileData = await res.blob();
          const urlPath = new URL(url).pathname;
          ext = urlPath.split(".").pop()?.toLowerCase() ?? "jpg";
        }

        const blobPath = `products/${product.id}/${fieldSlug}-migrated.${ext}`;

        const blob = await put(blobPath, fileData, {
          access: "public",
          contentType: fileData.type,
          allowOverwrite: true,
          token: process.env.BLOB_READ_WRITE_TOKEN,
        });

        updates[field] = blob.url;
        migrated++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`${product.id}/${field}: ${msg}`);
        failed++;
      }
    }

    if (Object.keys(updates).length > 0) {
      urlMappings[product.id] = updates;
      try {
        await db.update(products).set({
          imageUrl: updates.imageUrl ?? product.imageUrl,
          backImageUrl: updates.backImageUrl ?? product.backImageUrl,
          sideImageUrl: updates.sideImageUrl ?? product.sideImageUrl,
          badgeUrl: updates.badgeUrl ?? product.badgeUrl,
        }).where(eq(products.id, product.id));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`${product.id}: DB update failed: ${msg}`);
      }
    }
  }

  return NextResponse.json({ migrated, skipped, failed, errors, offset, limit, count: rawProducts.length, urlMappings });
}
