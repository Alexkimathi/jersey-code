import { db } from "@/lib/db";
import { products, productVariants } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { Product, ProductVariant } from "@/lib/supabase/types";
import { ProductDetailClient } from "./ProductDetailClient";

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

function mapProduct(r: typeof products.$inferSelect): Product {
  return {
    id: r.id,
    name: r.name,
    sport: r.sport as Product["sport"],
    team: r.team,
    description: r.description,
    price: Number(r.price),
    image_url: r.imageUrl,
    back_image_url: r.backImageUrl,
    side_image_url: r.sideImageUrl,
    badge_url: r.badgeUrl,
    is_hidden: r.isHidden,
    is_featured: r.isFeatured,
    is_clearance: r.isClearance,
    sub_category: r.subCategory,
    created_by: r.createdBy,
    created_at: r.createdAt?.toISOString() ?? "",
    updated_at: r.updatedAt?.toISOString() ?? "",
  };
}

async function getProduct(id: string): Promise<Product | null> {
  const rows = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!rows[0]) return null;
  return mapProduct(rows[0]);
}

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];

function sortVariantsBySize(variants: ProductVariant[]): ProductVariant[] {
  return [...variants].sort((a, b) => {
    const ai = SIZE_ORDER.indexOf(a.size);
    const bi = SIZE_ORDER.indexOf(b.size);
    if (ai === -1 && bi === -1) return a.size.localeCompare(b.size);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
}

async function getVariants(productId: string): Promise<ProductVariant[]> {
  const rows = await db
    .select()
    .from(productVariants)
    .where(eq(productVariants.productId, productId));

  return sortVariantsBySize(
    rows.map((v) => ({
      id: v.id,
      product_id: v.productId,
      size: v.size,
      stock_quantity: v.stockQuantity,
      sku: v.sku,
    }))
  );
}

export const revalidate = 300;

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { id } = await params;
  const product = await getProduct(id);
  if (!product) return {};

  const title = `${product.name}${product.team ? ` — ${product.team}` : ""}`;
  const description = `Official ${product.sport} jersey. KES ${Math.round(product.price).toLocaleString()}. Shop now.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: product.image_url ? [{ url: product.image_url, width: 800, height: 800, alt: product.name }] : [],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: product.image_url ? [product.image_url] : [],
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { id } = await params;
  const [product, variants] = await Promise.all([
    getProduct(id),
    getVariants(id),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <ProductDetailClient product={product} variants={variants} />
      </div>
    </div>
  );
}
