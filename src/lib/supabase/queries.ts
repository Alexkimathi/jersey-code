import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { productVariants } from "@/lib/db/schema";
import type { ProductVariant } from "./types";

/**
 * Fetches ALL product variants.
 * Wrapped in unstable_cache so all pages share one cached result per hour.
 */
export const getAllProductVariants = unstable_cache(
  async (): Promise<ProductVariant[]> => {
    const rows = await db.select().from(productVariants);
    return rows.map((r) => ({
      id: r.id,
      product_id: r.productId,
      size: r.size,
      stock_quantity: r.stockQuantity,
      sku: r.sku,
    }));
  },
  ["all-product-variants"],
  { revalidate: 300, tags: ["all-product-variants"] }
);
