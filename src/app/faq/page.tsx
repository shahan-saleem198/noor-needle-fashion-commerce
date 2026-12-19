import { MarketingPage } from "@/components/marketing/site-shell";

const questions = [
  [
    "What is SHAHCART?",
    "SHAHCART is an all-in-one platform built for fashion brands and boutiques to launch their own online store, showcase collections, manage orders, and collaborate with their team in one clean space.",
  ],
  [
    "Do I need coding skills to launch my store?",
    "No. You can sign up as a Merchant, pick your store name and style, add products with photos, and start sharing your storefront link in just a few minutes.",
  ],
  [
    "Can I run more than one fashion brand?",
    "Yes. Each brand gets its own completely separate storefront, catalog, orders, and team settings, so you can easily manage multiple labels without mixing anything up.",
  ],
  [
    "Can I invite my team members to help manage the store?",
    "Yes. You can assign specific roles—such as Admin, Merchandiser, or Support—so every teammate only sees and manages what they need.",
  ],
  [
    "How do shoppers browse and place orders?",
    "Shoppers can explore collections, search and filter by price or stock, add items to their shopping bag, and track their orders cleanly through their Shopper account.",
  ],
  [
    "Can I change my plan as my brand grows?",
    "Yes. You can start with Starter as an independent label and upgrade to Growth or Enterprise anytime as your catalog and team expand.",
  ],
] as const;

export default function FAQPage() {
  return (
    <MarketingPage
      eyebrow="FAQ"
      eyebrowTone="teal"
      title="Clear answers to common questions."
      description="Quick, straightforward answers about launching your store, managing your team, and shopping on SHAHCART."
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
