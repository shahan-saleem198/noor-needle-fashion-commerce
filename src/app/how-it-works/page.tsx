import { MarketingPage, TextLink } from "@/components/marketing/site-shell";

const steps = [
  ["01", "Create an account", "Authentication is handled through the app’s Supabase integration. Hosted authentication and complete account workflows still need end-to-end verification."],
  ["02", "Set up a brand workspace", "A workspace needs tenant and membership records plus server-side access checks. Those public application tables are not present in the inspected hosted schema, so this step is not production-ready."],
  ["03", "Prepare your real catalog", "The product interface is being prepared for genuine product details and image references. No demo inventory is inserted; imports should begin only after approved schema and storage setup."],
  ["04", "Open the storefront", "Storefront browsing, native cart, and checkout depend on real hosted store, catalog, cart, and order objects. These flows must be verified after database setup."],
] as const;

export default function HowItWorksPage() {
  return (
    <MarketingPage eyebrow="How it works" title="From label to storefront, one real step at a time." description="The intended journey is straightforward. Its production readiness depends on verified authentication, database, policy, and storage configuration—not on sample records.">
      <ol className="grid gap-4 md:grid-cols-2">
        {steps.map(([number, title, text]) => (
          <li key={number} className="rounded-3xl border border-border/80 bg-white/75 p-6 sm:p-8">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{number}</span>
            <h2 className="mt-5 text-2xl">{title}</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">{text}</p>
          </li>
        ))}
      </ol>
      <div className="mt-8 rounded-3xl bg-primary p-6 text-primary-foreground sm:p-8">
        <p className="eyebrow !text-primary-foreground/70">Current platform status</p>
        <p className="mt-3 max-w-3xl text-lg leading-7">The inspected SHAHCART public schema has zero application tables and zero functions. Database setup is intentionally not being performed in this development phase.</p>
        <div className="mt-5"><TextLink href="/features"><span className="text-primary-foreground">See feature status</span></TextLink></div>
      </div>
    </MarketingPage>
  );
}
