"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ChevronLeft } from "lucide-react";
import { requestPasswordResetAction, type AuthActionState } from "@/app/(auth)/actions";
import { BrandGlyph } from "@/components/marketing/site-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: AuthActionState = {};

export default function ForgotPasswordPage() {
  const [state, formAction, pending] = useActionState(requestPasswordResetAction, initialState);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-pure-black px-5 py-12 text-frost-white">
      <div className="mb-8 flex w-full max-w-md items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2 text-frost-white hover:opacity-80">
          <BrandGlyph className="h-[18px] w-[18px]" />
          <span className="font-display text-[13px] font-semibold tracking-[0.06em]">
            SHAHCART
          </span>
        </Link>
        <Link
          href="/login"
          className="inline-flex items-center gap-1 rounded-[980px] border border-smoke px-3 py-1.5 text-[12px] text-frost-white/80 hover:border-silver-mist hover:text-frost-white"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to login
        </Link>
      </div>

      <section className="w-full max-w-md rounded-[28px] bg-paper-white p-8 text-obsidian sm:p-10">
        <p className="eyebrow-orange">Account recovery</p>
        <h1 className="type-heading-lg mt-2.5 text-obsidian">Reset your password.</h1>
        <p className="type-body mt-2.5 text-platinum">
          Enter the email address associated with your account and we will send recovery
          instructions when email delivery is configured.
        </p>

        <form action={formAction} className="mt-7 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="reset-email">Email address</Label>
            <Input
              id="reset-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
            />
          </div>

          {state.error ? (
            <p
              role="alert"
              className="rounded-[10px] border border-signal-orange/40 bg-frost-white px-4 py-3 text-[13px] text-obsidian"
            >
              {state.error}
            </p>
          ) : null}

          {state.message ? (
            <p
              role="status"
              className="rounded-[10px] border border-hairline bg-frost-white px-4 py-3 text-[13px] text-obsidian"
            >
              {state.message}
            </p>
          ) : null}

          <Button type="submit" className="w-full" size="lg" disabled={pending}>
            {pending ? "Sending link…" : "Send reset instructions"}
          </Button>
        </form>

        <div className="mt-7 border-t border-hairline pt-5 text-center text-[13px] text-platinum">
          Remembered your password?{" "}
          <Link href="/login" className="font-semibold text-link-blue hover:underline">
            Sign in
          </Link>
        </div>
      </section>
    </main>
  );
}
