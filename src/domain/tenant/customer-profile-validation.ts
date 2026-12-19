import { safeBrandingMediaUrlSchema } from "@/domain/tenant/branding";
import { updateProfileSchema, type UpdateProfileInput } from "@/domain/tenant/schemas";

export type CustomerProfileFieldName = "fullName" | "avatarUrl";
export type CustomerProfileFieldErrors = Partial<Record<CustomerProfileFieldName, string>>;

export function validateCustomerProfileFields(fullName: unknown, avatarUrl: unknown): {
  valid: boolean;
  errors: CustomerProfileFieldErrors;
  values?: UpdateProfileInput;
} {
  const parsedAvatar = safeBrandingMediaUrlSchema.safeParse(avatarUrl);
  const parsedProfile = updateProfileSchema.safeParse({
    fullName,
    avatarUrl: parsedAvatar.success ? parsedAvatar.data : null,
  });
  const errors: CustomerProfileFieldErrors = {};

  if (!parsedAvatar.success) {
    errors.avatarUrl = parsedAvatar.error.issues[0]?.message ?? "Use a valid public https:// URL.";
  }
  if (!parsedProfile.success) {
    const fullNameIssue = parsedProfile.error.issues.find((issue) => issue.path[0] === "fullName");
    if (fullNameIssue) errors.fullName = fullNameIssue.message;
  }

  if (!parsedAvatar.success || !parsedProfile.success) return { valid: false, errors };
  return { valid: true, errors: {}, values: parsedProfile.data };
}
