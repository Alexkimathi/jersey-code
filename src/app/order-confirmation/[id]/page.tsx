import { db } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { OrderConfirmationClient } from "./OrderConfirmationClient";

interface OrderConfirmationPageProps {
  params: Promise<{ id: string }>;
}

async function getOrder(id: string) {
  const rows = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    customer_name: r.customerName ?? undefined,
    customer_phone: r.customerPhone,
    customer_email: r.customerEmail,
    fulfillment_method: r.fulfillmentMethod,
    payment_method: r.paymentMethod,
    payment_status: r.paymentStatus,
    order_status: r.orderStatus,
    total_amount: Number(r.totalAmount),
    mpesa_checkout_request_id: r.mpesaCheckoutRequestId,
    mpesa_merchant_request_id: r.mpesaMerchantRequestId,
    delivery_address: r.deliveryAddress,
    created_at: r.createdAt?.toISOString() ?? "",
  };
}

export const dynamic = "force-dynamic";

export default async function OrderConfirmationPage({ params }: OrderConfirmationPageProps) {
  const { id } = await params;
  const order = await getOrder(id);

  if (!order) notFound();

  return <OrderConfirmationClient order={order} />;
}
