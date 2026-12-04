import { NextRequest, NextResponse } from "next/server";
import { list, del } from "@vercel/blob";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { products, banners } from "@/lib/db/schema";

export async function GET(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  // Default to dry run unless explicitly set to false
  const dryRun = req.nextUrl.searchParams.get("dryRun") !== "false";

  // Collect all live blob URLs referenced in the DB
  const [allProducts, allBanners] = await Promise.all([
    db.select({
      imageUrl: products.imageUrl,
      backImageUrl: products.backImageUrl,
      sideImageUrl: products.sideImageUrl,
      badgeUrl: products.badgeUrl,
    }).from(products),
    db.select({
      imageUrl: banners.imageUrl,
      videoUrl: banners.videoUrl,
    }).from(banners),
  ]);

  const liveUrls = new Set<string>();
  for (const p of allProducts) {
    if (p.imageUrl) liveUrls.add(p.imageUrl);
    if (p.backImageUrl) liveUrls.add(p.backImageUrl);
    if (p.sideImageUrl) liveUrls.add(p.sideImageUrl);
    if (p.badgeUrl) liveUrls.add(p.badgeUrl);
  }
  for (const b of allBanners) {
    if (b.imageUrl) liveUrls.add(b.imageUrl);
    if (b.videoUrl) liveUrls.add(b.videoUrl);
  }

  // Paginate through all blobs and collect orphans
  const orphanUrls: string[] = [];
  let cursor: string | undefined;

  do {
    const result = await list({ cursor, limit: 1000 });
    for (const blob of result.blobs) {
      if (!liveUrls.has(blob.url)) {
        orphanUrls.push(blob.url);
      }
    }
    cursor = result.cursor;
    if (!result.hasMore) break;
  } while (cursor);

  if (dryRun) {
    return NextResponse.json({
      dryRun: true,
      orphanCount: orphanUrls.length,
      liveCount: liveUrls.size,
      orphans: orphanUrls.slice(0, 100),
    });
  }

  // Delete orphans in batches of 100
  let deleted = 0;
  for (let i = 0; i < orphanUrls.length; i += 100) {
    const batch = orphanUrls.slice(i, i + 100);
    await del(batch);
    deleted += batch.length;
  }

  return NextResponse.json({
    dryRun: false,
    orphanCount: orphanUrls.length,
    deleted,
    liveCount: liveUrls.size,
  });
}
