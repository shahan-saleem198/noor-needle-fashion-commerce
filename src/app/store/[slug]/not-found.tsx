import Link from "next/link";

export default function StorefrontNotFound() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-5 py-16">
      <div className="max-w-lg text-center">
        <p className="eyebrow">Store unavailable</p>
        <h1 className="mt-4 font-editorial text-4xl">This store could not be found.</h1>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">The address may be incorrect, or the store may not be available.</p>
        <Link href="/" className="mt-7 inline-flex border border-primary bg-primary px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-primary-foreground">Return to Atelier Cloud</Link>
      </div>
    </main>
  );
}
