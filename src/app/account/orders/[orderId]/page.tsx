import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { orderNumberSchema } from "@/domain/commerce/schemas";
import { tenantSlugSchema } from "@/domain/tenant/schemas";
import { requireAuthenticatedUser } from "@/lib/auth/tenant-context";

export const dynamic = "force-dynamic";

export default async function AccountOrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ store?: string }>;
}) {
  await requireAuthenticatedUser();
  const [{ orderId }, query] = await Promise.all([params, searchParams]);

  const parsedOrderNumber = orderNumberSchema.safeParse(orderId);
  const parsedStoreSlug = query.store ? tenantSlugSchema.safeParse(query.store) : null;

  if (parsedOrderNumber.success && parsedStoreSlug?.success) {
    redirect(`/store/${parsedStoreSlug.data}/orders/${parsedOrderNumber.data.toUpperCase()}`);
  }

  if (!parsedOrderNumber.success && !/^[0-9a-f-]{36}$/i.test(orderId)) {
    notFound();
  }

  return (
    <Card>
      <CardHeader>
        <p className="eyebrow">Guest receipt verification boundary</p>
        <CardTitle className="mt-1 font-editorial text-2xl">
          Direct cross-store order lookup is unavailable
        </CardTitle>
        <CardDescription className="leading-6">
          For tenant isolation and customer privacy, raw order IDs cannot be queried from{" "}
          <code className="font-mono text-foreground">/account/orders</code> without a
          customer-user foreign key in schema 0007.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-border bg-secondary/35 px-4 py-3 text-xs leading-5 text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
          To open a guest receipt, use its store-scoped browser session and enter both the store
          slug and order reference (<code className="font-mono text-foreground">AF-...</code>) on
          the Guest Receipt Lookup page. This does not add the order to your signed-in profile.
          </span>
        </div>
        <Link href="/account/orders">
          <Button variant="outline" className="bg-white">
            Return to order lookup
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}
