import { MarketingPage } from "@/components/marketing/site-shell";

const questions = [
  [
    "Is SHAHCART live on Vercel right now?",
    "Yes. The public marketing site, health endpoint (/api/health), and authentication screens are deployed on Vercel with Next.js 15. Protected routes fail closed cleanly until hosted database and auth services are connected.",
  ],
  [
    "How do User Login and Admin Login work?",
    "Regular shoppers and brand team members sign in at /login (or register at /signup) and manage stores under /onboarding or orders under /account. Platform operators enter through /login?redirectTo=/admin and require the server-verified is_platform_admin flag.",
  ],
  [
    "Are there demo products or fake orders?",
    "No. SHAHCART intentionally avoids fabricated catalog items, fake tenant records, or fake order receipts.",
  ],
  [
    "Is the AI Stylist chatbot already live?",
    "The conversational AI Stylist with structured tool calling is designed in docs/PROJECT_SPEC.md and docs/ARCHITECTURE.md, but it is not implemented in the runtime code yet.",
  ],
  [
    "Does SHAHCART support online payments?",
    "No payment provider is connected yet. Order creation starts in awaiting_payment with not_configured payment status until Stripe or another approved adapter is wired.",
  ],
  [
    "Are Neon DB and Vercel Blob connected yet?",
    "The current codebase still targets Supabase across auth and data services. Migrating the backend schema and services to Neon PostgreSQL and Vercel Blob is ready to be performed as the next backend phase.",
  ],
  [
    "Are Privacy and Terms final legal documents?",
    "No. They are explicit placeholders pending approved, business-specific legal review.",
  ],
] as const;

export default function FAQPage() {
  return (
    <MarketingPage
      eyebrow="FAQ"
      eyebrowTone="teal"
      title="Clear answers, without guesswork."
      description="Honest answers about what is live in SHAHCART today, how user and admin logins work, and what awaits backend configuration."
    >
      <div className="mx-auto max-w-4xl divide-y divide-hairline border-y border-hairline">
        {questions.map(([question, answer]) => (
          <details key={question} className="group py-6">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[19px] font-semibold leading-[1.21] tracking-[-0.28px] text-obsidian marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-apple-blue">
              <span>{question}</span>
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[980px] border border-hairline text-[18px] font-normal text-obsidian transition-transform group-open:rotate-45"
                aria-hidden="true"
              >
                +
              </span>
            </summary>
            <p className="type-body-lg mt-4 max-w-3xl text-platinum">{answer}</p>
          </details>
        ))}
      </div>
    </MarketingPage>
  );
}
