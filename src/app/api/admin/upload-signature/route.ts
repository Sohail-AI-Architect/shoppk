import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { createUploadSignature, isCloudinaryConfigured } from "@/lib/cloudinary";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      { error: "Cloudinary is not configured. Set CLOUDINARY_* env variables." },
      { status: 503 }
    );
  }

  const folder = request.nextUrl.searchParams.get("folder") ?? "products";
  // Force everything under shoppk/ so admins can only upload into app folders
  const payload = createUploadSignature(folder);

  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}
