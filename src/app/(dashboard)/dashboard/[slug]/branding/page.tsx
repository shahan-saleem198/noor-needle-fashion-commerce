import Link from "next/link";
import { ArrowLeft, Settings } from "lucide-react";
import { StoreBrandingStudio } from "@/components/dashboard/store-branding-studio";
import { Button } from "@/components/ui/button";
import { resolveStoreBranding } from "@/domain/tenant/branding";
import { hasPermission } from "@/domain/tenant/rbac";
import { requireTenantContext } from "@/lib/auth/tenant-context";

export const dynamic = "force-dynamic";

interface StoreBrandingPageProps {
  params: Promise<{ slug: string }>;
}

export default async function StoreBrandingPage({ params }: StoreBrandingPageProps) {
  const { slug } = await params;
  const { tenant, role } = await requireTenantContext(slug);
  const canUpdate = hasPermission(role, "branding:update");
  const publishedBranding = resolveStoreBranding(tenant.theme_config);

  return (
    <div className="space-y-7 sm:space-y-9">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href={`/dashboard/${tenant.slug}`}
            className="mb-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Vendor overview
          </Link>
          <p className="eyebrow">Storefront aesthetic</p>
          <h1 className="mt-2 text-4xl leading-tight sm:text-5xl">Branding &amp; theme</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Customize colors, typography, and brand media for{" "}
            <strong className="font-medium text-foreground">{tenant.name}</strong> with live desktop
            and mobile previews.
          </p>
        </div>

        <Link href={`/dashboard/${tenant.slug}/settings`} className="shrink-0">
          <Button variant="outline" className="bg-white">
            <Settings className="h-4 w-4" aria-hidden="true" />
            Store settings
          </Button>
        </Link>
      </header>

      <StoreBrandingStudio
        tenant={tenant}
        role={role}
        canUpdate={canUpdate}
        publishedBranding={publishedBranding}
      />
    </div>
  );
}
