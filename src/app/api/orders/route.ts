import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { desc, inArray } from "drizzle-orm";

/** Normalise a Kenyan phone number to 254XXXXXXXXX for consistent matching */
function normalisePhone(raw: string): string[] {
  const digits = raw.replace(/\D/g, "");
  const variants = new Set<string>();
  // already has country code
  if (digits.startsWith("254") && digits.length === 12) {
    variants.add(digits);
    variants.add("0" + digits.slice(3));
    variants.add("+" + digits);
  }
  // local format 07XX or 01XX
  if (digits.startsWith("0") && digits.length === 10) {
    variants.add(digits);
    variants.add("254" + digits.slice(1));
    variants.add("+254" + digits.slice(1));
  }
  // raw digits without leading 0 (e.g. 7XXXXXXXX)
  if (!digits.startsWith("0") && !digits.startsWith("254") && digits.length === 9) {
    variants.add(digits);
    variants.add("0" + digits);
    variants.add("254" + digits);
    variants.add("+254" + digits);
  }
  if (variants.size === 0) variants.add(digits);
  return Array.from(variants);
}

export async function GET(request: NextRequest) {
  const phone = request.nextUrl.searchParams.get("phone")?.trim();

  if (!phone) {
    return NextResponse.json({ error: "Phone number is required" }, { status: 400 });
  }

  const variants = normalisePhone(phone);

  try {
    const rows = await db.query.orders.findMany({
      where: inArray(orders.customerPhone, variants),
      orderBy: [desc(orders.createdAt)],
      with: {
        order_items: {
          with: {
            products: {
              columns: { name: true, imageUrl: true },
            },
            product_variants: {
              columns: { size: true },
            },
          },
        },
      },
    });

    // Map camelCase to snake_case for the frontend
    const result = rows.map((o) => ({
      id: o.id,
      customer_phone: o.customerPhone,
      customer_name: o.customerName,
      customer_email: o.customerEmail,
      total_amount: Number(o.totalAmount),
      order_status: o.orderStatus,
      payment_status: o.paymentStatus,
      fulfillment_method: o.fulfillmentMethod,
      created_at: o.createdAt?.toISOString() ?? null,
      order_items: o.order_items.map((item) => ({
        id: item.id,
        quantity: item.quantity,
        unit_price: Number(item.unitPrice),
        custom_name: item.customName,
        custom_number: item.customNumber,
        customization_data: item.customizationData,
        products: item.products
          ? { name: item.products.name, image_url: item.products.imageUrl }
          : null,
        product_variants: item.product_variants
          ? { size: item.product_variants.size }
          : null,
      })),
    }));

    return NextResponse.json({ orders: result });
  } catch (error) {
    console.error("Orders fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}
