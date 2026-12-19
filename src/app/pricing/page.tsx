import Link from "next/link";
import { Check } from "lucide-react";
import { MarketingPage, TextLink } from "@/components/marketing/site-shell";

const plans = [
  {
    name: "Starter",
    tone: "eyebrow-orange",
    audience: "Independent labels",
    price: "$29",
    cadence: "/ month",
    description: "Everything you need to launch your first online fashion store.",
    cta: "Start with Starter",
    href: "/signup",
    featured: false,
    points: [
      "1 isolated brand storefront",
      "Up to 100 products & 10 collections",
      "Native shopping bag & order tracking",
      "2 team member accounts",
      "Standard branding & themes",
    ],
  },
  {
    name: "Growth",
    tone: "eyebrow-violet",
    audience: "Scaling brands",
    price: "$79",
    cadence: "/ month",
    description: "Designed for growing boutiques and active seasonal drops.",
    cta: "Start with Growth",
    href: "/signup",
    featured: true,
    points: [
      "Up to 3 brand storefronts",
      "Unlimited products & lookbooks",
      "Full role-based team access (10 seats)",
      "Custom domain & branding studio",
      "Priority catalog & AI stylist tools",
    ],
  },
  {
    name: "Enterprise",
    tone: "eyebrow-teal",
    audience: "Multi-label groups",
    price: "$199",
    cadence: "/ month",
    description: "Built for fashion houses running multiple brands at scale.",
    cta: "Launch Enterprise",
    href: "/signup",
    featured: false,
    points: [
      "Unlimited brand storefronts",
      "Unlimited team seats & permissions",
      "Dedicated high-capacity image storage",
      "Multi-currency global selling",
      "Priority onboarding & support",
    ],
  },
] as const;

export default function PricingPage() {
  return (
    <MarketingPage
      eyebrow="Pricing"
      eyebrowTone="orange"
      title="Simple plans that grow with your label."
      description="Transparent monthly pricing for solo designers, scaling boutiques, and multi-brand fashion houses. No hidden fees."
    >
      <div className="grid gap-6 lg:grid-cols-3">
        {plans.map((plan) => (
          <article
            key={plan.name}
            className={`flex h-full flex-col rounded-[28px] border p-7 transition-all duration-200 hover:-translate-y-1 sm:p-9 ${
              plan.featured
                ? "border-obsidian bg-obsidian text-frost-white"
                : "border-hairline bg-frost-white text-obsidian hover:border-obsidian"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className={plan.tone}>{plan.audience}</p>
                <h2
                  className={`type-heading-lg mt-1 ${
                    plan.featured ? "text-frost-white" : "text-obsidian"
                  }`}
                >
                  {plan.name}
                </h2>
              </div>
              {plan.featured ? (
                <span className="rounded-[980px] border border-smoke bg-graphite px-3 py-1 text-[11px] font-semibold text-frost-white">
                  Popular
                </span>
              ) : null}
            </div>

            <div className="mt-6 flex items-baseline gap-1.5">
              <span
                className={`num-tabular font-display text-[48px] font-bold leading-none tracking-[-0.02em] ${
                  plan.featured ? "text-frost-white" : "text-obsidian"
                }`}
              >
                {plan.price}
              </span>
              <span className="text-[14px] text-platinum">{plan.cadence}</span>
            </div>

            <p className="type-body mt-3 text-platinum">{plan.description}</p>

            <ul
              className={`mt-7 flex-1 space-y-3 border-t pt-6 ${
                plan.featured ? "border-smoke" : "border-hairline"
              }`}
            >
              {plan.points.map((point) => (
                <li
                  key={point}
                  className={`flex items-start gap-2.5 text-[14px] leading-[1.45] ${
                    plan.featured ? "text-frost-white/90" : "text-obsidian/85"
                  }`}
                >
                  <Check
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      plan.featured ? "text-halo-blue" : "text-apple-blue"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <Link
              href={plan.href}
              className={`mt-8 inline-flex w-full items-center justify-center rounded-[36px] px-5 py-3 text-[14px] font-semibold transition-colors ${
                plan.featured
                  ? "bg-apple-blue text-paper-white hover:bg-[#0077ed]"
                  : "border border-obsidian bg-transparent text-obsidian hover:bg-obsidian hover:text-frost-white"
              }`}
            >
              {plan.cta}
            </Link>
          </article>
        ))}
      </div>

      <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-[28px] bg-frost-white px-7 py-6 sm:flex-row sm:items-center sm:px-9">
        <p className="text-[14px] text-obsidian/80">
          Have questions about plans, stores, or team access?
        </p>
        <TextLink href="/faq">Read our FAQs</TextLink>
      </div>
    </MarketingPage>
  );
}
