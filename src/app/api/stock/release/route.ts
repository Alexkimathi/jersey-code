import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { stockReservations, productVariants } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const { orderId } = await request.json();

    if (!orderId) {
      return NextResponse.json(
        { error: "Order ID required" },
        { status: 400 }
      );
    }

    // Get all confirmed reservations for this order
    const reservations = await db
      .select({
        productVariantId: stockReservations.productVariantId,
        quantity: stockReservations.quantity,
      })
      .from(stockReservations)
      .where(
        and(
          eq(stockReservations.orderId, orderId),
          eq(stockReservations.status, "confirmed")
        )
      );

    if (reservations.length > 0) {
      // Restore stock for each item
      for (const reservation of reservations) {
        const rows = await db
          .select({ stockQuantity: productVariants.stockQuantity })
          .from(productVariants)
          .where(eq(productVariants.id, reservation.productVariantId))
          .limit(1);

        const variant = rows[0];
        if (variant) {
          await db
            .update(productVariants)
            .set({ stockQuantity: variant.stockQuantity + reservation.quantity })
            .where(eq(productVariants.id, reservation.productVariantId));
        }
      }
    }

    // Mark reservations as released
    await db
      .update(stockReservations)
      .set({ status: "released" })
      .where(eq(stockReservations.orderId, orderId));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Stock release error:", error);
    return NextResponse.json(
      { error: "Failed to release stock" },
      { status: 500 }
    );
  }
}
