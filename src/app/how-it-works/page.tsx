import Link from "next/link";
import { Check, LayoutGrid, Store, UserPlus, Wallet } from "lucide-react";
import { MarketingPage, TextLink } from "@/components/marketing/site-shell";

const steps = [
  {
    number: "01",
    eyebrow: "Account",
    tone: "eyebrow-orange",
    title: "Create your account",
    icon: UserPlus,
    points: [
      "Sign up as a Merchant or Shopper",
      "Fast, secure email sign-in",
      "Instant access to your dashboard",
    ],
  },
  {
    number: "02",
    eyebrow: "Workspace",
    tone: "eyebrow-violet",
    title: "Launch your brand store",
    icon: Store,
    points: [
      "Pick a unique store name & currency",
      "Customize colors & storefront look",
      "Invite team members with roles",
    ],
  },
  {
    number: "03",
    eyebrow: "Catalog",
    tone: "eyebrow-teal",
    title: "Add products & lookbooks",
    icon: LayoutGrid,
    points: [
      "Upload crisp product photography",
      "Group items into seasonal collections",
      "Track stock counts effortlessly",
    ],
  },
  {
    number: "04",
    eyebrow: "Storefront",
    tone: "eyebrow-orange",
    title: "Welcome your shoppers",
    icon: Wallet,
    points: [
      "Share your live storefront link",
      "Smooth bag & checkout experience",
      "Manage orders in one clear view",
    ],
  },
] as const;

export default function HowItWorksPage() {
  return (
    <MarketingPage
      eyebrow="How it works"
      eyebrowTone="violet"
      title="From label to storefront in four simple steps."
      description="No complicated setup. Create your space, curate your collection, and start selling your fashion brand online."
    >
      <div className="grid gap-6 md:grid-cols-2">
        {steps.map((step) => {
          const Icon = step.icon;
          return (
            <article
              key={step.number}
              className="group flex h-full flex-col rounded-[28px] border border-hairline bg-frost-white p-7 transition-all duration-200 hover:-translate-y-1 hover:border-obsidian hover:bg-obsidian hover:text-frost-white sm:p-9"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="num-tabular font-display text-[32px] font-semibold leading-none tracking-[-0.02em] text-obsidian transition-colors group-hover:text-frost-white">
                    {step.number}
                  </span>
                  <p className={`${step.tone} mt-2`}>{step.eyebrow}</p>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[980px] border border-hairline bg-paper-white text-obsidian transition-colors group-hover:border-smoke group-hover:bg-graphite group-hover:text-frost-white">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>

              <h2 className="type-heading-lg mt-6 text-obsidian transition-colors group-hover:text-frost-white">
                {step.title}
              </h2>

              <ul className="mt-5 space-y-2.5">
                {step.points.map((point) => (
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

      <div className="mt-14 flex flex-col items-start justify-between gap-6 rounded-[28px] bg-pure-black p-8 text-frost-white sm:flex-row sm:items-center sm:p-12">
        <div>
          <p className="eyebrow">Get started</p>
          <h2 className="type-heading-lg mt-2 max-w-2xl text-frost-white">
            See SHAHCART in action or create your own workspace.
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <Link
            href="/signup"
            className="inline-flex items-center rounded-[36px] bg-apple-blue px-6 py-3 text-[14px] font-semibold text-paper-white hover:bg-[#0077ed]"
          >
            Create workspace
          </Link>
          <TextLink href="/store/noor-needle" dark>
            View demo store
          </TextLink>
        </div>
      </div>
    </MarketingPage>
  );
}
