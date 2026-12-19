import "server-only";
import { del, put } from "@vercel/blob";
import { AppError } from "@/domain/common/errors";
import { isBlobConfigured } from "@/lib/neon/config";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export async function uploadTenantImageToBlob(params: {
  tenantId: string;
  file: File;
  folder?: "products" | "branding" | "avatars";
}): Promise<{ url: string; pathname: string }> {
  if (!isBlobConfigured()) {
    throw new AppError(
      "INTERNAL_ERROR",
      "Blob storage is not configured. Set BLOB_READ_WRITE_TOKEN in environment variables.",
    );
  }
  if (!ALLOWED_IMAGE_TYPES.has(params.file.type)) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Unsupported file type. Upload JPEG, PNG, WebP, or GIF images.",
    );
  }
  if (params.file.size === 0 || params.file.size > MAX_UPLOAD_BYTES) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Image must be between 1 byte and 5 MB.",
    );
  }

  const safeName = params.file.name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "image";
  const folder = params.folder ?? "products";
  const key = `tenants/${params.tenantId}/${folder}/${Date.now()}-${safeName}`;

  const blob = await put(key, params.file, {
    access: "public",
    addRandomSuffix: true,
    contentType: params.file.type,
  });

  return { url: blob.url, pathname: blob.pathname };
}

export async function deleteBlobByUrl(url: string): Promise<void> {
  if (!isBlobConfigured()) {
    return;
  }
  await del(url);
}
