import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Lock, Shield, ShoppingBag, Store, User, Users } from "lucide-react";
import {
  BrandGlyph,
  InlineFeatureLink,
  SiteFooter,
  SiteHeader,
} from "@/components/marketing/site-shell";

const stageCards = [
  {
    src: "/images/stage-atelier-bw.jpg",
    alt: "Fashion atelier designer draping structured fabric on a dress form",
    title: "Multi-tenant workspaces.",
    copy: "Each fashion label operates inside its own isolated slug, subdomain, and team boundary with RBAC for owners, admins, merchandisers, and support.",
    position: "object-center",
  },
  {
    src: "/images/stage-stylist-bw.jpg",
    alt: "Stylist hands inspecting tailored wool coats on a minimalist rail",
    title: "Catalog & AI stylist ready.",
    copy: "Structured apparel catalogs, collections, and galleries engineered to power conversational outfit curation, sizing guidance, and tool-calling search.",
    position: "object-center",
  },
  {
    src: "/images/stage-runway-bw.jpg",
    alt: "Minimalist tailored coat silhouette in motion against dark concrete",
    title: "Native cart & checkout.",
    copy: "Server-computed totals, HttpOnly cart sessions, idempotent order creation, and atomic inventory locking designed to keep every brand storefront reliable.",
    position: "object-right",
  },
] as const;

const portals = [
  {
    href: "/login",
    label: "User Login",
    meta: "Email & password authentication",
    role: "ALL USERS",
    icon: User,
  },
  {
    href: "/signup",
    label: "Create Account",
    meta: "Launch a brand or shopper profile",
    role: "ONBOARD",
    icon: Store,
  },
  {
    href: "/account",
    label: "Customer Account",
    meta: "Profile & verified order receipts",
    role: "SHOPPER",
    icon: ShoppingBag,
  },
  {
    href: "/onboarding",
    label: "Merchant Dashboard",
    meta: "Catalog, orders, branding & team",
    role: "BRAND TEAM",
    icon: Users,
  },
  {
    href: "/login?redirectTo=/admin",
    label: "Platform Super Admin",
    meta: "Tenants, users, audit & config",
    role: "SUPER ADMIN",
    icon: Shield,
  },
] as const;

const architectureSpecs = [
  { label: "Stack", value: "Next.js 15 · React 19 · TypeScript" },
  { label: "Isolation", value: "Slug, Subdomain & Server RBAC" },
  { label: "Roles", value: "Owner · Admin · Merchandiser · Support" },
  { label: "Routes", value: "40+ App Router Pages & APIs" },
  { label: "Database", value: "PostgreSQL Schema (7 Migrations)" },
  { label: "Providers", value: "AI · Payments · Storage Adapters" },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-screen bg-pure-black text-frost-white">
      <SiteHeader />

      <main>
        {/* ACT 1 — PURE BLACK HERO STAGE */}
        <section className="relative overflow-hidden bg-pure-black">
          <div className="mx-auto flex min-h-[calc(100svh-104px)] max-w-vitrine flex-col justify-between px-6 pb-14 pt-6 sm:px-10 sm:pb-20 sm:pt-10">
            {/* Centered oversized hero garment floating directly on pure black */}
            <div className="relative mx-auto flex w-full max-w-4xl flex-1 items-center justify-center py-4">
              <div className="relative h-[46svh] min-h-[280px] max-h-[540px] w-full">
                <Image
                  src="/images/hero-garment.jpg"
                  alt="Sculpted obsidian-black tailored wool blazer floating on a pure black studio canvas"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 900px"
                  className="object-contain object-center"
                />
              </div>
            </div>

            {/* Bottom-left hero copy stack */}
            <div className="relative z-10 max-w-3xl">
              <div className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.19px] text-frost-white">
                <BrandGlyph className="h-[18px] w-[18px]" />
                <span>SHAHCART</span>
              </div>
              <h1 className="type-hero mt-4 text-frost-white">
                Built for the label.
                <br />
                Engineered for scale.
              </h1>

              {/* Single filled chromatic CTA (Apple Blue #0071e3) + ghost label */}
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center rounded-[36px] bg-apple-blue px-5 py-2.5 text-[14px] font-semibold tracking-[-0.22px] text-paper-white transition-colors hover:bg-[#0077ed]"
                >
                  Create workspace
                </Link>
                <span className="rounded-[36px] px-5 py-2.5 text-[14px] font-normal tracking-[-0.22px] text-paper-white/85">
                  Multi-tenant fashion commerce SaaS
                </span>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-[14px] tracking-[-0.22px]">
                <Link
                  href="/login"
                  className="inline-flex items-center text-halo-blue hover:underline"
                >
                  User Login
                  <ChevronRight className="ml-0.5 h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/login?redirectTo=/admin"
                  className="inline-flex items-center text-halo-blue hover:underline"
                >
                  Admin Portal Login
                  <ChevronRight className="ml-0.5 h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/onboarding"
                  className="inline-flex items-center text-platinum hover:text-frost-white"
                >
                  Merchant Onboarding
                  <ChevronRight className="ml-0.5 h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ACT 2 — DARK FEATURE STAGES (88–120px vertical gaps) */}
        <section className="stage-gradient py-24 sm:py-32">
          <div className="mx-auto max-w-vitrine px-6 sm:px-10">
            {/* Standalone dark section headline — no eyebrow, no subtitle */}
            <h2 className="type-display max-w-[980px] text-frost-white">
              One platform to launch isolated fashion brands, manage teams, and scale commerce.
            </h2>

            <div className="mt-20 space-y-20 sm:mt-28 sm:space-y-28">
              {stageCards.map((card) => (
                <article
                  key={card.title}
                  className="relative min-h-[420px] overflow-hidden rounded-[28px] bg-obsidian sm:min-h-[540px] lg:min-h-[620px]"
                >
                  <Image
                    src={card.src}
                    alt={card.alt}
                    fill
                    sizes="(max-width: 1440px) 100vw, 1360px"
                    className={`object-cover ${card.position}`}
                  />
                  {/* Subtle left-top darkening solely to guarantee white copy contrast */}
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-br from-pure-black/75 via-pure-black/25 to-transparent"
                    aria-hidden="true"
                  />
                  <div className="relative z-10 max-w-[380px] p-7 sm:p-10">
                    <h3 className="type-heading text-frost-white">{card.title}</h3>
                    <p className="type-body mt-2.5 text-frost-white/90">{card.copy}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ACT 3 — PAPER WHITE DETAIL BANDS (two-column edge-to-edge image + text) */}
        <section className="bg-paper-white text-obsidian">
          {/* Band 1: Catalog & Lookbooks — Signal Orange eyebrow */}
          <div className="mx-auto grid max-w-vitrine items-stretch lg:grid-cols-2">
            <div className="flex flex-col justify-center px-6 py-20 sm:px-12 sm:py-28 lg:px-20">
              <p className="eyebrow-orange">Catalog &amp; Lookbooks</p>
              <h2 className="type-display mt-3 text-obsidian">
                Your collection, staged with precision.
              </h2>
              <p className="type-body-lg mt-6 max-w-[460px] text-platinum">
                Organize fashion products, collections, image galleries, fabric notes, and stock
                counts inside a clean merchant workspace. Draft and live storefront separation keeps
                every launch deliberate.
              </p>
              <div className="mt-10">
                <InlineFeatureLink
                  href="/features"
                  label="Explore platform capabilities"
                  sublabel="Workspace, catalog, storefront & readiness status"
                />
              </div>
            </div>
            <div className="relative min-h-[380px] lg:min-h-[640px]">
              <Image
                src="/images/auth-editorial.jpg"
                alt="Macro detail of obsidian-black tailored wool lapel stitching and brushed gunmetal button"
                fill
                sizes="(max-width: 1024px) 100vw, 720px"
                className="object-cover object-center"
              />
            </div>
          </div>

          {/* Band 2: Commerce & Security — Iris Violet eyebrow (reversed two-column) */}
          <div className="mx-auto grid max-w-vitrine items-stretch lg:grid-cols-2">
            <div className="relative order-2 min-h-[380px] bg-frost-white lg:order-1 lg:min-h-[640px]">
              <Image
                src="/images/light-commerce.jpg"
                alt="Folded monochrome cashmere sweaters beside an unbranded matte white garment box"
                fill
                sizes="(max-width: 1024px) 100vw, 720px"
                className="object-cover object-center"
              />
            </div>
            <div className="order-1 flex flex-col justify-center px-6 py-20 sm:px-12 sm:py-28 lg:order-2 lg:px-20">
              <p className="eyebrow-violet">Commerce &amp; Security</p>
              <h2 className="type-display mt-3 text-obsidian">
                Every price and order verified server-side.
              </h2>
              <p className="type-body-lg mt-6 max-w-[460px] text-platinum">
                Cart totals, stock checks, and order creation are designed to run on the server and
                database — never trusting client payloads. Guest carts use HttpOnly session cookies,
                and online payment providers remain cleanly abstracted.
              </p>
              <div className="mt-10">
                <InlineFeatureLink
                  href="/how-it-works"
                  label="See how SHAHCART works"
                  sublabel="From account creation to isolated storefront checkout"
                />
              </div>
            </div>
          </div>

          {/* Band 3: Access & Administration — Reef Teal eyebrow + Obsidian Portal Console */}
          <div className="mx-auto grid max-w-vitrine items-center gap-12 px-6 py-24 sm:px-12 sm:py-32 lg:grid-cols-2 lg:gap-16 lg:px-20">
            <div>
              <p className="eyebrow-teal">Access &amp; Administration</p>
              <h2 className="type-display mt-3 text-obsidian">
                Every role, one clear doorway.
              </h2>
              <p className="type-body-lg mt-6 max-w-[460px] text-platinum">
                Shoppers, brand owners, merchandisers, support staff, and platform super admins
                each enter through dedicated, server-verified routes with strict tenant boundaries.
              </p>

              {/* Flat specification rows with tabular numerals */}
              <dl className="mt-10 divide-y divide-hairline border-y border-hairline">
                {architectureSpecs.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-baseline justify-between gap-4 py-3 text-[14px]"
                  >
                    <dt className="text-platinum">{item.label}</dt>
                    <dd className="num-tabular text-right font-semibold text-obsidian">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-10 flex flex-col gap-5 sm:flex-row sm:gap-8">
                <InlineFeatureLink
                  href="/login"
                  label="User Login"
                  sublabel="Sign in to account or brand"
                />
                <InlineFeatureLink
                  href="/login?redirectTo=/admin"
                  label="Admin Login"
                  sublabel="Platform Super Admin console"
                />
              </div>
            </div>

            {/* Flat Obsidian Portal Vitrine (echoes DESIGN.md UI preview on dark stage) */}
            <div className="rounded-[28px] bg-obsidian p-7 text-frost-white sm:p-9">
              <div className="flex items-center justify-between border-b border-smoke pb-5">
                <div className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 text-halo-blue" aria-hidden="true" />
                  <span className="text-[14px] font-semibold tracking-[-0.22px]">
                    SHAHCART Portal Directory
                  </span>
                </div>
                <span className="num-tabular text-[12px] text-platinum">
                  5 Routes
                </span>
              </div>

              <ul className="divide-y divide-smoke">
                {portals.map(({ href, label, meta, role, icon: Icon }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="group flex items-center justify-between gap-4 py-5 transition-opacity hover:opacity-80"
                    >
                      <div className="flex items-center gap-4">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[980px] bg-graphite text-frost-white">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-[17px] font-semibold tracking-[-0.28px] text-frost-white">
                            {label}
                          </p>
                          <p className="mt-0.5 text-[13px] text-platinum">{meta}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5">
                        <span className="hidden text-[10px] font-semibold tracking-[0.06em] text-platinum sm:inline">
                          {role}
                        </span>
                        <ChevronRight
                          className="h-4 w-4 text-halo-blue transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex items-center justify-between border-t border-smoke pt-5 text-[12px] text-platinum">
                <span>Protected routes fail closed when auth is unconfigured.</span>
                <Link href="/api/health" className="text-halo-blue hover:underline">
                  /api/health
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ACT 4 — DARK CLOSING STAGE */}
        <section className="bg-pure-black py-24 text-frost-white sm:py-32">
          <div className="mx-auto max-w-vitrine px-6 sm:px-10">
            <h2 className="type-display max-w-3xl text-frost-white">
              Ready to shape your fashion storefront?
            </h2>
            <p className="type-body-lg mt-5 max-w-xl text-platinum">
              Explore the complete SHAHCART interface, review honest readiness status, or sign in
              to your user and admin portals.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center justify-center rounded-[36px] bg-apple-blue px-6 py-3 text-[14px] font-semibold tracking-[-0.22px] text-paper-white transition-colors hover:bg-[#0077ed]"
              >
                Create workspace
              </Link>
              <Link
                href="/features"
                className="inline-flex items-center justify-center rounded-[36px] border border-smoke px-6 py-3 text-[14px] font-semibold tracking-[-0.22px] text-frost-white transition-colors hover:bg-obsidian"
              >
                Explore features
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
