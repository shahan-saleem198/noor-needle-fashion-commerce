import { Store } from "lucide-react";
import { AuthForm } from "@/components/auth/auth-form";

export const dynamic = "force-dynamic";

interface SignUpPageProps {
  searchParams: Promise<{ redirectTo?: string; error?: string }>;
}

export default async function SignUpPage({ searchParams }: SignUpPageProps) {
  const params = await searchParams;
  return (
    <main className="min-h-screen bg-background px-4 py-5 sm:px-8 sm:py-8">
      <div className="mx-auto grid min-h-[calc(100svh-2.5rem)] w-full max-w-6xl overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-[0_28px_90px_-52px_rgba(34,28,26,0.42)] sm:min-h-[calc(100svh-4rem)] lg:grid-cols-[1fr_0.88fr]">
        <section className="editorial-panel relative flex min-h-[220px] flex-col justify-between overflow-hidden p-6 sm:p-10 lg:min-h-full lg:p-14">
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full border border-primary/10" aria-hidden="true" />
          <div className="absolute -right-5 -top-5 h-44 w-44 rounded-full border border-primary/10" aria-hidden="true" />
          <div className="relative flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Store className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <span className="font-editorial text-xl">SHAHCART</span>
          </div>
          <div className="relative mt-10 max-w-lg lg:mt-0">
            <p className="eyebrow">SHAHCART Account</p>
            <h1 className="mt-4 text-4xl leading-tight sm:text-5xl">
              Your personal home across independent fashion houses.
            </h1>
            <p className="mt-5 max-w-md text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
              Create your account to manage your profile or launch a brand workspace on SHAHCART.
            </p>
          </div>
          <p className="relative mt-8 hidden text-xs tracking-wide text-muted-foreground lg:block">
            YOUR BRAND. YOUR STORE. YOUR EMPIRE.
          </p>
        </section>
        <section className="flex items-center justify-center px-6 py-9 sm:px-10 lg:px-14">
          <div className="w-full max-w-md">
            <AuthForm mode="signup" redirectTo={params.redirectTo} initialError={params.error} />
          </div>
        </section>
      </div>
    </main>
  );
}
