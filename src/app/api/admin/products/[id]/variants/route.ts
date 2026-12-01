import { NextRequest, NextResponse } from "next/server";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { productVariants } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const rows = await db
    .select()
    .from(productVariants)
    .where(eq(productVariants.productId, id));

  return NextResponse.json(
    rows.map((v) => ({
      id: v.id,
      product_id: v.productId,
      size: v.size,
      stock_quantity: v.stockQuantity,
      sku: v.sku,
    }))
  );
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id: productId } = await params;
  let body: { size?: string; stock_quantity?: number; sku?: string };
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!body.size?.trim()) {
    return NextResponse.json({ error: "Size is required" }, { status: 400 });
  }

  try {
    await db.insert(productVariants).values({
      productId,
      size: body.size.trim(),
      stockQuantity: body.stock_quantity ?? 0,
      sku: body.sku?.trim() || null,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("23505") || msg.includes("unique")) {
      return NextResponse.json({ error: `Size "${body.size}" already exists` }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to add variant" }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
