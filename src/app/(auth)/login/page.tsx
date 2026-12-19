import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, Shield, ShoppingBag, User } from "lucide-react";
import { AuthForm } from "@/components/auth/auth-form";
import { BrandGlyph } from "@/components/marketing/site-shell";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams: Promise<{ redirectTo?: string; error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const redirectTo = params.redirectTo;
  const isAdmin = Boolean(redirectTo && redirectTo.startsWith("/admin"));
  const isCustomer = Boolean(
    redirectTo && (redirectTo.startsWith("/account") || redirectTo.startsWith("/store/")),
  );
  const isUserDefault = !isAdmin && !isCustomer;

  return (
    <main className="min-h-screen bg-pure-black text-frost-white">
      <div className="mx-auto grid min-h-screen max-w-vitrine lg:grid-cols-[1.08fr_0.92fr]">
        {/* Left — Obsidian Gallery Vitrine */}
        <section className="relative flex min-h-[280px] flex-col justify-between overflow-hidden bg-pure-black p-7 sm:p-12 lg:p-14">
          <Image
            src="/images/auth-editorial.jpg"
            alt="Macro detail of obsidian-black tailored wool lapel stitching"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 55vw"
            className="object-cover object-center opacity-55"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-pure-black via-pure-black/50 to-pure-black/40"
            aria-hidden="true"
          />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-frost-white transition-opacity hover:opacity-80"
            >
              <BrandGlyph className="h-[18px] w-[18px]" />
              <span className="font-display text-[13px] font-semibold tracking-[0.06em]">
                SHAHCART
              </span>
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
            <p className={isAdmin ? "eyebrow-teal" : isCustomer ? "eyebrow-violet" : "eyebrow-orange"}>
              {isAdmin
                ? "Platform Governance"
                : isCustomer
                  ? "Shopper Portal"
                  : "Access Portal"}
            </p>
            <h1 className="type-display mt-3 text-frost-white">
              {isAdmin
                ? "Control the platform cleanly."
                : isCustomer
                  ? "Return to your orders."
                  : "One doorway to your label."}
            </h1>
            <p className="type-body-lg mt-4 max-w-md text-frost-white/75">
              {isAdmin
                ? "Inspect tenants, verify users, monitor audit records, and check live service readiness."
                : isCustomer
                  ? "Review your profile, order receipts, and verified delivery updates across SHAHCART brands."
                  : "Sign in to manage isolated brand workspaces, catalogs, team permissions, and storefronts."}
            </p>
          </div>

          <p className="relative z-10 mt-10 hidden text-[12px] tracking-[-0.12px] text-platinum lg:block">
            Sessions are verified server-side using HttpOnly cookies. Zero tokens in localStorage.
          </p>
        </section>

        {/* Right — Paper White Form Stage */}
        <section className="flex flex-col justify-center bg-paper-white px-6 py-12 text-obsidian sm:px-12 lg:px-16">
          <div className="mx-auto w-full max-w-md">
            {/* Pill Portal Switcher (980px radius) */}
            <nav
              aria-label="Select login portal"
              className="mb-10 grid grid-cols-3 gap-1 rounded-[980px] border border-hairline bg-frost-white p-1"
            >
              <Link
                href="/login"
                className={`inline-flex items-center justify-center gap-1.5 rounded-[980px] px-3 py-2 text-[12px] font-semibold transition-colors ${
                  isUserDefault
                    ? "bg-obsidian text-frost-white"
                    : "text-obsidian/70 hover:text-obsidian"
                }`}
              >
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                User
              </Link>
              <Link
                href="/login?redirectTo=/account"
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
                className={`inline-flex items-center justify-center gap-1.5 rounded-[980px] px-3 py-2 text-[12px] font-semibold transition-colors ${
                  isAdmin
                    ? "bg-obsidian text-frost-white"
                    : "text-obsidian/70 hover:text-obsidian"
                }`}
              >
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                Admin
              </Link>
            </nav>

            <AuthForm mode="login" redirectTo={redirectTo} initialError={params.error} />

            <details className="mt-8 rounded-[10px] border border-hairline bg-frost-white p-4 text-[12px] text-obsidian">
              <summary className="cursor-pointer font-semibold tracking-[-0.12px]">
                Demo credentials (Neon PostgreSQL)
              </summary>
              <dl className="mt-3 space-y-2 border-t border-hairline pt-3 text-[12px] leading-[1.45]">
                <div>
                  <dt className="font-semibold text-reef-teal">Platform Super Admin</dt>
                  <dd className="num-tabular text-platinum">admin@shahcart.demo · Admin@Shahcart2026!</dd>
                </div>
                <div>
                  <dt className="font-semibold text-signal-orange">Brand Owner (Noor &amp; Needle)</dt>
                  <dd className="num-tabular text-platinum">owner@shahcart.demo · Owner@Shahcart2026!</dd>
                </div>
                <div>
                  <dt className="font-semibold text-obsidian">Merchandiser / Staff</dt>
                  <dd className="num-tabular text-platinum">staff@shahcart.demo · Staff@Shahcart2026!</dd>
                </div>
                <div>
                  <dt className="font-semibold text-iris-violet">Shopper / Customer</dt>
                  <dd className="num-tabular text-platinum">shopper@shahcart.demo · Shopper@Shahcart2026!</dd>
                </div>
              </dl>
            </details>
          </div>
        </section>
      </div>
    </main>
  );
}
