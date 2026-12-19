import { MarketingPage } from "@/components/marketing/site-shell";

export default function TermsPage() {
  return (
    <MarketingPage eyebrow="Terms" title="Terms of service — draft status." description="This placeholder does not create final contractual terms. SHAHCART’s operating entity, service commitments, billing rules, acceptable-use requirements, and dispute terms have not been approved for publication.">
      <article className="max-w-3xl rounded-3xl border border-amber-300/70 bg-amber-50/70 p-6 sm:p-9">
        <h2 className="font-editorial text-2xl">Not a binding or final agreement</h2>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">This page is provided to make the unfinished legal-document status visible. It is not a substitute for terms prepared for the actual business model and reviewed by qualified counsel. Do not treat access to the current interface as confirmation that a paid service, service level, or production account is available.</p>
        <h2 className="mt-8 font-editorial text-2xl">Items requiring confirmation</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-7 text-muted-foreground">
          <li>Contracting entity, user eligibility, and account responsibilities.</li>
          <li>Service scope, availability, support, and suspension rules.</li>
          <li>Plan prices, billing, taxes, refunds, and cancellation.</li>
          <li>Ownership and licensing of uploaded store content and product media.</li>
          <li>Liability, warranties, dispute resolution, and governing law.</li>
        </ul>
        <p className="mt-8 border-t border-amber-300/60 pt-5 text-sm font-medium text-amber-950">Publication status: draft placeholder; not production-ready.</p>
      </article>
    </MarketingPage>
  );
}
