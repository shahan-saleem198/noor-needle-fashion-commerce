import Link from "next/link";
import { ArrowUpRight, ChevronRight, Lock, Menu, Shield, User } from "lucide-react";
import type { ReactNode } from "react";

const primaryLinks = [
  ["Features", "/features"],
  ["How it works", "/how-it-works"],
  ["About", "/about"],
  ["Pricing", "/pricing"],
  ["FAQ", "/faq"],
  ["Contact", "/contact"],
] as const;

export function BrandGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M5 7.5L12 3L19 7.5V16.5L12 21L5 16.5V7.5Z"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M9.5 10.5C9.5 9.1 10.6 8 12 8C13.4 8 14.5 9.1 14.5 10.5C14.5 12.2 12 12.6 12 14.5V15.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PromoBanner() {
  return (
    <div className="bg-obsidian text-frost-white">
      <div className="mx-auto flex max-w-vitrine items-center justify-center gap-1.5 px-5 py-2 text-center text-[12px] font-normal leading-[1.33] tracking-[-0.12px]">
        <span className="text-frost-white/90">
          SHAHCART — Multi-Tenant AI Fashion Commerce SaaS. Platform live on Next.js 15 &amp; Vercel.
        </span>
        <Link
          href="/how-it-works"
          className="inline-flex shrink-0 items-center text-halo-blue hover:underline"
        >
          See architecture
          <ChevronRight className="ml-0.5 h-3 w-3" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

export function SiteHeader() {
  return (
    <>
      <PromoBanner />
      <header className="sticky top-0 z-50 w-full bg-pure-black/80 px-4 py-2.5 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex max-w-vitrine items-center justify-between gap-3 rounded-[980px] border border-smoke/70 bg-pure-black/90 px-4 py-2 sm:px-5">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 text-frost-white transition-opacity hover:opacity-80"
            aria-label="SHAHCART home"
          >
            <BrandGlyph className="h-[18px] w-[18px]" />
            <span className="font-display text-[13px] font-semibold tracking-[0.06em]">
              SHAHCART
            </span>
          </Link>

          <nav
            className="hidden items-center gap-6 lg:flex"
            aria-label="Primary navigation"
          >
            {primaryLinks.map(([label, href]) => (
              <Link
                key={href}
                href={href}
                className="text-[12px] font-normal leading-none tracking-[-0.12px] text-frost-white/80 transition-colors hover:text-frost-white"
              >
                {label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-2 sm:flex">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-[980px] px-3 py-1.5 text-[12px] font-normal text-frost-white/85 transition-colors hover:bg-graphite hover:text-frost-white"
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              User Login
            </Link>
            <Link
              href="/login?redirectTo=/admin"
              className="inline-flex items-center gap-1.5 rounded-[980px] border border-smoke px-3 py-1.5 text-[12px] font-normal text-frost-white/85 transition-colors hover:border-silver-mist hover:text-frost-white"
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              Admin
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center rounded-[36px] bg-apple-blue px-3.5 py-1.5 text-[12px] font-semibold tracking-[-0.12px] text-paper-white transition-colors hover:bg-[#0077ed]"
            >
              Sign up
            </Link>
          </div>

          <details className="relative lg:hidden">
            <summary
              aria-label="Toggle navigation menu"
              className="flex h-8 w-8 cursor-pointer list-none items-center justify-center rounded-[980px] border border-smoke text-frost-white marker:hidden hover:bg-graphite"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </summary>
            <nav
              aria-label="Mobile navigation"
              className="absolute right-0 top-11 z-50 grid w-64 gap-1 rounded-[28px] border border-smoke bg-obsidian p-4 text-frost-white"
            >
              {primaryLinks.map(([label, href]) => (
                <Link
                  key={href}
                  href={href}
                  className="rounded-[10px] px-3 py-2.5 text-[14px] text-frost-white/85 hover:bg-graphite hover:text-frost-white"
                >
                  {label}
                </Link>
              ))}
              <div className="my-2 border-t border-smoke" />
              <Link
                href="/login"
                className="flex items-center gap-2 rounded-[10px] px-3 py-2.5 text-[14px] text-frost-white hover:bg-graphite"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                User Login
              </Link>
              <Link
                href="/login?redirectTo=/admin"
                className="flex items-center gap-2 rounded-[10px] px-3 py-2.5 text-[14px] text-frost-white hover:bg-graphite"
              >
                <Shield className="h-4 w-4" aria-hidden="true" />
                Admin Login
              </Link>
              <Link
                href="/onboarding"
                className="flex items-center gap-2 rounded-[10px] px-3 py-2.5 text-[14px] text-halo-blue hover:bg-graphite"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                Merchant Onboarding
              </Link>
              <Link
                href="/signup"
                className="mt-2 rounded-[36px] bg-apple-blue px-4 py-2.5 text-center text-[14px] font-semibold text-paper-white"
              >
                Create workspace
              </Link>
            </nav>
          </details>
        </div>
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-smoke/50 bg-pure-black text-platinum">
      <div className="mx-auto max-w-vitrine px-6 py-16 sm:px-10">
        <div className="mb-10 border-b border-smoke/50 pb-8 text-[12px] leading-[1.6] tracking-[-0.12px] text-platinum">
          <p>
            1. SHAHCART is an active multi-tenant fashion commerce SaaS platform built on Next.js 15,
            React 19, TypeScript, and PostgreSQL. Hosted database persistence, direct object storage,
            live payment processing, and conversational AI stylist tool calling are clearly flagged
            by readiness state across every screen.
          </p>
          <p className="mt-2">
            2. User Login (`/login`), Customer Account (`/account`), Merchant Dashboard (`/onboarding`),
            and Platform Super Admin (`/admin`) enforce server-side session verification and
            fail-closed route protection.
          </p>
        </div>

        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <h3 className="text-[12px] font-semibold text-frost-white">Platform</h3>
            <ul className="mt-4 space-y-2.5 text-[12px]">
              <li><Link href="/" className="hover:text-frost-white">Overview</Link></li>
              <li><Link href="/features" className="hover:text-frost-white">Features &amp; Capabilities</Link></li>
              <li><Link href="/how-it-works" className="hover:text-frost-white">How It Works</Link></li>
              <li><Link href="/pricing" className="hover:text-frost-white">Pricing</Link></li>
              <li><Link href="/faq" className="hover:text-frost-white">FAQ</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-[12px] font-semibold text-frost-white">Access &amp; Logins</h3>
            <ul className="mt-4 space-y-2.5 text-[12px]">
              <li><Link href="/login" className="hover:text-frost-white">User Login</Link></li>
              <li><Link href="/signup" className="hover:text-frost-white">Create Account</Link></li>
              <li><Link href="/forgot-password" className="hover:text-frost-white">Forgot Password</Link></li>
              <li><Link href="/account" className="hover:text-frost-white">Customer Account</Link></li>
              <li><Link href="/onboarding" className="hover:text-frost-white">Merchant Workspace</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-[12px] font-semibold text-frost-white">Administration</h3>
            <ul className="mt-4 space-y-2.5 text-[12px]">
              <li><Link href="/login?redirectTo=/admin" className="hover:text-frost-white">Platform Admin Login</Link></li>
              <li><Link href="/admin" className="hover:text-frost-white">Super Admin Console</Link></li>
              <li><Link href="/admin/tenants" className="hover:text-frost-white">Tenants Directory</Link></li>
              <li><Link href="/admin/users" className="hover:text-frost-white">Users &amp; Roles</Link></li>
              <li><Link href="/admin/config" className="hover:text-frost-white">Integration Status</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-[12px] font-semibold text-frost-white">Company &amp; Legal</h3>
            <ul className="mt-4 space-y-2.5 text-[12px]">
              <li><Link href="/about" className="hover:text-frost-white">About SHAHCART</Link></li>
              <li><Link href="/contact" className="hover:text-frost-white">Contact</Link></li>
              <li><Link href="/privacy" className="hover:text-frost-white">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-frost-white">Terms of Service</Link></li>
              <li><Link href="/api/health" className="hover:text-frost-white">System Health JSON</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-smoke/50 pt-6 text-[12px] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-frost-white">
            <BrandGlyph className="h-4 w-4" />
            <span className="font-semibold tracking-[0.04em]">SHAHCART</span>
            <span className="text-platinum">— Your Brand. Your Store. Your Empire.</span>
          </div>
          <p className="num-tabular text-platinum">
            © {new Date().getFullYear()} SHAHCART. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}

export function InlineFeatureLink({
  href,
  label,
  sublabel,
  dark = false,
}: {
  href: string;
  label: string;
  sublabel?: string;
  dark?: boolean;
}) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-3.5 transition-opacity hover:opacity-80"
    >
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[980px] border ${
          dark
            ? "border-smoke text-frost-white"
            : "border-hairline text-obsidian"
        }`}
      >
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="flex flex-col leading-tight">
        <span
          className={`text-[17px] font-semibold tracking-[-0.28px] ${
            dark ? "text-frost-white" : "text-obsidian"
          }`}
        >
          {label}
        </span>
        {sublabel ? (
          <span className="mt-0.5 text-[14px] font-normal text-platinum">
            {sublabel}
          </span>
        ) : null}
      </span>
    </Link>
  );
}

export function MarketingPage({
  eyebrow,
  eyebrowTone = "orange",
  title,
  description,
  children,
}: {
  eyebrow: string;
  eyebrowTone?: "orange" | "violet" | "teal";
  title: string;
  description: string;
  children: ReactNode;
}) {
  const eyebrowClass =
    eyebrowTone === "violet"
      ? "eyebrow-violet"
      : eyebrowTone === "teal"
        ? "eyebrow-teal"
        : "eyebrow-orange";

  return (
    <div className="min-h-screen bg-paper-white text-obsidian">
      <SiteHeader />
      <main>
        {/* Dark gallery opener following DESIGN.md cadence */}
        <section className="stage-gradient text-frost-white">
          <div className="mx-auto max-w-vitrine px-6 py-20 sm:px-10 sm:py-28">
            <p className={eyebrowClass}>{eyebrow}</p>
            <h1 className="type-display mt-4 max-w-4xl text-frost-white">{title}</h1>
            <p className="type-body-lg mt-6 max-w-2xl text-platinum">{description}</p>
          </div>
        </section>

        {/* Crisp Paper White detail band */}
        <section className="bg-paper-white">
          <div className="mx-auto max-w-vitrine px-6 py-20 sm:px-10 sm:py-24">
            {children}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

export function TextLink({
  href,
  children,
  dark = false,
}: {
  href: string;
  children: ReactNode;
  dark?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-1.5 text-[14px] font-semibold tracking-[-0.22px] underline-offset-4 hover:underline ${
        dark ? "text-halo-blue" : "text-link-blue"
      }`}
    >
      {children}
      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
    </Link>
  );
}
