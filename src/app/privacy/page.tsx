import { MarketingPage } from "@/components/marketing/site-shell";

const sections = [
  {
    number: "01",
    title: "Information We Collect",
    points: [
      "Account details such as your full name, email address, and encrypted password when you register as a Merchant or Shopper.",
      "Store information provided by brand owners, including store name, logo, collections, product listings, and team member emails.",
      "Order details entered during checkout, such as delivery name, shipping address, phone number, email, and purchased items.",
      "Basic session cookies required to keep you signed in and remember items inside your shopping bag.",
    ],
  },
  {
    number: "02",
    title: "How We Use Your Information",
    points: [
      "To operate, maintain, and secure your SHAHCART account, brand workspace, and online storefronts.",
      "To process shopping bags, display order summaries, and allow merchants to manage and fulfill customer orders.",
      "To enforce role-based access so each brand’s catalog, orders, and team data stay strictly isolated.",
      "To send essential account notices such as password resets and order status updates.",
    ],
  },
  {
    number: "03",
    title: "Multi-Tenant Data Separation",
    points: [
      "Every fashion brand on SHAHCART operates in its own isolated workspace.",
      "One brand cannot view, edit, or access another brand’s products, customers, orders, or team records.",
      "Shopper information submitted to a store is shared only with that specific store for order fulfillment.",
    ],
  },
  {
    number: "04",
    title: "Cookies & Session Security",
    points: [
      "Authentication sessions use secure, HttpOnly cookies—never browser local storage.",
      "Passwords are stored exclusively as salted cryptographic hashes and are never visible to staff or admins.",
      "Shopping bag cookies are scoped to the specific store you are browsing.",
    ],
  },
  {
    number: "05",
    title: "Data Sharing & Third Parties",
    points: [
      "We do not sell or rent your personal data to advertisers or third-party data brokers.",
      "We share information only with trusted infrastructure providers required to host the platform, store uploaded images, or deliver transactional emails.",
      "We may disclose information if required by applicable law or to protect platform security.",
    ],
  },
  {
    number: "06",
    title: "Your Choices & Data Rights",
    points: [
      "You can review and update your profile details anytime from your account settings.",
      "Merchants can edit or remove products, collections, images, and team members inside their workspace dashboard.",
      "You may request correction or deletion of your account data in accordance with applicable privacy laws.",
    ],
  },
  {
    number: "07",
    title: "Data Retention & Updates",
    points: [
      "We keep account and order records only for as long as necessary to provide the service and meet legal obligations.",
      "If we make meaningful updates to this Privacy Policy, the revised version and effective date will be posted on this page.",
    ],
  },
] as const;

export default function PrivacyPage() {
  return (
    <MarketingPage
      eyebrow="Privacy Policy"
      eyebrowTone="teal"
      title="Your privacy, clearly explained."
      description="How SHAHCART collects, protects, and isolates account, store, and shopper information across every fashion workspace."
    >
      <div className="mx-auto max-w-4xl">
        <div className="mb-10 flex flex-wrap items-center justify-between gap-3 rounded-[28px] bg-frost-white px-7 py-5 text-[14px]">
          <span className="font-semibold text-obsidian">SHAHCART Platform Privacy Policy</span>
          <span className="num-tabular text-platinum">Last updated: December 18, 2026</span>
        </div>

        <div className="space-y-6">
          {sections.map((section) => (
            <article
              key={section.number}
              className="rounded-[28px] border border-hairline bg-paper-white p-7 sm:p-9"
            >
              <div className="flex items-baseline gap-4">
                <span className="num-tabular text-[12px] font-semibold text-reef-teal">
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
