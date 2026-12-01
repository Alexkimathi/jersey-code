import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { stockReservations, productVariants } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const { items, orderId } = await request.json();

    if (!items || !orderId) {
      return NextResponse.json(
        { error: "Items and orderId required" },
        { status: 400 }
      );
    }

    // Create reservations for all items
    const reservations = items.map((item: any) => ({
      productVariantId: item.variantId,
      orderId,
      quantity: item.quantity,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000), // 15 min expiry
      status: "reserved" as const,
    }));

    await db.insert(stockReservations).values(reservations);

    // Attempt to decrement stock
    for (const item of items) {
      const rows = await db
        .select({ stockQuantity: productVariants.stockQuantity })
        .from(productVariants)
        .where(eq(productVariants.id, item.variantId))
        .limit(1);

      const variant = rows[0];

      if (variant && variant.stockQuantity >= item.quantity) {
        await db
          .update(productVariants)
          .set({ stockQuantity: variant.stockQuantity - item.quantity })
          .where(eq(productVariants.id, item.variantId));
      } else {
        // Release reservation if stock unavailable
        await db
          .update(stockReservations)
          .set({ status: "released" })
          .where(eq(stockReservations.orderId, orderId));

        return NextResponse.json(
          { error: "Insufficient stock for one or more items" },
          { status: 409 }
        );
      }
    }

    // Confirm reservations
    await db
      .update(stockReservations)
      .set({ status: "confirmed" })
      .where(eq(stockReservations.orderId, orderId));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Stock reservation error:", error);
    return NextResponse.json(
      { error: "Failed to reserve stock" },
      { status: 500 }
    );
  }
}
