import Link from "next/link";
import { ArrowUpRight, ClipboardList, ShieldCheck, Store, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAuthenticatedUser } from "@/lib/auth/tenant-context";
import { ProfileService } from "@/services/profile.service";

export const dynamic = "force-dynamic";

export default async function AccountOverviewPage() {
  const { supabase, user } = await requireAuthenticatedUser();
  const profile = await ProfileService.getMyProfile(supabase, user.id).catch(() => null);

  return (
    <div className="space-y-7">
      <header className="border-b border-border pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <p className="eyebrow">Customer account</p>
          <Badge variant="secondary">Signed-in customer</Badge>
        </div>
        <h1 className="mt-2 font-editorial text-4xl leading-tight sm:text-5xl">
          Welcome, {profile?.full_name || user.email}.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          Manage your personal profile. Guest receipts are verified separately using the relevant
          storefront browser session and are not attached to this account. Customer accounts remain
          strictly separate from brand vendor workspaces.
        </p>
      </header>

      <div className="grid gap-5 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary">
              <ClipboardList className="h-5 w-5" aria-hidden="true" />
            </span>
            <CardTitle className="text-xl">Order lookup &amp; receipts</CardTitle>
            <CardDescription className="leading-6">
              Verify a guest receipt with its store slug and order reference. Signing in does not
              create cross-device order history.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/account/orders">
              <Button variant="outline" className="bg-white">
                Open order lookup
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary">
              <User className="h-5 w-5" aria-hidden="true" />
            </span>
            <CardTitle className="text-xl">Profile details</CardTitle>
            <CardDescription className="leading-6">
              Signed in as <span className="font-medium text-foreground">{user.email}</span>. Update
              your display name or avatar URL.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/account/profile">
              <Button variant="outline" className="bg-white">
                Manage profile
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Account boundaries</p>
            <CardTitle className="mt-1 text-lg">Role separation &amp; merchant workspaces</CardTitle>
            <CardDescription className="mt-1 leading-6">
              Signing up as a customer never grants vendor, admin, or platform permissions.
            </CardDescription>
          </div>
          <ShieldCheck className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        </CardHeader>
        <CardContent className="border-t border-border/70 pt-4">
          <Link
            href="/onboarding"
            className="inline-flex items-center gap-2 text-xs font-semibold text-primary underline-offset-4 hover:underline"
          >
            <Store className="h-3.5 w-3.5" aria-hidden="true" />
            Looking to manage a fashion brand? Open brand workspaces
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
