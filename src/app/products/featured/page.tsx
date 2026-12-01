import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { and, eq, ne, desc } from "drizzle-orm";
import { CategoryTabs } from "@/components/storefront/CategoryTabs";
import { getAllProductVariants } from "@/lib/supabase/queries";
import type { Product } from "@/lib/supabase/types";

export const revalidate = 3600;

const EPL_TEAMS = new Set([
  "Manchester United", "Arsenal", "Liverpool", "Chelsea",
  "Manchester City", "Tottenham Hotspur", "Everton",
  "West Ham United", "Leicester City", "Newcastle United",
]);
const BIG_CLUBS = new Set([
  "Barcelona", "Real Madrid", "Bayern Munich",
  "Borussia Dortmund", "Juventus", "AC Milan", "Inter Milan", "Napoli",
]);

function footballFirst(prods: Product[]): Product[] {
  const rank = (p: Product) =>
    EPL_TEAMS.has(p.team ?? "") ? 0 :
    BIG_CLUBS.has(p.team ?? "") ? 1 :
    p.sport === "football" ? 2 : 3;
  return [...prods].sort((a, b) => rank(a) - rank(b));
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

async function getNewArrivals(): Promise<Product[]> {
  const rows = await db
    .select()
    .from(products)
    .where(and(eq(products.isHidden, false), ne(products.sport, "accessories")))
    .orderBy(desc(products.createdAt));
  return rows.map(mapProduct);
}

async function getBestSellers(): Promise<Product[]> {
  const rows = await db
    .select()
    .from(products)
    .where(and(eq(products.isHidden, false), eq(products.isFeatured, true), ne(products.sport, "accessories")))
    .orderBy(desc(products.createdAt));
  return rows.map(mapProduct);
}

export default async function FeaturedPage() {
  const [newArrivals, bestSellers, variants] = await Promise.all([
    getNewArrivals(),
    getBestSellers(),
    getAllProductVariants(),
  ]);

  const tabs = [
    { label: "New Arrival", products: footballFirst(newArrivals) },
    { label: "Best Seller", products: footballFirst(bestSellers) },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-gradient-to-r from-slate-950 to-sky-700 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="max-w-3xl">
            <p className="text-sm uppercase tracking-[0.3em] text-sky-300">
              Featured Collection
            </p>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
              Featured Jerseys
            </h1>
            <p className="mt-6 text-base leading-8 text-slate-200">
              Our hand-picked selection of top jerseys — new arrivals and fan
              favourites all in one place.
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <CategoryTabs tabs={tabs} defaultTab="New Arrival" variants={variants} />
      </div>
    </div>
  );
}
