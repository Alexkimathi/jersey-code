import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    console.log("M-Pesa Callback:", JSON.stringify(body, null, 2));

    const callback = body.Body?.stkCallback;
    if (!callback) {
      return NextResponse.json({ ResultCode: 0 });
    }

    const checkoutRequestId = callback.CheckoutRequestID;
    const resultCode = callback.ResultCode;

    const rows = await db
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.mpesaCheckoutRequestId, checkoutRequestId))
      .limit(1);

    const order = rows[0];
    if (!order) {
      console.error("Order not found for checkout request:", checkoutRequestId);
      return NextResponse.json({ ResultCode: 0 });
    }

    if (resultCode === 0) {
      await db
        .update(orders)
        .set({
          paymentStatus: "paid",
          orderStatus: "processing",
          mpesaMerchantRequestId: callback.MerchantRequestID,
        })
        .where(eq(orders.id, order.id));
    } else {
      await db
        .update(orders)
        .set({ paymentStatus: "failed" })
        .where(eq(orders.id, order.id));
    }

    return NextResponse.json({ ResultCode: 0 });
  } catch (error) {
    console.error("M-Pesa Callback error:", error);
    return NextResponse.json({ ResultCode: 0 });
  }
}
