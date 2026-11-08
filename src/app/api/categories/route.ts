import { NextResponse } from "next/server";
import { getActiveCategories } from "@/server/queries/products";

export async function GET() {
  try {
    const categories = await getActiveCategories();
    return NextResponse.json(
      categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug }))
    );
  } catch {
    return NextResponse.json([], { status: 503 });
  }
}
