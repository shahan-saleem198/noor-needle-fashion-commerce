import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, Shield, ShoppingBag, Store } from "lucide-react";
import { AuthForm } from "@/components/auth/auth-form";
import { BrandLogo } from "@/components/marketing/site-shell";

export const dynamic = "force-dynamic";

interface SignUpPageProps {
  searchParams: Promise<{ redirectTo?: string; error?: string }>;
}

export default async function SignUpPage({ searchParams }: SignUpPageProps) {
  const params = await searchParams;
  const redirectTo = params.redirectTo;
  const isCustomer = Boolean(
    redirectTo && (redirectTo.startsWith("/account") || redirectTo.startsWith("/store/")),
  );

  return (
    <main className="min-h-screen bg-pure-black text-frost-white">
      <div className="mx-auto grid min-h-screen max-w-vitrine lg:grid-cols-[1.08fr_0.92fr]">
        {/* Left — Obsidian Monochrome Atelier Stage */}
        <section className="relative flex min-h-[280px] flex-col justify-between overflow-hidden bg-pure-black p-7 sm:p-12 lg:p-14">
          <Image
            src="/images/stage-atelier-bw.jpg"
            alt="Fashion atelier designer draping structured fabric on a minimalist dress form"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 55vw"
            className="object-cover object-center opacity-60"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-pure-black via-pure-black/45 to-pure-black/40"
            aria-hidden="true"
          />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex items-center transition-opacity hover:opacity-85"
              aria-label="SHAHCART home"
            >
              <BrandLogo className="h-6 w-auto" priority />
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-[980px] border border-smoke bg-pure-black/60 px-3.5 py-1.5 text-[12px] text-frost-white/85 backdrop-blur-md transition-colors hover:border-silver-mist hover:text-frost-white"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to site
            </Link>
          </div>

          <div className="relative z-10 mt-14 max-w-lg lg:mt-0">
            <p className={isCustomer ? "eyebrow-violet" : "eyebrow-orange"}>
              {isCustomer ? "Shopper Registration" : "Launch Your Label"}
            </p>
            <h1 className="type-display mt-3 text-frost-white">
              Your brand. Your store. Your empire.
            </h1>
            <p className="type-body-lg mt-4 max-w-md text-frost-white/75">
              Create your account to launch an isolated fashion storefront, invite your team with
              roles, or track verified orders across SHAHCART stores.
            </p>
          </div>

          <p className="relative z-10 mt-10 hidden text-[12px] tracking-[-0.12px] text-platinum lg:block">
            Multi-tenant workspace isolation built in from day one.
          </p>
        </section>

        {/* Right — Paper White Form Stage */}
        <section className="flex flex-col justify-center bg-paper-white px-6 py-12 text-obsidian sm:px-12 lg:px-16">
          <div className="mx-auto w-full max-w-md">
            <nav
              aria-label="Account type"
              className="mb-10 grid grid-cols-3 gap-1 rounded-[980px] border border-hairline bg-frost-white p-1"
            >
              <Link
                href="/signup"
                className={`inline-flex items-center justify-center gap-1.5 rounded-[980px] px-3 py-2 text-[12px] font-semibold transition-colors ${
                  !isCustomer
                    ? "bg-obsidian text-frost-white"
                    : "text-obsidian/70 hover:text-obsidian"
                }`}
              >
                <Store className="h-3.5 w-3.5" aria-hidden="true" />
                Merchant
              </Link>
              <Link
                href="/signup?redirectTo=/account"
                className={`inline-flex items-center justify-center gap-1.5 rounded-[980px] px-3 py-2 text-[12px] font-semibold transition-colors ${
                  isCustomer
                    ? "bg-obsidian text-frost-white"
                    : "text-obsidian/70 hover:text-obsidian"
                }`}
              >
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                Shopper
              </Link>
              <Link
                href="/login?redirectTo=/admin"
                className="inline-flex items-center justify-center gap-1.5 rounded-[980px] px-3 py-2 text-[12px] font-semibold text-obsidian/70 transition-colors hover:text-obsidian"
              >
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                Admin
              </Link>
            </nav>

            <AuthForm mode="signup" redirectTo={redirectTo} initialError={params.error} />
          </div>
        </section>
      </div>
    </main>
  );
}
