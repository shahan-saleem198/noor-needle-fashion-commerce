import { MarketingPage } from "@/components/marketing/site-shell";

const features = [
  { n: "01", title: "Brand workspaces", text: "The application includes workspace routes and role-aware interfaces for owners, admins, merchandisers, and support. Hosted tenant and membership tables are currently missing, so production workspace persistence is blocked." },
  { n: "02", title: "Catalog preparation", text: "Product and collection management interfaces are present in the codebase, including image URL management. The hosted public schema has no catalog tables; real product creation and uploads must wait for approved database and storage setup." },
  { n: "03", title: "Customer storefront", text: "Storefront, product-detail, cart, and checkout routes exist in the application. Live store and product loading, cart persistence, and order creation depend on the missing hosted database objects." },
  { n: "04", title: "Team access", text: "Role boundaries are part of the application design. Hosted profiles, memberships, authorization functions, and RLS policies still require verification and approved setup before tenant isolation can be called production-ready." },
];

export default function FeaturesPage() {
  return (
    <MarketingPage eyebrow="Product capabilities" title="The pieces behind a thoughtful commerce experience." description="SHAHCART’s application is being prepared around real brand workflows. The interface and production availability are separate; database-dependent capabilities remain clearly identified until their hosted foundations are verified.">
      <div className="grid gap-4 md:grid-cols-2">
        {features.map((feature) => (
          <article key={feature.n} className="rounded-3xl border border-border/80 bg-white/75 p-6 sm:p-8">
            <p className="eyebrow">{feature.n}</p>
            <h2 className="mt-4 text-2xl">{feature.title}</h2>
            <p className="mt-4 text-sm leading-7 text-muted-foreground">{feature.text}</p>
            <span className="mt-6 inline-flex rounded-full border border-primary/20 bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">Implementation present · hosted setup pending</span>
          </article>
        ))}
      </div>
      <p className="mt-8 rounded-2xl border border-border bg-secondary/60 p-5 text-sm leading-6 text-muted-foreground">The feature descriptions are a status-aware overview, not a claim that production data, payments, storage, or account workflows are currently configured.</p>
    </MarketingPage>
  );
}
