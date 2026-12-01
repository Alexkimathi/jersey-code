import { NextRequest, NextResponse } from "next/server";
import { getAdminFromToken } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { teamLists } from "@/lib/db/schema";
import { eq, asc, desc } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const lists = await db
    .select()
    .from(teamLists)
    .orderBy(asc(teamLists.listType), asc(teamLists.sortOrder));
  return NextResponse.json(lists);
}

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = await getAdminFromToken(token);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let body: { name?: string; list_type?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { name, list_type } = body;

  if (!name?.trim()) {
    return NextResponse.json({ error: "Team name is required" }, { status: 400 });
  }

  if (!["epl", "national", "other"].includes(list_type ?? "")) {
    return NextResponse.json({ error: "Invalid list type" }, { status: 400 });
  }

  const validListType = list_type as "epl" | "national" | "other";

  // Get max sort_order for this list_type
  const existing = await db
    .select({ sortOrder: teamLists.sortOrder })
    .from(teamLists)
    .where(eq(teamLists.listType, validListType))
    .orderBy(desc(teamLists.sortOrder))
    .limit(1);

  const nextSortOrder = existing.length > 0 ? (existing[0].sortOrder + 1) : 1;

  try {
    await db.insert(teamLists).values({
      name: name.trim(),
      listType: validListType,
      sortOrder: nextSortOrder,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes("23505") || msg.includes("unique")) {
      return NextResponse.json(
        { error: "This team is already in that list" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Failed to add team" }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
