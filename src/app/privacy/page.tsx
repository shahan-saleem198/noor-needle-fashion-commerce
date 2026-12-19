import { MarketingPage } from "@/components/marketing/site-shell";

export default function PrivacyPage() {
  return (
    <MarketingPage eyebrow="Privacy" title="Privacy notice — draft status." description="This page is a clearly marked placeholder, not a final privacy policy. Business ownership, data-controller details, retention periods, subprocessors, and user-rights procedures have not been approved for publication.">
      <article className="prose prose-stone max-w-3xl rounded-3xl border border-amber-300/70 bg-amber-50/70 p-6 sm:p-9">
        <h2 className="font-editorial text-2xl text-foreground">Not a final legal notice</h2>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">Do not rely on this page as a complete statement of how personal data is collected, used, stored, shared, retained, or deleted. The final policy must be reviewed and approved by the responsible business and qualified counsel before production use.</p>
        <h2 className="mt-8 font-editorial text-2xl text-foreground">Items requiring confirmation</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-7 text-muted-foreground">
          <li>Legal entity and contact details for privacy requests.</li>
          <li>Actual account, commerce, analytics, and support data flows.</li>
          <li>Supabase, storage, payment, email, and other service-provider roles.</li>
          <li>Retention, deletion, security incident, and data-subject request procedures.</li>
          <li>Applicable jurisdictions and lawful bases for processing.</li>
        </ul>
        <p className="mt-8 border-t border-amber-300/60 pt-5 text-sm font-medium text-amber-950">Publication status: draft placeholder; not production-ready.</p>
      </article>
    </MarketingPage>
  );
}
