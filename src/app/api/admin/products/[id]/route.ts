import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const [row] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({
    id: row.id,
    name: row.name,
    sport: row.sport,
    team: row.team ?? "",
    description: row.description ?? "",
    price: Math.round(Number(row.price)),
    image_url: row.imageUrl ?? "",
    back_image_url: row.backImageUrl ?? "",
    side_image_url: row.sideImageUrl ?? "",
    badge_url: row.badgeUrl ?? "",
    is_hidden: row.isHidden,
    is_featured: row.isFeatured,
    is_clearance: row.isClearance,
    sub_category: row.subCategory ?? "",
  });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  await db.update(products).set({
    ...(body.name !== undefined ? { name: body.name as string } : {}),
    ...(body.sport !== undefined ? { sport: body.sport as typeof products.sport._['data'] } : {}),
    ...(body.team !== undefined ? { team: (body.team as string) || null } : {}),
    ...(body.description !== undefined ? { description: (body.description as string) || null } : {}),
    ...(body.price !== undefined ? { price: String(body.price) } : {}),
    ...(body.image_url !== undefined ? { imageUrl: (body.image_url as string) || null } : {}),
    ...(body.back_image_url !== undefined ? { backImageUrl: (body.back_image_url as string) || null } : {}),
    ...(body.side_image_url !== undefined ? { sideImageUrl: (body.side_image_url as string) || null } : {}),
    ...(body.badge_url !== undefined ? { badgeUrl: (body.badge_url as string) || null } : {}),
    ...(body.is_hidden !== undefined ? { isHidden: body.is_hidden as boolean } : {}),
    ...(body.is_featured !== undefined ? { isFeatured: body.is_featured as boolean } : {}),
    ...(body.is_clearance !== undefined ? { isClearance: body.is_clearance as boolean } : {}),
    ...(body.sub_category !== undefined ? { subCategory: (body.sub_category as string) || null } : {}),
    updatedAt: new Date(),
  }).where(eq(products.id, id));

  revalidatePath('/', 'layout');
  revalidatePath('/products/[sport]', 'page');
  revalidatePath('/product/[id]', 'page');
  revalidatePath('/products/epl', 'page');
  revalidatePath('/products/others', 'page');
  revalidatePath('/products/featured', 'page');
  revalidatePath('/products/accessories', 'page');
  revalidatePath('/products/rugby', 'page');
  revalidatePath('/products/formula-one', 'page');
  revalidateTag('all-product-variants');
  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  // Variants cascade-delete via FK constraint
  await db.delete(products).where(eq(products.id, id));
  revalidatePath('/', 'layout');
  revalidatePath('/products/[sport]', 'page');
  revalidatePath('/product/[id]', 'page');
  revalidatePath('/products/epl', 'page');
  revalidatePath('/products/others', 'page');
  revalidatePath('/products/featured', 'page');
  revalidatePath('/products/accessories', 'page');
  revalidatePath('/products/rugby', 'page');
  revalidatePath('/products/formula-one', 'page');
  revalidateTag('all-product-variants');
  return NextResponse.json({ success: true });
}
