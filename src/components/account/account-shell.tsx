import Link from "next/link";
import { Store, User } from "lucide-react";
import { signOutAction } from "@/app/(auth)/actions";
import { AccountNav } from "@/components/account/account-nav";
import { Button } from "@/components/ui/button";

export function AccountShell({
  userEmail,
  fullName,
  children,
}: {
  userEmail: string;
  fullName: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b border-border/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex min-h-[4.5rem] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Store className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-editorial text-xl leading-none text-foreground">
                SHAHCART
              </span>
              <span className="mt-1 block truncate text-[0.62rem] uppercase tracking-[0.18em] text-muted-foreground">
                Customer account
              </span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="hidden max-w-48 truncate text-xs text-muted-foreground sm:block">
              {fullName || userEmail}
            </span>
            <form action={signOutAction}>
              <input type="hidden" name="redirectTo" value="/login?redirectTo=/account" />
              <Button size="sm" variant="outline" type="submit" className="bg-white">
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 md:grid-cols-[220px_minmax(0,1fr)] lg:gap-8 lg:px-8 lg:py-9">
        <aside className="hidden md:block">
          <div className="sticky top-24 space-y-2">
            <p className="eyebrow mb-3 px-3.5">Account</p>
            <AccountNav layout="sidebar" />
          </div>
        </aside>

        <div className="min-w-0">
          <details className="group mb-5 rounded-xl border border-border bg-white md:hidden">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2">
                <User className="h-4 w-4 text-primary" aria-hidden="true" />
                Account menu
              </span>
              <span className="text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true">
                ⌄
              </span>
            </summary>
            <AccountNav layout="mobile" />
          </details>
          <main className="min-w-0">{children}</main>
        </div>
      </div>
    </div>
  );
}
