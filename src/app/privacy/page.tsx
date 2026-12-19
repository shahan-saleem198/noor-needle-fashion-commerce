import { MarketingPage } from "@/components/marketing/site-shell";

export default function PrivacyPage() {
  return (
    <MarketingPage
      eyebrow="Legal placeholder"
      eyebrowTone="teal"
      title="Privacy Policy"
      description="This page is a placeholder until final business-specific legal documentation is approved and published."
    >
      <article className="max-w-3xl space-y-6 text-[17px] leading-[1.47] text-platinum">
        <p className="font-semibold text-obsidian">
          Draft notice — not a final legal policy.
        </p>
        <p>
          Before accepting live customer accounts, orders, or payment transactions on SHAHCART, this
          policy must be replaced with reviewed terms covering data collection, tenant isolation,
          cookies, retention, payment processors, and user deletion rights.
        </p>
        <ul className="list-disc space-y-2 pl-6">
          <li>Authentication sessions use HttpOnly cookies rather than browser localStorage.</li>
          <li>Untrusted tenant headers are stripped in middleware before server processing.</li>
          <li>Third-party payment, email, storage, and AI providers remain separately configurable.</li>
        </ul>
      </article>
    </MarketingPage>
  );
}
