import { NextRequest, NextResponse } from "next/server";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { productVariants } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; variantId: string }> }
) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { variantId } = await params;
  let body: { stock_quantity?: number };
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (body.stock_quantity === undefined) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  await db
    .update(productVariants)
    .set({ stockQuantity: body.stock_quantity })
    .where(eq(productVariants.id, variantId));

  return NextResponse.json({ success: true });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; variantId: string }> }
) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { variantId } = await params;
  await db.delete(productVariants).where(eq(productVariants.id, variantId));
  return NextResponse.json({ success: true });
}
