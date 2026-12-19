import { MarketingPage } from "@/components/marketing/site-shell";

export default function TermsPage() {
  return (
    <MarketingPage
      eyebrow="Legal placeholder"
      eyebrowTone="teal"
      title="Terms of Service"
      description="This page is a placeholder pending approved, business-specific terms for merchants and shoppers."
    >
      <article className="max-w-3xl space-y-6 text-[17px] leading-[1.47] text-platinum">
        <p className="font-semibold text-obsidian">
          Draft notice — not a final legal agreement.
        </p>
        <p>
          Final Terms of Service must be approved before commercial launch, covering tenant store
          ownership, acceptable use, intellectual property, refunds, platform availability, and
          dispute resolution.
        </p>
      </article>
    </MarketingPage>
  );
}
