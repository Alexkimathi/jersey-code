import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { asc } from "drizzle-orm";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { InventoryClient } from "./InventoryClient";

interface Variant {
  id: string;
  size: string;
  stock_quantity: number;
  sku: string | null;
}

interface ProductWithVariants {
  id: string;
  name: string;
  sport: string;
  team: string | null;
  is_hidden: boolean;
  product_variants: Variant[];
}

async function getInventory(): Promise<ProductWithVariants[]> {
  const rows = await db.query.products.findMany({
    columns: { id: true, name: true, sport: true, team: true, isHidden: true },
    with: {
      product_variants: {
        columns: { id: true, size: true, stockQuantity: true, sku: true },
      },
    },
    orderBy: [asc(products.name)],
  });

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    sport: r.sport,
    team: r.team,
    is_hidden: r.isHidden,
    product_variants: r.product_variants.map((v) => ({
      id: v.id,
      size: v.size,
      stock_quantity: v.stockQuantity,
      sku: v.sku,
    })),
  }));
}

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const inventory = await getInventory();

  return (
    <AdminLayout>
      <div className="p-4 sm:p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Inventory</h1>
        <InventoryClient products={inventory} />
      </div>
    </AdminLayout>
  );
}
