import { createServerClient } from "@/lib/supabase/server";
import { Product, Sport } from "@/lib/supabase/types";
import { ProductCard } from "@/components/storefront/ProductCard";
import { getAllProductVariants } from "@/lib/supabase/queries";

interface ProductsPageProps {
  params: Promise<{ sport: string }>;
}

async function getProducts(sport: string): Promise<Product[]> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("sport", sport as Sport)
    .eq("is_hidden", false)
    .order("image_url", { ascending: false, nullsFirst: false });

  if (error) {
    console.error("Error fetching products:", error);
    return [];
  }

  return data || [];
}

export const revalidate = 3600;

export default async function ProductsPage({ params }: ProductsPageProps) {
  const { sport } = await params;
  const products = await getProducts(sport);
  const variants = await getAllProductVariants();

  const sportTitle = sport.charAt(0).toUpperCase() + sport.slice(1);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-gradient-to-r from-slate-950 to-sky-700 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="max-w-3xl">
            <p className="text-sm uppercase tracking-[0.3em] text-sky-300">{sportTitle} Collection</p>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
              Shop premium {sportTitle} jerseys
            </h1>
            <p className="mt-6 text-base leading-8 text-slate-200">
              Find the latest kits, fan favourites and iconic jerseys with trusted quality and easy checkout.
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {products.length === 0 ? (
          <div className="rounded-[1.5rem] border border-slate-200 bg-white p-10 text-center shadow-sm">
            <p className="text-lg font-semibold text-slate-900">No products found in this category.</p>
            <p className="mt-3 text-slate-600">Check back soon or explore another sport.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product, i) => {
              const productVariants = variants.filter(
                (v) => v.product_id === product.id
              );
              return (
                <ProductCard
                  key={product.id}
                  product={product}
                  variants={productVariants}
                  priority={i < 4}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
