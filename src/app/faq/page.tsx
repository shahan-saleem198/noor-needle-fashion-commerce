import { MarketingPage } from "@/components/marketing/site-shell";

const questions = [
  ["Is SHAHCART production-ready?", "Not yet. The inspected hosted public schema contains zero application tables and zero functions. Production readiness requires approved database setup and verification of authentication, RLS, storage, and browser workflows."],
  ["Can I add real products now?", "The product-management interface exists in the codebase, but hosted catalog tables are not present in the inspected public schema. Real product uploads should wait until the approved schema and storage configuration are available."],
  ["Are there demo products or sample orders?", "No. The project does not use fabricated catalog records, fake tenant accounts, or fake orders to make screens appear populated."],
  ["Does SHAHCART support online payments?", "Online payments are not configured or verified. No successful payment processing should be assumed."],
  ["Will checkout redirect to Shopify?", "The intended application architecture keeps cart and checkout native. Actual cart persistence and order creation remain dependent on the hosted database and have not been verified."],
  ["Are prices or subscription plans available?", "No verified plan prices or billing rules have been published. See the pricing page for the current status."],
  ["Are Privacy and Terms final legal documents?", "No. The pages are explicit placeholders pending approved, business-specific legal text. They should not be treated as final policies."],
] as const;

export default function FAQPage() {
  return (
    <MarketingPage eyebrow="FAQ" title="Clear answers, without the guesswork." description="A short guide to what SHAHCART is intended to do—and what still depends on real hosted services and verified setup.">
      <div className="mx-auto max-w-4xl divide-y divide-border rounded-3xl border border-border/80 bg-white/75 px-6 sm:px-9">
        {questions.map(([question, answer]) => (
          <details key={question} className="group py-5">
            <summary className="cursor-pointer list-none pr-8 text-lg font-medium marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{question}<span className="float-right text-primary transition-transform group-open:rotate-45" aria-hidden="true">+</span></summary>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">{answer}</p>
          </details>
        ))}
      </div>
    </MarketingPage>
  );
}
