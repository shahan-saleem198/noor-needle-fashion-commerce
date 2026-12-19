import { ClipboardList, Info } from "lucide-react";
import { GuestOrderLookupForm } from "@/components/account/guest-order-lookup";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAuthenticatedUser } from "@/lib/auth/tenant-context";

export const dynamic = "force-dynamic";

export default async function AccountOrdersPage() {
  await requireAuthenticatedUser();

  return (
    <div className="space-y-6">
      <header className="border-b border-border pb-6">
        <p className="eyebrow">Customer account</p>
        <h1 className="mt-2 font-editorial text-4xl leading-tight sm:text-5xl">Guest receipts &amp; lookup</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          Open a guest order receipt with its storefront slug and order reference. This page does
          not list orders owned by your signed-in customer profile.
        </p>
      </header>

      <div className="flex items-start gap-3 rounded-xl border border-border bg-secondary/40 px-4 py-3.5 text-xs leading-5 text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          In schema 0007, <code className="font-mono text-foreground">store_orders</code> verifies
          customer ownership strictly via per-store <code className="font-mono text-foreground">httpOnly</code>{" "}
          session tokens (<code className="font-mono text-foreground">customer_session_hash</code>)
          rather than a user-ID foreign key. Cross-device signed-in order history awaits a future
          customer-order linking migration.
        </span>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Guest receipt access</p>
            <CardTitle className="mt-1 text-2xl">Verify a guest order receipt</CardTitle>
            <CardDescription className="mt-1 leading-6">
              We route you to the storefront’s verified receipt URL so your store-scoped{" "}
              <code className="font-mono text-foreground">httpOnly</code> cookie proves ownership on
              the server.
            </CardDescription>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
          </span>
        </CardHeader>
        <CardContent>
          <GuestOrderLookupForm />
        </CardContent>
      </Card>
    </div>
  );
}
