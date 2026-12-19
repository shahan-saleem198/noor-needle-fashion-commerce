import Link from "next/link";
import { MarketingPage } from "@/components/marketing/site-shell";

export default function ContactPage() {
  return (
    <MarketingPage eyebrow="Contact" title="We’re making room for a real conversation." description="A working support address or contact-submission service has not been configured in this project yet. We will not collect a message that cannot be delivered or claim that a request was sent.">
      <section className="max-w-3xl rounded-[2rem] border border-border/80 bg-white/80 p-7 sm:p-10">
        <p className="eyebrow">Contact channel status</p>
        <h2 className="mt-4 text-3xl">Contact submissions are not enabled yet.</h2>
        <p className="mt-5 text-sm leading-7 text-muted-foreground">No contact form is shown until there is a verified destination and a secure delivery path. Please do not enter personal or payment information into an unconfigured channel.</p>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">For now, you can review the product status or explore the authentication screens. Those screens do not imply that tenant or commerce data is available in the hosted database.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/features" className="rounded-full border border-border px-5 py-3 text-sm font-medium hover:bg-secondary">Review feature status</Link>
          <Link href="/login" className="rounded-full bg-primary px-5 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90">Sign in</Link>
        </div>
      </section>
    </MarketingPage>
  );
}
