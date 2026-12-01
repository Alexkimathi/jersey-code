import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { orders, orderItems } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { initiateSTKPush } from "@/lib/kopokopo";
import { CheckoutFormData } from "@/lib/supabase/types";
import { sendTelegram, buildNewOrderMessage } from "@/lib/telegram";

type RequestBody = CheckoutFormData & { items: any[]; total: number };

async function createOrderItems(orderId: string, items: any[]) {
  const rows = items.map((item) => ({
    orderId,
    productId: item.productId,
    variantId: item.variantId,
    quantity: item.quantity,
    unitPrice: String(item.price + (item.customization?.addOnPrice ?? 0)),
    customName: item.customization?.printName ?? null,
    customNumber: item.customization?.printNumber ?? null,
    customizationData: {
      size: item.size ?? null,
      font: item.customization?.font ?? null,
      printColor: item.customization?.printColor ?? null,
      badges: item.customization?.badges ?? [],
      addOnPrice: item.customization?.addOnPrice ?? 0,
    },
  }));

  await db.insert(orderItems).values(rows);
}

async function postCheckoutSideEffects(
  requestUrl: string,
  orderId: string,
  body: RequestBody
) {
  // Reserve stock
  try {
    await fetch(new URL("/api/stock/reserve", requestUrl).toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: body.items, orderId }),
    });
  } catch (err) {
    console.error("Error reserving stock:", err);
  }

  const itemsRich = body.items.map((i: any) => ({
    name: i.name,
    size: i.size ?? null,
    quantity: i.quantity,
    unitPrice: i.price,
    customName: i.customization?.printName ?? null,
    customNumber: i.customization?.printNumber ?? null,
    font: i.customization?.font ?? null,
    printColor: i.customization?.printColor ?? null,
    badges: i.customization?.badges ?? [],
    addOnPrice: i.customization?.addOnPrice ?? 0,
  }));

  const emailUrl = new URL("/api/emails/send", requestUrl).toString();

  // Always notify the business
  const businessEmail = process.env.BUSINESS_NOTIFICATION_EMAIL;
  if (businessEmail) {
    try {
      await fetch(emailUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          emailType: "new_order_alert",
          customerEmail: businessEmail,
          customerName: "Jersey Code",
          data: {
            total: body.total,
            fulfillmentMethod: body.fulfillmentMethod,
            customerName: body.customerName,
            customerPhone: body.customerPhone,
            customerEmail: body.customerEmail ?? null,
            deliveryAddress: body.deliveryAddress ?? null,
            itemsRich,
          },
        }),
      });
    } catch (err) {
      console.error("Error sending business notification:", err);
    }
  }

  // Send confirmation to customer only if they provided an email
  if (body.customerEmail) {
    try {
      await fetch(emailUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          emailType: "order_confirmation",
          customerEmail: body.customerEmail,
          customerName: body.customerName,
          data: {
            total: body.total,
            fulfillmentMethod: body.fulfillmentMethod,
            estimatedDelivery:
              body.fulfillmentMethod === "delivery"
                ? "1–3 business days"
                : "Ready next business day",
            itemsRich,
          },
        }),
      });
    } catch (err) {
      console.error("Error sending customer confirmation:", err);
    }
  }

  // Telegram order alert
  await sendTelegram(
    buildNewOrderMessage(
      orderId,
      body.customerName,
      body.customerPhone,
      body.customerEmail,
      body.fulfillmentMethod,
      body.paymentMethod,
      body.total,
      body.deliveryAddress,
      body.items
    )
  );
}

export async function POST(request: Request) {
  try {
    const body: RequestBody = await request.json();

    // ── 1. Create the order first (always) ──────────────────────
    const [order] = await db
      .insert(orders)
      .values({
        customerName: body.customerName,
        customerPhone: body.customerPhone,
        customerEmail: body.customerEmail || null,
        fulfillmentMethod: body.fulfillmentMethod as "delivery" | "pickup",
        paymentMethod: body.paymentMethod as "mpesa" | "till" | "pay_on_pickup" | "cash_on_delivery",
        paymentStatus: "pending",
        orderStatus: "processing",
        totalAmount: String(body.total),
        deliveryAddress: body.deliveryAddress ?? null,
      })
      .returning({ id: orders.id });

    if (!order) {
      return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
    }

    await createOrderItems(order.id, body.items);

    // ── 2. M-Pesa: initiate STK push via Kopo Kopo after order exists ──────
    if (body.paymentMethod === "mpesa") {
      try {
        const kkResult = await initiateSTKPush({
          phoneNumber: body.customerPhone,
          amount: body.total,
          orderId: order.id,
          customerName: body.customerName,
        });

        // Store the Kopo Kopo payment resource ID for reference
        await db
          .update(orders)
          .set({ mpesaCheckoutRequestId: kkResult.paymentId })
          .where(eq(orders.id, order.id));
      } catch (kkError) {
        // Order exists — log the failure but don't block the response.
        console.error("Kopo Kopo STK push failed:", kkError);
      }
    }

    await postCheckoutSideEffects(request.url, order.id, body);
    return NextResponse.json({ orderId: order.id });
  } catch (error) {
    console.error("Checkout error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}
