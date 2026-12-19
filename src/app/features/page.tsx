import Link from "next/link";
import { MarketingPage, TextLink } from "@/components/marketing/site-shell";

const features = [
  {
    n: "01",
    tone: "eyebrow-orange",
    label: "Tenancy & RBAC",
    title: "Isolated brand workspaces",
    text: "Route and role boundaries for owners, admins, merchandisers, and support staff. Includes onboarding, team invitations, and strict server-side tenant context verification.",
    status: "UI & service layer present · hosted DB migration pending",
  },
  {
    n: "02",
    tone: "eyebrow-violet",
    label: "Catalog & Storefront",
    title: "Structured apparel catalog",
    text: "Products, collections, lookbooks, image galleries, and CSV import interfaces paired with public storefront routes under /store/[slug].",
    status: "UI & schema present · direct Blob upload pending",
  },
  {
    n: "03",
    tone: "eyebrow-teal",
    label: "Commerce Engine",
    title: "Native cart & checkout",
    text: "HttpOnly cookie-based cart sessions, server-computed totals, idempotent order creation RPCs, and atomic inventory locking without external redirects.",
    status: "Interface & SQL RPC ready · payments not configured",
  },
  {
    n: "04",
    tone: "eyebrow-orange",
    label: "AI Stylist Roadmap",
    title: "Conversational styling assistant",
    text: "Planned tool-calling fashion assistant architecture designed for catalog search, outfit bundles, size guidance, and tenant-scoped cart actions.",
    status: "Specified in architecture · not yet implemented",
  },
  {
    n: "05",
    tone: "eyebrow-violet",
    label: "User & Admin Access",
    title: "Dedicated login portals",
    text: "Separate user sign-in (/login), signup (/signup), password recovery, customer account (/account), merchant dashboard (/onboarding), and Platform Super Admin (/admin).",
    status: "Fail-closed middleware live on Vercel",
  },
] as const;

export default function FeaturesPage() {
  return (
    <MarketingPage
      eyebrow="Product capabilities"
      eyebrowTone="orange"
      title="The architecture behind modern fashion commerce."
      description="A status-aware breakdown of every module inside SHAHCART — distinguishing live deployment behavior from backend integrations awaiting setup."
    >
      <div className="divide-y divide-hairline border-y border-hairline">
        {features.map((feature) => (
          <article
            key={feature.n}
            className="grid gap-6 py-10 md:grid-cols-[200px_1fr_auto] md:items-start md:gap-10"
          >
            <div>
              <span className="num-tabular text-[12px] font-semibold text-platinum">
                {feature.n}
              </span>
              <p className={`${feature.tone} mt-1`}>{feature.label}</p>
            </div>
            <div className="max-w-2xl">
              <h2 className="type-heading-lg text-obsidian">{feature.title}</h2>
              <p className="type-body-lg mt-3 text-platinum">{feature.text}</p>
            </div>
            <div className="md:max-w-[260px] md:text-right">
              <span className="inline-flex rounded-[980px] bg-frost-white px-3.5 py-1.5 text-[12px] font-semibold text-obsidian">
                {feature.status}
              </span>
            </div>
          </article>
        ))}
      </div>

      <div className="mt-16 flex flex-col items-start justify-between gap-6 rounded-[28px] bg-obsidian p-8 text-frost-white sm:flex-row sm:items-center sm:p-10">
        <div>
          <p className="eyebrow">Next step</p>
          <p className="type-heading mt-2 text-frost-white">
            Inspect the user, merchant, and admin flows.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <TextLink href="/how-it-works" dark>
            How it works
          </TextLink>
          <Link
            href="/login"
            className="inline-flex items-center rounded-[36px] bg-apple-blue px-5 py-2.5 text-[14px] font-semibold text-paper-white hover:bg-[#0077ed]"
          >
            Open login
          </Link>
        </div>
      </div>
    </MarketingPage>
  );
}
