import Link from "next/link";
import { MarketingPage } from "@/components/marketing/site-shell";

export default function PricingPage() {
  return (
    <MarketingPage eyebrow="Pricing" title="Plans will be published when they are real." description="No subscription prices or plan limits have been verified for SHAHCART. We will not invent figures or imply that billing is configured when it is not.">
      <section className="mx-auto max-w-3xl rounded-[2rem] border border-border/80 bg-white/80 p-7 shadow-[0_24px_70px_-48px_rgba(41,34,30,0.35)] sm:p-10">
        <p className="eyebrow">Pricing status</p>
        <h2 className="mt-4 text-3xl">Pricing is not yet published.</h2>
        <p className="mt-5 text-sm leading-7 text-muted-foreground">Subscription plans, billing rules, and payment processing have not been confirmed in the current implementation scope. This page will be updated only after real plan details and a supported billing flow are approved.</p>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">The current hosted database gap also blocks declaring the overall platform production-ready. No trial, discount, or payment promise is being made here.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/faq" className="rounded-full border border-border px-5 py-3 text-sm font-medium hover:bg-secondary">Read common questions</Link>
          <Link href="/signup" className="rounded-full bg-primary px-5 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90">Explore account creation</Link>
        </div>
      </section>
    </MarketingPage>
  );
}
