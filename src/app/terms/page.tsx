import { MarketingPage } from "@/components/marketing/site-shell";

const sections = [
  {
    number: "01",
    title: "Acceptance of Terms",
    points: [
      "By creating an account, launching a brand workspace, or browsing a storefront on SHAHCART, you agree to these Terms of Service.",
      "If you are using SHAHCART on behalf of a business or fashion label, you confirm that you have authority to bind that organization.",
    ],
  },
  {
    number: "02",
    title: "Accounts & Roles",
    points: [
      "You are responsible for keeping your login credentials confidential and for all activity under your account.",
      "Brand owners manage team invitations and permissions across Owner, Admin, Merchandiser, and Support roles.",
      "Platform administrator access is restricted strictly to authorized SHAHCART operators.",
    ],
  },
  {
    number: "03",
    title: "Merchant Responsibilities",
    points: [
      "Merchants retain ownership of their brand name, product photography, descriptions, and catalog content.",
      "You must ensure that all listed items, prices, stock quantities, and imagery are accurate and do not infringe third-party rights.",
      "Merchants are solely responsible for fulfilling customer orders, handling returns, and complying with local retail and tax regulations.",
    ],
  },
  {
    number: "04",
    title: "Orders & Pricing",
    points: [
      "Order subtotals and stock availability are verified automatically on the server at checkout.",
      "Submitting an order does not constitute a completed payment until a supported payment method is verified.",
      "Storefronts may cancel an order if an item becomes unavailable or contains an obvious pricing error.",
    ],
  },
  {
    number: "05",
    title: "Subscription Plans",
    points: [
      "SHAHCART offers Starter, Growth, and Enterprise tiers with defined store, catalog, and team limits.",
      "Plan features and pricing may be updated with advance notice before the start of a new billing cycle.",
    ],
  },
  {
    number: "06",
    title: "Acceptable Use",
    points: [
      "You may not attempt to access another brand’s workspace, bypass security controls, or interfere with platform availability.",
      "Listing counterfeit goods, unlawful items, or harmful content is strictly prohibited and may result in immediate workspace suspension.",
    ],
  },
  {
    number: "07",
    title: "Service Availability & Updates",
    points: [
      "We strive to keep SHAHCART reliable and secure, though occasional maintenance or updates may temporarily interrupt access.",
      "SHAHCART is provided on an “as is” basis to the extent permitted by applicable law.",
      "We may revise these Terms periodically, and continued use of the platform after updates constitutes acceptance.",
    ],
  },
] as const;

export default function TermsPage() {
  return (
    <MarketingPage
      eyebrow="Terms of Service"
      eyebrowTone="violet"
      title="Fair, transparent terms for brands and shoppers."
      description="The ground rules for launching fashion stores, managing teams, and placing orders on the SHAHCART platform."
    >
      <div className="mx-auto max-w-4xl">
        <div className="mb-10 flex flex-wrap items-center justify-between gap-3 rounded-[28px] bg-frost-white px-7 py-5 text-[14px]">
          <span className="font-semibold text-obsidian">SHAHCART Terms of Service</span>
          <span className="num-tabular text-platinum">Last updated: December 18, 2026</span>
        </div>

        <div className="space-y-6">
          {sections.map((section) => (
            <article
              key={section.number}
              className="rounded-[28px] border border-hairline bg-paper-white p-7 sm:p-9"
            >
              <div className="flex items-baseline gap-4">
                <span className="num-tabular text-[12px] font-semibold text-iris-violet">
                  {section.number}
                </span>
                <h2 className="type-heading text-obsidian">{section.title}</h2>
              </div>
              <ul className="mt-5 space-y-2.5 pl-8">
                {section.points.map((point) => (
                  <li
                    key={point}
                    className="list-disc text-[15px] leading-[1.55] tracking-[-0.18px] text-platinum"
                  >
                    {point}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </MarketingPage>
  );
}
