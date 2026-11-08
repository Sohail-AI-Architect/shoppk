import { NextRequest, NextResponse } from "next/server";
import { getSearchSuggestions } from "@/server/queries/products";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") ?? "";
  try {
    const suggestions = await getSearchSuggestions(q, 8);
    return NextResponse.json(suggestions);
  } catch {
    return NextResponse.json({ products: [], categories: [] });
  }
}
