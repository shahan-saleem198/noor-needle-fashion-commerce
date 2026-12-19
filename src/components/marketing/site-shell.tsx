import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ChevronDown, Menu, Shield, ShoppingBag, Store, User } from "lucide-react";
import type { ReactNode } from "react";

const primaryLinks = [
  ["Features", "/features"],
  ["How it works", "/how-it-works"],
  ["About", "/about"],
  ["Pricing", "/pricing"],
  ["FAQ", "/faq"],
] as const;

export function BrandLogo({
  className = "h-6 w-auto",
  priority = false,
}: {
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src="/images/shahcart-logo.png"
      alt="SHAHCART"
      width={648}
      height={134}
      priority={priority}
      className={className}
    />
  );
}

export function BrandGlyph({ className = "h-6 w-auto" }: { className?: string }) {
  return <BrandLogo className={className} />;
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 w-full bg-pure-black/85 px-4 py-3 backdrop-blur-xl sm:px-6">
      <div className="mx-auto flex max-w-vitrine items-center justify-between gap-3 rounded-[980px] border border-smoke/70 bg-pure-black/95 px-4 py-2 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center transition-opacity hover:opacity-85"
          aria-label="SHAHCART home"
        >
          <BrandLogo className="h-[22px] w-auto sm:h-[26px]" priority />
        </Link>

        <nav
          className="hidden items-center gap-7 lg:flex"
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

        <div className="hidden items-center gap-2.5 sm:flex">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-[980px] px-3.5 py-1.5 text-[12px] font-normal text-frost-white/85 transition-colors hover:bg-graphite hover:text-frost-white"
          >
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            User Login
          </Link>

          {/* Sign up pill dropdown with Merchant, Shopper & Admin options */}
          <details className="group relative">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-[36px] bg-apple-blue px-4 py-1.5 text-[12px] font-semibold tracking-[-0.12px] text-paper-white transition-colors marker:hidden hover:bg-[#0077ed]">
              Sign up
              <ChevronDown
                className="h-3.5 w-3.5 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div
              role="menu"
              aria-label="Choose account type"
              className="absolute right-0 top-11 z-50 w-64 rounded-[28px] border border-smoke bg-obsidian p-2.5 text-frost-white"
            >
              <Link
                href="/signup"
                role="menuitem"
                className="flex items-start gap-3 rounded-[10px] px-3.5 py-3 transition-colors hover:bg-graphite"
              >
                <Store className="mt-0.5 h-4 w-4 shrink-0 text-signal-orange" aria-hidden="true" />
                <span>
                  <span className="block text-[13px] font-semibold text-frost-white">
                    Merchant
                  </span>
                  <span className="block text-[11px] text-platinum">
                    Launch &amp; manage a brand store
                  </span>
                </span>
              </Link>
              <Link
                href="/signup?redirectTo=/account"
                role="menuitem"
                className="flex items-start gap-3 rounded-[10px] px-3.5 py-3 transition-colors hover:bg-graphite"
              >
                <ShoppingBag className="mt-0.5 h-4 w-4 shrink-0 text-iris-violet" aria-hidden="true" />
                <span>
                  <span className="block text-[13px] font-semibold text-frost-white">
                    Shopper
                  </span>
                  <span className="block text-[11px] text-platinum">
                    Browse stores &amp; track orders
                  </span>
                </span>
              </Link>
              <div className="my-1.5 border-t border-smoke/70" />
              <Link
                href="/login?redirectTo=/admin"
                role="menuitem"
                className="flex items-start gap-3 rounded-[10px] px-3.5 py-3 transition-colors hover:bg-graphite"
              >
                <Shield className="mt-0.5 h-4 w-4 shrink-0 text-reef-teal" aria-hidden="true" />
                <span>
                  <span className="block text-[13px] font-semibold text-frost-white">
                    Admin
                  </span>
                  <span className="block text-[11px] text-platinum">
                    Platform administrator access
                  </span>
                </span>
              </Link>
            </div>
          </details>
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
            <p className="px-3 pt-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-platinum">
              Sign up as
            </p>
            <Link
              href="/signup"
              className="flex items-center gap-2 rounded-[10px] px-3 py-2.5 text-[14px] text-frost-white hover:bg-graphite"
            >
              <Store className="h-4 w-4 text-signal-orange" aria-hidden="true" />
              Merchant
            </Link>
            <Link
              href="/signup?redirectTo=/account"
              className="flex items-center gap-2 rounded-[10px] px-3 py-2.5 text-[14px] text-frost-white hover:bg-graphite"
            >
              <ShoppingBag className="h-4 w-4 text-iris-violet" aria-hidden="true" />
              Shopper
            </Link>
            <Link
              href="/login?redirectTo=/admin"
              className="flex items-center gap-2 rounded-[10px] px-3 py-2.5 text-[14px] text-frost-white hover:bg-graphite"
            >
              <Shield className="h-4 w-4 text-reef-teal" aria-hidden="true" />
              Admin
            </Link>
          </nav>
        </details>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-smoke/50 bg-pure-black text-platinum">
      <div className="mx-auto max-w-vitrine px-6 py-14 sm:px-10">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <h3 className="text-[12px] font-semibold text-frost-white">Platform</h3>
            <ul className="mt-4 space-y-2.5 text-[12px]">
              <li><Link href="/" className="hover:text-frost-white">Overview</Link></li>
              <li><Link href="/features" className="hover:text-frost-white">Features</Link></li>
              <li><Link href="/how-it-works" className="hover:text-frost-white">How It Works</Link></li>
              <li><Link href="/pricing" className="hover:text-frost-white">Pricing</Link></li>
              <li><Link href="/faq" className="hover:text-frost-white">FAQ</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-[12px] font-semibold text-frost-white">Accounts</h3>
            <ul className="mt-4 space-y-2.5 text-[12px]">
              <li><Link href="/login" className="hover:text-frost-white">User Login</Link></li>
              <li><Link href="/signup" className="hover:text-frost-white">Merchant Sign Up</Link></li>
              <li><Link href="/signup?redirectTo=/account" className="hover:text-frost-white">Shopper Sign Up</Link></li>
              <li><Link href="/login?redirectTo=/admin" className="hover:text-frost-white">Admin Access</Link></li>
              <li><Link href="/forgot-password" className="hover:text-frost-white">Reset Password</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-[12px] font-semibold text-frost-white">Company</h3>
            <ul className="mt-4 space-y-2.5 text-[12px]">
              <li><Link href="/about" className="hover:text-frost-white">About SHAHCART</Link></li>
              <li><Link href="/store/noor-needle" className="hover:text-frost-white">Demo Storefront</Link></li>
              <li><Link href="/privacy" className="hover:text-frost-white">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-frost-white">Terms of Service</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-smoke/50 pt-6 text-[12px] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <BrandLogo className="h-5 w-auto" />
            <span className="text-platinum">Your Brand. Your Store. Your Empire.</span>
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
        <section className="stage-gradient text-frost-white">
          <div className="mx-auto max-w-vitrine px-6 py-20 sm:px-10 sm:py-28">
            <p className={eyebrowClass}>{eyebrow}</p>
            <h1 className="type-display mt-4 max-w-4xl text-frost-white">{title}</h1>
            <p className="type-body-lg mt-6 max-w-2xl text-platinum">{description}</p>
          </div>
        </section>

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
