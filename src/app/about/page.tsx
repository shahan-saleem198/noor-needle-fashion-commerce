import { MarketingPage, TextLink } from "@/components/marketing/site-shell";

export default function AboutPage() {
  return (
    <MarketingPage eyebrow="About SHAHCART" title="A considered home for independent fashion brands." description="SHAHCART is being built to give fashion teams one place to shape their storefront and organize the work behind it—without losing sight of the people and craft behind each label.">
      <div className="grid gap-10 lg:grid-cols-[1fr_0.8fr] lg:gap-16">
        <article className="space-y-6 text-base leading-8 text-muted-foreground">
          <p className="text-xl leading-8 text-foreground">We believe a brand’s online presence should feel like an extension of the label—not a generic storefront.</p>
          <p>SHAHCART brings together the planned pieces of fashion commerce: brand presentation, catalog preparation, team access, and the customer journey from discovery to checkout. The product is being developed in stages, with tenant security and honest data handling as foundations.</p>
          <p>At this stage, the hosted SHAHCART database does not yet contain the public application tables needed for production persistence. This means database-dependent workflows are not represented as live or production-ready here.</p>
          <TextLink href="/features">Explore the product direction</TextLink>
        </article>
        <aside className="editorial-panel rounded-[2rem] border border-border/70 p-7 sm:p-9">
          <p className="eyebrow">Our principle</p>
          <h2 className="mt-4 text-3xl leading-tight sm:text-4xl">Beautiful by design. Honest by default.</h2>
          <p className="mt-5 text-sm leading-7 text-muted-foreground">No invented stock, customer numbers, reviews, payment confirmations, or promises of persistence. A capability is presented as available only when its real service dependencies are in place.</p>
        </aside>
      </div>
    </MarketingPage>
  );
}
