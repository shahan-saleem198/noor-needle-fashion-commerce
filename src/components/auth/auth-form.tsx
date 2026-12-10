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

  return (
    <Card className="border-0 bg-transparent shadow-none">
      <CardHeader className="px-0 pb-7 pt-0">
        <p className="eyebrow">{isSignUp ? "Create your account" : "Welcome back"}</p>
        <CardTitle className="mt-3 text-3xl leading-tight sm:text-4xl">{isSignUp ? "Begin with your brand." : "Sign in to your workspace."}</CardTitle>
        <CardDescription className="mt-2 max-w-sm leading-6">{isSignUp ? "Register to create and manage your fashion brand workspaces." : "Access your brand workspaces and team settings."}</CardDescription>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        <form action={formAction} className="space-y-5">
          {!isSignUp && redirectTo ? <input type="hidden" name="redirectTo" value={redirectTo} /> : null}
          {isSignUp ? <div className="space-y-2"><Label htmlFor="fullName">Full name</Label><Input id="fullName" name="fullName" type="text" placeholder="Amara Vance" required autoComplete="name" /></div> : null}
          <div className="space-y-2"><Label htmlFor="email">Email address</Label><Input id="email" name="email" type="email" placeholder="founder@atelierbrand.com" required autoComplete="email" /></div>
          <div className="space-y-2"><Label htmlFor="password">Password</Label><Input id="password" name="password" type="password" placeholder="Minimum 8 characters" required minLength={8} autoComplete={isSignUp ? "new-password" : "current-password"} /></div>
          {state.error ? <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{state.error}</p> : null}
          {state.message ? <p role="status" className="rounded-lg border border-border bg-secondary/70 px-3.5 py-3 text-sm text-secondary-foreground">{state.message}</p> : null}
          <Button type="submit" className="mt-1 w-full" size="lg" disabled={isPending}>{isPending ? "Please wait…" : isSignUp ? "Create account" : "Sign in"}</Button>
        </form>
        <div className="mt-7 border-t border-border pt-5 text-center text-sm text-muted-foreground">
          {isSignUp ? <>Already have an account? <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">Sign in</Link></> : <>New to Atelier Cloud? <Link href="/signup" className="font-semibold text-primary underline-offset-4 hover:underline">Create an account</Link></>}
        </div>
      </CardContent>
    </Card>
  );
}
