import Image from "next/image";
import { MarketingPage, TextLink } from "@/components/marketing/site-shell";

export default function AboutPage() {
  return (
    <MarketingPage
      eyebrow="About SHAHCART"
      eyebrowTone="orange"
      title="A considered home for independent fashion brands."
      description="SHAHCART is being built to give fashion teams one clean platform to shape their storefront, manage catalogs, and coordinate every role behind the label."
    >
      <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
        <article className="space-y-6 text-[17px] leading-[1.47] tracking-[-0.015em] text-platinum">
          <p className="text-[24px] font-semibold leading-[1.2] tracking-[-0.24px] text-obsidian">
            A brand’s online presence should feel like an extension of the atelier—not a generic template.
          </p>
          <p>
            SHAHCART brings together the planned pillars of fashion commerce: isolated brand
            workspaces, structured apparel catalogs, role-based team permissions, and a native
            customer journey from discovery to checkout.
          </p>
          <p>
            Every database-dependent capability stays clearly labeled until its hosted database,
            object storage, and payment services are fully verified. No fabricated inventory, fake
            metrics, or hidden promises.
          </p>
          <div className="pt-2">
            <TextLink href="/features">Explore product direction</TextLink>
          </div>
        </article>

        <div className="overflow-hidden rounded-[28px] bg-obsidian text-frost-white">
          <div className="relative h-64 w-full sm:h-72">
            <Image
              src="/images/stage-atelier-bw.jpg"
              alt="Fashion designer working in an obsidian minimalist studio"
              fill
              sizes="(max-width: 1024px) 100vw, 640px"
              className="object-cover"
            />
          </div>
          <div className="p-7 sm:p-9">
            <p className="eyebrow">Our principle</p>
            <h2 className="type-heading-lg mt-3 text-frost-white">
              Minimal by design. Honest by default.
            </h2>
            <p className="type-body mt-4 text-platinum">
              No invented stock, customer numbers, reviews, or payment confirmations. A capability is
              marked live only when its real backend dependencies are connected.
            </p>
          </div>
        </div>
      </div>
    </MarketingPage>
  );
}
