import Link from "next/link";
import { MarketingPage, TextLink } from "@/components/marketing/site-shell";

export default function ContactPage() {
  return (
    <MarketingPage
      eyebrow="Contact"
      eyebrowTone="orange"
      title="Real communication when the channel is ready."
      description="A verified support mailbox or contact delivery service is not configured yet. No unbacked form is displayed so nothing you submit is ever lost."
    >
      <section className="max-w-3xl rounded-[28px] bg-frost-white p-8 sm:p-12">
        <p className="eyebrow">Channel status</p>
        <h2 className="type-heading-lg mt-3 text-obsidian">
          Contact submissions are not enabled yet.
        </h2>
        <p className="type-body-lg mt-4 text-platinum">
          Once an approved email provider (such as Resend or SMTP) is configured in environment
          variables, this page will enable direct inquiries for brand onboarding, technical support,
          and enterprise setup.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link
            href="/login"
            className="inline-flex items-center rounded-[36px] bg-apple-blue px-5 py-2.5 text-[14px] font-semibold text-paper-white hover:bg-[#0077ed]"
          >
            User Login
          </Link>
          <TextLink href="/features">Review platform status</TextLink>
        </div>
      </section>
    </MarketingPage>
  );
}
