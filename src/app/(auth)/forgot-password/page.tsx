"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Store } from "lucide-react";
import { requestPasswordResetAction, type AuthActionState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: AuthActionState = {};

export default function ForgotPasswordPage() {
  const [state, formAction, pending] = useActionState(requestPasswordResetAction, initialState);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-md">
        <CardHeader>
          <Link href="/" className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <Store className="h-4 w-4 text-primary" aria-hidden="true" />
            SHAHCART
          </Link>
          <p className="eyebrow">Account recovery</p>
          <CardTitle className="mt-1 font-editorial text-3xl">Reset your password</CardTitle>
          <CardDescription className="leading-6">
            Enter the email address associated with your account and we will send a password reset
            link if email delivery is enabled.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="space-y-4">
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
              <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">
                {state.error}
              </p>
            ) : null}
            {state.message ? (
              <p role="status" className="rounded-lg border border-border bg-secondary/70 px-3.5 py-3 text-sm text-secondary-foreground">
                {state.message}
              </p>
            ) : null}

            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? "Sending link…" : "Send reset instructions"}
            </Button>
          </form>

          <div className="mt-5 border-t border-border pt-4 text-center text-sm text-muted-foreground">
            Remembered your password?{" "}
            <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
              Back to sign in
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
