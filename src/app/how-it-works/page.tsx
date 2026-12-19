import Link from "next/link";
import { MarketingPage, TextLink } from "@/components/marketing/site-shell";

const steps = [
  {
    number: "01",
    eyebrow: "Authentication",
    title: "Create your account",
    text: "Register through /signup or sign in via /login. Protected routes (/onboarding, /dashboard, /account, /admin) fail closed until authentication is configured and verified.",
  },
  {
    number: "02",
    eyebrow: "Onboarding",
    title: "Launch a brand workspace",
    text: "Create an isolated tenant store with a unique slug, currency, and automatic owner membership. Invite teammates with scoped roles: owner, admin, merchandiser, or support.",
  },
  {
    number: "03",
    eyebrow: "Catalog",
    title: "Curate products & collections",
    text: "Organize apparel items, collections, descriptions, and imagery inside the merchant dashboard. Designed for seamless Neon PostgreSQL and Vercel Blob attachment.",
  },
  {
    number: "04",
    eyebrow: "Storefront",
    title: "Open your isolated storefront",
    text: "Serve shoppers under /store/[slug] with server-verified cart pricing, atomic inventory updates, order confirmation receipts, and Super Admin platform oversight.",
  },
] as const;

export default function HowItWorksPage() {
  return (
    <MarketingPage
      eyebrow="How it works"
      eyebrowTone="violet"
      title="From label to storefront, four clear stages."
      description="Every step separates presentation from server-verified authority — keeping brand data, team permissions, and orders cleanly isolated."
    >
      <ol className="divide-y divide-hairline border-y border-hairline">
        {steps.map((step) => (
          <li
            key={step.number}
            className="grid gap-6 py-10 md:grid-cols-[120px_1fr] md:items-start md:gap-10"
          >
            <span className="num-tabular font-display text-[32px] font-semibold leading-none tracking-[-0.02em] text-obsidian">
              {step.number}
            </span>
            <div className="max-w-2xl">
              <p className="eyebrow-violet">{step.eyebrow}</p>
              <h2 className="type-heading-lg mt-2 text-obsidian">{step.title}</h2>
              <p className="type-body-lg mt-3 text-platinum">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-16 rounded-[28px] bg-pure-black p-8 text-frost-white sm:p-12">
        <p className="eyebrow">Current deployment state</p>
        <h2 className="type-heading-lg mt-3 max-w-3xl text-frost-white">
          Public frontend &amp; middleware protection are live on Vercel. Hosted database tables and live payments remain unconfigured until attached.
        </h2>
        <div className="mt-7 flex flex-wrap items-center gap-5">
          <Link
            href="/signup"
            className="inline-flex items-center rounded-[36px] bg-apple-blue px-5 py-2.5 text-[14px] font-semibold text-paper-white hover:bg-[#0077ed]"
          >
            Create workspace
          </Link>
          <TextLink href="/features" dark>
            Review module status
          </TextLink>
        </div>
      </div>
    </MarketingPage>
  );
}
