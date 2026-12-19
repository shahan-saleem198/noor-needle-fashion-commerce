import { VendorOverview } from "@/components/dashboard/vendor-overview";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { DashboardOverviewService } from "@/services/dashboard-overview.service";

export const dynamic = "force-dynamic";

interface DashboardOverviewPageProps {
  params: Promise<{ slug: string }>;
}

export default async function DashboardOverviewPage({ params }: DashboardOverviewPageProps) {
  const { slug } = await params;
  const { supabase, tenant, role } = await requireTenantContext(slug);
  const overview = await DashboardOverviewService.getOverview(supabase, tenant.id, role);

  return <VendorOverview tenant={tenant} role={role} overview={overview} />;
}
