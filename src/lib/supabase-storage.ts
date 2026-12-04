/**
 * Supabase Storage helpers for server-side use.
 * Uses the REST API directly — no @supabase/supabase-js needed.
 */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const BUCKET = "product-images";

/** Upload a file to Supabase Storage and return its public URL. */
export async function uploadToSupabase(
  path: string,
  file: File | Blob,
  contentType: string,
): Promise<string> {
  const url = `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      "Content-Type": contentType,
      "x-upsert": "true",
    },
    body: file,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase upload failed (${res.status}): ${text}`);
  }

  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`;
}

/** Delete one or more files from Supabase Storage by their public URLs. */
export async function deleteFromSupabase(urls: (string | null | undefined)[]): Promise<void> {
  const prefixes = urls
    .filter((u): u is string => typeof u === "string" && u.includes("supabase.co"))
    .map((u) => {
      // Extract path after /public/{bucket}/
      const marker = `/public/${BUCKET}/`;
      const idx = u.indexOf(marker);
      return idx >= 0 ? u.slice(idx + marker.length) : null;
    })
    .filter((p): p is string => p !== null);

  if (prefixes.length === 0) return;

  const url = `${SUPABASE_URL}/storage/v1/object/${BUCKET}`;
  await fetch(url, {
    method: "DELETE",
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prefixes }),
  }).catch((err) => console.warn("Could not delete Supabase storage file:", err));
}
