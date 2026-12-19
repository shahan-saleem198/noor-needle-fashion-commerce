import { NextResponse } from "next/server";
import { AppError } from "@/domain/common/errors";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { uploadTenantImageToBlob } from "@/lib/storage/blob";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const slug = String(formData.get("slug") ?? "").trim();
    const folderRaw = String(formData.get("folder") ?? "products").trim();
    const file = formData.get("file");

    if (!slug) {
      throw new AppError("VALIDATION_ERROR", "Workspace slug is required");
    }
    if (!(file instanceof File)) {
      throw new AppError("VALIDATION_ERROR", "Image file is required");
    }

    const { tenant } = await requireTenantContext(slug, [
      "owner",
      "admin",
      "merchandiser",
    ]);

    const folder =
      folderRaw === "branding" || folderRaw === "avatars" ? folderRaw : "products";
    const result = await uploadTenantImageToBlob({
      tenantId: tenant.id,
      file,
      folder,
    });

    return NextResponse.json(
      { ok: true, url: result.url, pathname: result.pathname },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json(
        { ok: false, error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Image upload failed" },
      { status: 500 },
    );
  }
}
