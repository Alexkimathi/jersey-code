import { NextRequest, NextResponse } from "next/server";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { sendTelegram, buildOrderUpdateMessage } from "@/lib/telegram";

const VALID_ORDER_STATUSES = ["processing", "ready", "out_for_delivery", "completed", "cancelled"];
const VALID_PAYMENT_STATUSES = ["pending", "paid", "failed", "cancelled"];

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const authHeader = req.headers.get("authorization");
  const token = authHeader?.split(" ")[1];

  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = await getAdminFromToken(token);
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const order = await db.query.orders.findFirst({
    where: eq(orders.id, id),
    with: {
      order_items: {
        columns: {
          id: true,
          quantity: true,
          unitPrice: true,
          customName: true,
          customNumber: true,
          customizationData: true,
        },
        with: {
          products: { columns: { name: true, imageUrl: true } },
          product_variants: { columns: { size: true } },
        },
      },
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  return NextResponse.json(order);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const authHeader = req.headers.get("authorization");
  const token = authHeader?.split(" ")[1];

  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = await getAdminFromToken(token);
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: { order_status?: string; payment_status?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { order_status, payment_status } = body;
  const updateData: { order_status?: string; payment_status?: string } = {};
  const drizzleUpdate: { orderStatus?: any; paymentStatus?: any } = {};

  if (order_status !== undefined) {
    if (!VALID_ORDER_STATUSES.includes(order_status)) {
      return NextResponse.json({ error: "Invalid order status" }, { status: 400 });
    }
    updateData.order_status = order_status;
    drizzleUpdate.orderStatus = order_status as any;
  }

  if (payment_status !== undefined) {
    if (admin.role !== "super_admin") {
      return NextResponse.json(
        { error: "Only super admins can update payment status" },
        { status: 403 }
      );
    }
    if (!VALID_PAYMENT_STATUSES.includes(payment_status)) {
      return NextResponse.json({ error: "Invalid payment status" }, { status: 400 });
    }
    updateData.payment_status = payment_status;
    drizzleUpdate.paymentStatus = payment_status as any;
  }

  if (Object.keys(drizzleUpdate).length === 0) {
    return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
  }

  try {
    await db.update(orders).set(drizzleUpdate).where(eq(orders.id, id));
  } catch (err) {
    console.error("Error updating order:", err);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }

  await sendTelegram(buildOrderUpdateMessage(id, updateData));

  return NextResponse.json({ success: true });
}
