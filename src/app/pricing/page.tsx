import Link from "next/link";
import { MarketingPage, TextLink } from "@/components/marketing/site-shell";

const plannedTiers = [
  {
    name: "Starter",
    tone: "eyebrow-orange",
    label: "Independent labels",
    summary: "Single isolated storefront, catalog management, native cart, and foundational team access.",
    status: "Price unpublished",
  },
  {
    name: "Growth",
    tone: "eyebrow-violet",
    label: "Scaling brands",
    summary: "Multi-role team permissions, collections, lookbooks, custom domain readiness, and order operations.",
    status: "Price unpublished",
  },
  {
    name: "Enterprise",
    tone: "eyebrow-teal",
    label: "Multi-label groups",
    summary: "Dedicated database & storage quotas, pluggable payment/AI adapters, and Super Admin governance.",
    status: "Price unpublished",
  },
] as const;

export default function PricingPage() {
  return (
    <MarketingPage
      eyebrow="Pricing"
      eyebrowTone="orange"
      title="Plans will be published when billing is real."
      description="No subscription prices, trials, or plan limits have been verified yet. SHAHCART reflects honest billing status rather than invented numbers."
    >
      <div className="divide-y divide-hairline border-y border-hairline">
        {plannedTiers.map((tier) => (
          <section
            key={tier.name}
            className="grid gap-6 py-10 md:grid-cols-[200px_1fr_auto] md:items-center md:gap-10"
          >
            <div>
              <p className={tier.tone}>{tier.label}</p>
              <h2 className="type-heading-lg mt-1 text-obsidian">{tier.name}</h2>
            </div>
            <p className="type-body-lg max-w-xl text-platinum">{tier.summary}</p>
            <span className="num-tabular inline-flex w-fit rounded-[980px] bg-frost-white px-4 py-2 text-[12px] font-semibold text-obsidian">
              {tier.status}
            </span>
          </section>
        ))}
      </div>

      <div className="mt-14 flex flex-col items-start justify-between gap-6 rounded-[28px] bg-obsidian p-8 text-frost-white sm:flex-row sm:items-center sm:p-10">
        <div>
          <p className="eyebrow">Billing status</p>
          <p className="type-heading mt-2 text-frost-white">
            Online payment processing is not configured yet.
          </p>
          <p className="type-body mt-2 max-w-xl text-platinum">
            This page will display verified pricing only after real plan rules and a supported payment adapter are approved.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/signup"
            className="inline-flex items-center rounded-[36px] bg-apple-blue px-5 py-2.5 text-[14px] font-semibold text-paper-white hover:bg-[#0077ed]"
          >
            Explore account signup
          </Link>
          <TextLink href="/faq" dark>
            Read FAQ
          </TextLink>
        </div>
      </div>
    </MarketingPage>
  );
}
