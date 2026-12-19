import Link from "next/link";
import { Check, Layers, ShieldCheck, ShoppingBag, Sparkles } from "lucide-react";
import { MarketingPage, TextLink } from "@/components/marketing/site-shell";

const features = [
  {
    n: "01",
    tone: "eyebrow-orange",
    label: "Tenancy & RBAC",
    title: "Isolated brand workspaces",
    icon: ShieldCheck,
    accentHover: "hover:border-signal-orange",
    points: [
      "Separate storefront & dashboard per brand",
      "Custom store URL, branding & currency",
      "Role access for Owner, Admin & Staff",
      "Protected team invites & permissions",
    ],
  },
  {
    n: "02",
    tone: "eyebrow-violet",
    label: "Catalog & Storefront",
    title: "Structured apparel catalog",
    icon: Layers,
    accentHover: "hover:border-iris-violet",
    points: [
      "Organize garments, sizes & collections",
      "High-resolution lookbook galleries",
      "Bulk product import & quick edits",
      "Live search, filters & stock badges",
    ],
  },
  {
    n: "03",
    tone: "eyebrow-teal",
    label: "Commerce Engine",
    title: "Native cart & checkout",
    icon: ShoppingBag,
    accentHover: "hover:border-reef-teal",
    points: [
      "Fast, distraction-free shopping bag",
      "Server-verified prices & order totals",
      "Automatic stock checks at checkout",
      "Order tracking from confirmation to delivery",
    ],
  },
  {
    n: "04",
    tone: "eyebrow-orange",
    label: "AI Stylist",
    title: "Conversational styling assistant",
    icon: Sparkles,
    accentHover: "hover:border-signal-orange",
    points: [
      "Outfit suggestions by occasion & style",
      "Smart fit & sizing recommendations",
      "Instant catalog search inside chat",
      "One-tap add-to-bag styling cards",
    ],
  },
] as const;

export default function FeaturesPage() {
  return (
    <MarketingPage
      eyebrow="Product capabilities"
      eyebrowTone="orange"
      title="Everything a fashion brand needs to sell."
      description="Four focused pillars engineered to launch, curate, and scale independent apparel storefronts from one workspace."
    >
      <div className="grid gap-6 md:grid-cols-2">
        {features.map((feature) => {
          const Icon = feature.icon;
          return (
            <article
              key={feature.n}
              className={`group flex h-full flex-col rounded-[28px] border border-hairline bg-frost-white p-7 transition-all duration-200 hover:-translate-y-1 hover:bg-obsidian hover:text-frost-white sm:p-9 ${feature.accentHover}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="num-tabular text-[12px] font-semibold text-platinum">
                    {feature.n}
                  </span>
                  <p className={`${feature.tone} mt-1`}>{feature.label}</p>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[980px] border border-hairline bg-paper-white text-obsidian transition-colors group-hover:border-smoke group-hover:bg-graphite group-hover:text-frost-white">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>

              <h2 className="type-heading-lg mt-6 text-obsidian transition-colors group-hover:text-frost-white">
                {feature.title}
              </h2>

              <ul className="mt-6 space-y-3">
                {feature.points.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2.5 text-[14px] leading-[1.45] tracking-[-0.22px] text-obsidian/80 transition-colors group-hover:text-frost-white/85"
                  >
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-apple-blue transition-colors group-hover:text-halo-blue"
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>

      <div className="mt-14 flex flex-col items-start justify-between gap-6 rounded-[28px] bg-obsidian p-8 text-frost-white sm:flex-row sm:items-center sm:p-10">
        <div>
          <p className="eyebrow">Next step</p>
          <p className="type-heading mt-2 text-frost-white">
            Ready to launch your brand storefront?
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <TextLink href="/how-it-works" dark>
            How it works
          </TextLink>
          <Link
            href="/signup"
            className="inline-flex items-center rounded-[36px] bg-apple-blue px-5 py-2.5 text-[14px] font-semibold text-paper-white hover:bg-[#0077ed]"
          >
            Create workspace
          </Link>
        </div>
      </div>
    </MarketingPage>
  );
}
