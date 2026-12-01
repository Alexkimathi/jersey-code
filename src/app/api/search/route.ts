import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { products, productVariants } from "@/lib/db/schema";
import { and, or, eq, ilike, gte, lte, isNotNull, asc, desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get("q") || "";
    const sport = searchParams.get("sport");
    const team = searchParams.get("team");
    const minPrice = searchParams.get("minPrice");
    const maxPrice = searchParams.get("maxPrice");
    const size = searchParams.get("size");
    const sort = searchParams.get("sort") || "newest";

    const conditions = [
      eq(products.isHidden, false),
      isNotNull(products.imageUrl),
    ];

    // Text search
    if (query) {
      conditions.push(
        or(
          ilike(products.name, `%${query}%`),
          ilike(products.description, `%${query}%`),
          ilike(products.team, `%${query}%`)
        )!
      );
    }

    if (sport) conditions.push(eq(products.sport, sport as typeof products.sport._['data']));
    if (team) conditions.push(ilike(products.team, `%${team}%`));
    if (minPrice) conditions.push(gte(products.price, minPrice));
    if (maxPrice) conditions.push(lte(products.price, maxPrice));

    const orderBy =
      sort === "price-low"
        ? asc(products.price)
        : sort === "price-high"
        ? desc(products.price)
        : desc(products.createdAt);

    const rows = await db.query.products.findMany({
      where: and(...conditions),
      orderBy: [orderBy],
      limit: 50,
      columns: {
        id: true,
        name: true,
        sport: true,
        team: true,
        description: true,
        price: true,
        imageUrl: true,
        isFeatured: true,
        createdAt: true,
      },
      with: {
        product_variants: {
          columns: { id: true, size: true, stockQuantity: true },
        },
      },
    });

    // Map to snake_case for the frontend + optionally filter by size
    let result = rows.map((p) => ({
      id: p.id,
      name: p.name,
      sport: p.sport,
      team: p.team,
      description: p.description,
      price: Number(p.price),
      image_url: p.imageUrl,
      is_featured: p.isFeatured,
      created_at: p.createdAt?.toISOString() ?? null,
      product_variants: p.product_variants.map((v) => ({
        id: v.id,
        size: v.size,
        stock_quantity: v.stockQuantity,
      })),
    }));

    if (size) {
      result = result.filter((p) =>
        p.product_variants.some((v) => v.size === size)
      );
    }

    return NextResponse.json({ products: result, total: result.length });
  } catch (error) {
    console.error("Search error:", error);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
