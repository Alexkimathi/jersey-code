import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { asc, isNull } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const noImage = req.nextUrl.searchParams.get("no_image") === "true";

  const rows = await db
    .select({ id: products.id, name: products.name, sport: products.sport, team: products.team })
    .from(products)
    .where(noImage ? isNull(products.imageUrl) : undefined)
    .orderBy(asc(products.name));

  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let body: {
    name?: string;
    sport?: string;
    team?: string;
    description?: string;
    price?: number;
    image_url?: string;
    back_image_url?: string;
    side_image_url?: string;
    badge_url?: string;
    is_hidden?: boolean;
    is_featured?: boolean;
    is_clearance?: boolean;
    sub_category?: string;
  };
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!body.name?.trim()) {
    return NextResponse.json({ error: "Product name is required" }, { status: 400 });
  }

  const [row] = await db
    .insert(products)
    .values({
      name: body.name.trim(),
      sport: (body.sport ?? "football") as typeof products.sport._['data'],
      team: body.team || null,
      description: body.description || null,
      price: String(body.price ?? 0),
      imageUrl: body.image_url || null,
      backImageUrl: body.back_image_url || null,
      sideImageUrl: body.side_image_url || null,
      badgeUrl: body.badge_url || null,
      isHidden: body.is_hidden ?? false,
      isFeatured: body.is_featured ?? false,
      isClearance: body.is_clearance ?? false,
      subCategory: body.sub_category || null,
      createdBy: admin.id,
    })
    .returning({ id: products.id });

  revalidatePath('/', 'layout');
  revalidatePath('/products/[sport]', 'page');
  revalidatePath('/product/[id]', 'page');
  revalidatePath('/products/epl', 'page');
  revalidatePath('/products/others', 'page');
  revalidatePath('/products/featured', 'page');
  revalidatePath('/products/accessories', 'page');
  revalidatePath('/products/rugby', 'page');
  revalidatePath('/products/formula-one', 'page');
  revalidateTag('all-product-variants');
  return NextResponse.json({ success: true, id: row.id });
}
