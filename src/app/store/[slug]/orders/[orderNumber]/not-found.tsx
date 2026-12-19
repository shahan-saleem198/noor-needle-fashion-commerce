import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CustomerOrderNotFound() {
  return (
    <main className="mx-auto flex min-h-[55vh] max-w-2xl items-center px-5 py-12 sm:px-8">
      <section className="w-full border border-border bg-white p-6 sm:p-10" role="alert">
        <AlertTriangle className="h-6 w-6 text-primary" aria-hidden="true" />
        <p className="eyebrow mt-4">Session-verified guest receipt</p>
        <h1 className="mt-2 font-editorial text-3xl sm:text-4xl">This receipt could not be verified</h1>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          The order reference may be invalid, or this browser may no longer have the store session
          that verifies the guest receipt. Signing in does not attach guest orders to a customer
          account; cross-device customer order history is not available yet.
        </p>
        <Link href="/" className="mt-6 inline-flex">
          <Button variant="outline" className="bg-white">Return to SHAHCART</Button>
        </Link>
      </section>
    </main>
  );
}
