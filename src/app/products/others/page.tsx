import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { and, eq, desc } from "drizzle-orm";
import { CategoryTabs } from "@/components/storefront/CategoryTabs";
import { getAllProductVariants } from "@/lib/supabase/queries";
import type { Product } from "@/lib/supabase/types";

export const revalidate = 3600;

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
    created_at: r.createdAt?.toISOString() ?? null,
    updated_at: r.updatedAt?.toISOString() ?? null,
    created_by: r.createdBy,
  };
}

async function getAllFootballProducts(): Promise<Product[]> {
  const rows = await db
    .select()
    .from(products)
    .where(and(eq(products.sport, "football"), eq(products.isHidden, false)))
    .orderBy(desc(products.createdAt));
  return rows.map(mapProduct);
}

export default async function OthersPage() {
  const [allFootball, variants] = await Promise.all([
    getAllFootballProducts(),
    getAllProductVariants(),
  ]);

  const tabs = [
    { label: "Club Jerseys",             products: allFootball.filter((p) => p.sub_category === "world_club") },
    { label: "National Teams Jerseys",   products: allFootball.filter((p) => p.sub_category === "national") },
    { label: "Kids Jerseys",             products: allFootball.filter((p) => p.sub_category === "world_kids") },
    { label: "Retro Jerseys",            products: allFootball.filter((p) => p.sub_category === "world_vintage") },
    { label: "Special Edition Jerseys",  products: allFootball.filter((p) => p.sub_category === "world_special") },
    { label: "Tracksuits & Hoodies",     products: allFootball.filter((p) => p.sub_category === "world_tracksuit") },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-gradient-to-r from-slate-950 to-sky-700 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="max-w-3xl">
            <p className="text-sm uppercase tracking-[0.3em] text-sky-300">Football · World</p>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
              World Football
            </h1>
            <p className="mt-6 text-base leading-8 text-slate-200">
              La Liga, Bundesliga, Serie A, vintage classics, Japan editions, and international nations.
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <CategoryTabs tabs={tabs} defaultTab="Club Jerseys" variants={variants} />
      </div>
    </div>
  );
}
