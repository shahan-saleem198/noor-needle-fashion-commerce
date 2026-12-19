import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import {
  BrandLogo,
  InlineFeatureLink,
  SiteFooter,
  SiteHeader,
} from "@/components/marketing/site-shell";

const stageCards = [
  {
    src: "/images/stage-atelier-bw.jpg",
    alt: "Fashion atelier designer draping structured fabric on a dress form",
    title: "Multi-tenant workspaces.",
    copy: "Every fashion label gets its own isolated store, custom branding, and role-based team space for owners, admins, merchandisers, and support.",
    position: "object-center",
  },
  {
    src: "/images/stage-stylist-bw.jpg",
    alt: "Stylist hands inspecting tailored wool coats on a minimalist rail",
    title: "Catalog & AI stylist ready.",
    copy: "Structured apparel catalogs, collections, and lookbooks built to power smart recommendations, sizing help, and effortless discovery.",
    position: "object-center",
  },
  {
    src: "/images/stage-runway-bw.jpg",
    alt: "Minimalist tailored coat silhouette in motion against dark concrete",
    title: "Seamless cart & checkout.",
    copy: "Fast, distraction-free shopping bags, real-time inventory checks, and smooth order tracking that keep your customers coming back.",
    position: "object-right",
  },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-screen bg-pure-black text-frost-white">
      <SiteHeader />

      <main>
        {/* ACT 1 — PURE BLACK HERO STAGE */}
        <section className="relative overflow-hidden bg-pure-black">
          <div className="mx-auto flex min-h-[calc(100svh-76px)] max-w-vitrine flex-col justify-between px-6 pb-14 pt-6 sm:px-10 sm:pb-20 sm:pt-10">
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

            <div className="relative z-10 max-w-3xl">
              <BrandLogo className="h-7 w-auto sm:h-8" priority />
              <h1 className="type-hero mt-5 text-frost-white">
                Built for the label.
                <br />
                Engineered for scale.
              </h1>

              {/* Single filled chromatic CTA (Apple Blue #0071e3) */}
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center rounded-[36px] bg-apple-blue px-6 py-3 text-[14px] font-semibold tracking-[-0.22px] text-paper-white transition-colors hover:bg-[#0077ed]"
                >
                  Create workspace
                </Link>
                <span className="rounded-[36px] px-4 py-2.5 text-[14px] font-normal tracking-[-0.22px] text-paper-white/80">
                  Launch your online fashion store in minutes
                </span>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-[14px] tracking-[-0.22px]">
                <Link
                  href="/store/noor-needle"
                  className="inline-flex items-center text-halo-blue hover:underline"
                >
                  Explore demo store
                  <ChevronRight className="ml-0.5 h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex items-center text-platinum hover:text-frost-white"
                >
                  View pricing
                  <ChevronRight className="ml-0.5 h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ACT 2 — DARK FEATURE STAGES */}
        <section className="stage-gradient py-24 sm:py-32">
          <div className="mx-auto max-w-vitrine px-6 sm:px-10">
            <h2 className="type-display max-w-[980px] text-frost-white">
              One platform to launch isolated fashion brands, manage teams, and scale commerce.
            </h2>

            <div className="mt-20 space-y-20 sm:mt-28 sm:space-y-28">
              {stageCards.map((card) => (
                <article
                  key={card.title}
                  className="group relative min-h-[420px] overflow-hidden rounded-[28px] bg-obsidian sm:min-h-[540px] lg:min-h-[620px]"
                >
                  <Image
                    src={card.src}
                    alt={card.alt}
                    fill
                    sizes="(max-width: 1440px) 100vw, 1360px"
                    className={`object-cover transition-transform duration-700 group-hover:scale-[1.02] ${card.position}`}
                  />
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

        {/* ACT 3 — PAPER WHITE DETAIL BANDS */}
        <section className="bg-paper-white text-obsidian">
          <div className="mx-auto grid max-w-vitrine items-stretch lg:grid-cols-2">
            <div className="flex flex-col justify-center px-6 py-20 sm:px-12 sm:py-28 lg:px-20">
              <p className="eyebrow-orange">Catalog &amp; Lookbooks</p>
              <h2 className="type-display mt-3 text-obsidian">
                Your collection, staged with precision.
              </h2>
              <p className="type-body-lg mt-6 max-w-[460px] text-platinum">
                Organize products, seasonal collections, lookbook galleries, and stock levels from
                one clean workspace tailored for apparel brands.
              </p>
              <div className="mt-10">
                <InlineFeatureLink
                  href="/features"
                  label="Explore platform features"
                  sublabel="Workspaces, catalog, checkout & AI stylist"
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
                Every order verified from bag to doorstep.
              </h2>
              <p className="type-body-lg mt-6 max-w-[460px] text-platinum">
                Keep checkout smooth for shoppers and reliable for your team with automatic stock
                tracking, instant order summaries, and protected store accounts.
              </p>
              <div className="mt-10">
                <InlineFeatureLink
                  href="/how-it-works"
                  label="See how SHAHCART works"
                  sublabel="From account setup to your first customer order"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ACT 4 — DARK CLOSING STAGE */}
        <section className="bg-pure-black py-24 text-frost-white sm:py-32">
          <div className="mx-auto max-w-vitrine px-6 sm:px-10">
            <h2 className="type-display max-w-3xl text-frost-white">
              Ready to launch your fashion storefront?
            </h2>
            <p className="type-body-lg mt-5 max-w-xl text-platinum">
              Create your brand workspace in minutes, organize your collection, and start welcoming
              shoppers with confidence.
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
