import Link from "next/link";
import { ArrowUpRight, Store } from "lucide-react";
import type { ReactNode } from "react";

const primaryLinks = [
  ["About", "/about"],
  ["Features", "/features"],
  ["How it works", "/how-it-works"],
  ["Pricing", "/pricing"],
  ["FAQ", "/faq"],
] as const;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label="SHAHCART home">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Store className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <span>
            <span className="block font-editorial text-xl leading-none tracking-tight">SHAHCART</span>
            <span className="mt-1 hidden text-[0.58rem] uppercase tracking-[0.16em] text-muted-foreground sm:block">YOUR BRAND. YOUR STORE. YOUR EMPIRE.</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-6 lg:flex" aria-label="Main navigation">
          {primaryLinks.map(([label, href]) => (
            <Link key={href} href={href} className="text-sm text-muted-foreground transition-colors hover:text-foreground">{label}</Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 sm:flex">
          <Link href="/login" className="rounded-full px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary">Sign in</Link>
          <Link href="/signup" className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">Create account</Link>
        </div>

        <details className="relative lg:hidden">
          <summary className="cursor-pointer list-none rounded-full border border-border px-4 py-2 text-sm font-medium marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Menu</summary>
          <nav aria-label="Mobile navigation" className="absolute right-0 top-12 z-50 grid w-64 gap-1 rounded-2xl border border-border bg-background p-3 shadow-xl">
            {primaryLinks.map(([label, href]) => (
              <Link key={href} href={href} className="rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-secondary">{label}</Link>
            ))}
            <div className="my-1 border-t border-border" />
            <Link href="/contact" className="rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-secondary">Contact</Link>
            <Link href="/login" className="rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-secondary">Sign in</Link>
            <Link href="/signup" className="rounded-xl bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground">Create account</Link>
          </nav>
        </details>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border/80 bg-white/50">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-10 sm:px-8 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <Link href="/" className="font-editorial text-2xl">SHAHCART</Link>
          <p className="mt-2 text-xs uppercase tracking-[0.16em] text-muted-foreground">YOUR BRAND. YOUR STORE. YOUR EMPIRE.</p>
          <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">An independent fashion-commerce platform in development. Production features depend on the required hosted services and database being configured.</p>
        </div>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-5 gap-y-3 text-sm text-muted-foreground">
          <Link href="/about" className="hover:text-foreground">About</Link>
          <Link href="/features" className="hover:text-foreground">Features</Link>
          <Link href="/pricing" className="hover:text-foreground">Pricing</Link>
          <Link href="/contact" className="hover:text-foreground">Contact</Link>
          <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
          <Link href="/terms" className="hover:text-foreground">Terms</Link>
        </nav>
        <p className="text-xs text-muted-foreground md:col-span-2">© {new Date().getFullYear()} SHAHCART. Product availability is subject to implementation and service configuration.</p>
      </div>
    </footer>
  );
}

export function MarketingPage({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        <section className="border-b border-border/70 bg-white/45">
          <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20">
            <p className="eyebrow">{eyebrow}</p>
            <h1 className="mt-4 max-w-4xl text-5xl leading-[1.05] sm:text-6xl">{title}</h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">{description}</p>
          </div>
        </section>
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="inline-flex items-center gap-2 font-medium text-primary underline-offset-4 hover:underline">{children}<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link>;
}
