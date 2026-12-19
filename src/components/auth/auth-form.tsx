"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ShieldCheck } from "lucide-react";
import { signInAction, signUpAction, type AuthActionState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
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
  const isAdminFlow = Boolean(redirectTo && redirectTo.startsWith("/admin"));
  const isCustomerFlow = Boolean(
    redirectTo && (redirectTo.startsWith("/account") || redirectTo.startsWith("/store/")),
  );
  const querySuffix = redirectTo ? `?redirectTo=${encodeURIComponent(redirectTo)}` : "";

  const eyebrowLabel = isSignUp
    ? isCustomerFlow
      ? "Shopper account"
      : isAdminFlow
        ? "Platform operator"
        : "Brand workspace"
    : isAdminFlow
      ? "Platform Super Admin"
      : isCustomerFlow
        ? "Shopper sign in"
        : "User & Merchant login";

  const eyebrowClass = isAdminFlow
    ? "eyebrow-teal"
    : isCustomerFlow
      ? "eyebrow-violet"
      : "eyebrow-orange";

  const heading = isSignUp
    ? isCustomerFlow
      ? "Join SHAHCART."
      : "Begin with your brand."
    : isAdminFlow
      ? "Admin Console sign in."
      : isCustomerFlow
        ? "Sign in to your account."
        : "Sign in to your workspace.";

  const description = isSignUp
    ? isCustomerFlow
      ? "Manage your profile and review verified order receipts across SHAHCART stores."
      : "Register to create an isolated brand workspace or shop on SHAHCART stores."
    : isAdminFlow
      ? "Restricted to accounts holding the server-verified platform administrator flag."
      : isCustomerFlow
        ? "Access your shopper profile, saved details, and verified order lookup."
        : "Access your brand workspaces, team roles, or customer account.";

  return (
    <div className="w-full">
      <div className="mb-8">
        <p className={eyebrowClass}>{eyebrowLabel}</p>
        <h2 className="type-heading-lg mt-2.5 text-obsidian">{heading}</h2>
        <p className="type-body mt-2.5 max-w-sm text-platinum">{description}</p>
      </div>

      {!isSignUp && isAdminFlow ? (
        <div className="mb-6 flex items-start gap-3 rounded-[10px] border border-hairline bg-frost-white px-4 py-3 text-[12px] leading-[1.45] text-obsidian">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-reef-teal" aria-hidden="true" />
          <span>
            Tenant owner and admin roles do not grant Super Admin access. Platform authority is
            checked strictly server-side.
          </span>
        </div>
      ) : null}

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
            placeholder={isAdminFlow ? "admin@yourbrand.com" : "you@example.com"}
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
                className="text-[12px] font-semibold tracking-[-0.12px] text-link-blue hover:underline"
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
            className="rounded-[10px] border border-signal-orange/40 bg-frost-white px-4 py-3 text-[13px] leading-[1.45] text-obsidian"
          >
            {state.error}
          </p>
        ) : null}

        {state.message ? (
          <p
            role="status"
            className="rounded-[10px] border border-hairline bg-frost-white px-4 py-3 text-[13px] leading-[1.45] text-obsidian"
          >
            {state.message}
          </p>
        ) : null}

        {/* Single filled chromatic CTA — Apple Blue #0071e3 */}
        <Button type="submit" className="mt-2 w-full" size="lg" disabled={isPending}>
          {isPending
            ? "Please wait…"
            : isSignUp
              ? "Create account"
              : isAdminFlow
                ? "Sign in to Admin Console"
                : "Sign in"}
        </Button>
      </form>

      <div className="mt-8 border-t border-hairline pt-6 text-center text-[13px] text-platinum">
        {isSignUp ? (
          <>
            Already have an account?{" "}
            <Link
              href={`/login${querySuffix}`}
              className="font-semibold text-link-blue hover:underline"
            >
              Sign in
            </Link>
          </>
        ) : (
          <>
            New to SHAHCART?{" "}
            <Link
              href={`/signup${querySuffix}`}
              className="font-semibold text-link-blue hover:underline"
            >
              Create an account
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
