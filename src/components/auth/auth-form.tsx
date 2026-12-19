"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInAction, signUpAction, type AuthActionState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AuthFormProps {
  mode: "login" | "signup";
  redirectTo?: string;
  initialError?: string;
}

const initialState: AuthActionState = {};

export function AuthForm({ mode, redirectTo, initialError }: AuthFormProps) {
  const action = mode === "login" ? signInAction : signUpAction;
  const [state, formAction, isPending] = useActionState(action, {
    ...initialState,
    ...(initialError ? { error: initialError } : {}),
  });
  const isSignUp = mode === "signup";
  const isCustomerFlow = Boolean(
    redirectTo && (redirectTo.startsWith("/account") || redirectTo.startsWith("/store/")),
  );
  const querySuffix = redirectTo ? `?redirectTo=${encodeURIComponent(redirectTo)}` : "";

  return (
    <Card className="border-0 bg-transparent shadow-none">
      <CardHeader className="px-0 pb-7 pt-0">
        <p className="eyebrow">
          {isSignUp
            ? isCustomerFlow
              ? "Create a shopper account"
              : "Create your account"
            : "Welcome back"}
        </p>
        <CardTitle className="mt-3 text-3xl leading-tight sm:text-4xl">
          {isSignUp
            ? isCustomerFlow
              ? "Join SHAHCART."
              : "Begin with your brand."
            : isCustomerFlow
              ? "Sign in to your account."
              : "Sign in to your workspace."}
        </CardTitle>
        <CardDescription className="mt-2 max-w-sm leading-6">
          {isSignUp
            ? isCustomerFlow
              ? "Manage your profile and review verified order receipts across SHAHCART stores."
              : "Register to create a brand workspace or shop on SHAHCART stores."
            : isCustomerFlow
              ? "Access your shopper profile and order lookup."
              : "Access your brand workspaces, team settings, or customer account."}
        </CardDescription>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        <form action={formAction} className="space-y-5">
          {redirectTo ? <input type="hidden" name="redirectTo" value={redirectTo} /> : null}
          {isSignUp ? (
            <div className="space-y-2">
              <Label htmlFor="fullName">Full name</Label>
              <Input
                id="fullName"
                name="fullName"
                type="text"
                placeholder="Amara Vance"
                required
                maxLength={100}
                autoComplete="name"
              />
            </div>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              required
              autoComplete="email"
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="password">Password</Label>
              {!isSignUp ? (
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-primary underline-offset-4 hover:underline"
                >
                  Forgot password?
                </Link>
              ) : null}
            </div>
            <Input
              id="password"
              name="password"
              type="password"
              placeholder="Minimum 8 characters"
              required
              minLength={8}
              maxLength={128}
              autoComplete={isSignUp ? "new-password" : "current-password"}
            />
          </div>
          {state.error ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive"
            >
              {state.error}
            </p>
          ) : null}
          {state.message ? (
            <p
              role="status"
              className="rounded-lg border border-border bg-secondary/70 px-3.5 py-3 text-sm text-secondary-foreground"
            >
              {state.message}
            </p>
          ) : null}
          <Button type="submit" className="mt-1 w-full" size="lg" disabled={isPending}>
            {isPending ? "Please wait…" : isSignUp ? "Create account" : "Sign in"}
          </Button>
        </form>
        <div className="mt-7 border-t border-border pt-5 text-center text-sm text-muted-foreground">
          {isSignUp ? (
            <>
              Already have an account?{" "}
              <Link
                href={`/login${querySuffix}`}
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                Sign in
              </Link>
            </>
          ) : (
            <>
              New to SHAHCART?{" "}
              <Link
                href={`/signup${querySuffix}`}
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                Create an account
              </Link>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
