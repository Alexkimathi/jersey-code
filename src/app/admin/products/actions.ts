"use server";

import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function toggleProductVisibility(
  productId: string,
  currentHidden: boolean
) {
  await db.update(products).set({ isHidden: !currentHidden }).where(eq(products.id, productId));
  revalidatePath("/admin/products");
}
