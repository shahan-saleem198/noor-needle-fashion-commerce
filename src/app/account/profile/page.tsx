import { CustomerProfileForm } from "@/components/account/profile-form";
import { requireAuthenticatedUser } from "@/lib/auth/tenant-context";
import { ProfileService } from "@/services/profile.service";

export const dynamic = "force-dynamic";

export default async function AccountProfilePage() {
  const { supabase, user } = await requireAuthenticatedUser();
  const profile = await ProfileService.getMyProfile(supabase, user.id);

  return (
    <div className="space-y-6">
      <header className="border-b border-border pb-6">
        <p className="eyebrow">Customer account</p>
        <h1 className="mt-2 font-editorial text-4xl leading-tight sm:text-5xl">Your profile</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Update personal identity details stored in your account profile.
        </p>
      </header>
      <CustomerProfileForm profile={profile} />
    </div>
  );
}
