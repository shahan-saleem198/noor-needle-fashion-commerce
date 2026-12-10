import Link from "next/link";
import { ArrowRight, ShieldCheck, Sparkles, Store, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const foundations = [
  {
    icon: ShieldCheck,
    title: "Clear workspace boundaries",
    description: "Brand workspaces are resolved through the existing tenant context and access checks.",
  },
  {
    icon: Users,
    title: "Roles that make sense",
    description: "Owners, admins, merchandisers, and support roles have distinct team permissions.",
  },
  {
    icon: Store,
    title: "A home for your brand",
    description: "Create a workspace and assign access to the people who help run it.",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border/80 bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-3" aria-label="Atelier Cloud home">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Store className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <span>
              <span className="block font-editorial text-xl leading-none tracking-tight">Atelier Cloud</span>
              <span className="mt-1 block text-[0.62rem] uppercase tracking-[0.19em] text-muted-foreground">Fashion commerce workspace</span>
            </span>
          </Link>
          <nav className="flex items-center gap-2 sm:gap-3" aria-label="Main navigation">
            <Link href="/login"><Button variant="ghost" size="sm">Sign in</Button></Link>
            <Link href="/signup"><Button size="sm" className="px-4 sm:px-5">Create a workspace</Button></Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:py-24">
        <div className="max-w-2xl">
          <Badge variant="outline" className="mb-7 gap-2 border-primary/20 bg-white/70 px-3 py-1.5 text-primary">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />A more considered way to run your brand
          </Badge>
          <h1 className="max-w-xl text-5xl leading-[1.04] text-foreground sm:text-6xl lg:text-[4.5rem]">Make room for the work that makes your brand.</h1>
          <p className="mt-7 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">Atelier Cloud brings your fashion brand workspace and team into one calm, clearly governed place.</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link href="/signup"><Button size="lg" className="w-full gap-2 sm:w-auto">Create a workspace <ArrowRight className="h-4 w-4" aria-hidden="true" /></Button></Link>
            <Link href="/onboarding"><Button size="lg" variant="outline" className="w-full bg-white/70 sm:w-auto">Open your workspaces</Button></Link>
          </div>
          <p className="mt-5 text-xs leading-5 text-muted-foreground">Workspace membership and role access are checked by the existing application.</p>
        </div>

        <div className="editorial-panel relative overflow-hidden rounded-[2rem] border border-border/80 p-6 shadow-[0_24px_70px_-42px_rgba(41,34,30,0.35)] sm:p-9">
          <div className="absolute -right-14 -top-16 h-64 w-64 rounded-full border border-primary/10" aria-hidden="true" />
          <div className="absolute -right-4 -top-6 h-44 w-44 rounded-full border border-primary/10" aria-hidden="true" />
          <div className="relative flex min-h-[320px] flex-col justify-between rounded-2xl border border-white/70 bg-white/75 p-6 backdrop-blur sm:min-h-[390px] sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">A considered foundation</p>
                <h2 className="mt-3 max-w-sm text-3xl leading-tight sm:text-4xl">Built around the people behind the label.</h2>
              </div>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-primary"><Store className="h-5 w-5" aria-hidden="true" /></span>
            </div>
            <div className="mt-10 border-t border-border pt-5">
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="text-muted-foreground">Workspace access</span>
                <span className="inline-flex items-center gap-2 font-medium text-foreground"><span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />Role-based</span>
              </div>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">Keep the brand workspace distinct while giving each teammate the access their role allows.</p>
            </div>
          </div>
          <p className="relative mt-5 text-xs tracking-wide text-muted-foreground">Made for independent fashion teams</p>
        </div>
      </section>

      <section className="border-t border-border/80 bg-white/55">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
          <div className="mb-8 flex flex-col gap-3 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
            <div><p className="eyebrow">The foundation</p><h2 className="mt-3 text-3xl sm:text-4xl">Made for thoughtful operations.</h2></div>
            <p className="max-w-md text-sm leading-6 text-muted-foreground">A focused starting point for workspace setup and team access, with the existing security model at its core.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {foundations.map(({ icon: Icon, title, description }, index) => (
              <Card key={title} className="overflow-hidden">
                <CardHeader className="pb-3">
                  <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary"><Icon className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                  <p className="eyebrow">0{index + 1}</p><CardTitle className="text-xl">{title}</CardTitle>
                </CardHeader>
                <CardContent><CardDescription className="leading-6">{description}</CardDescription></CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-border/80 bg-background">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8"><span>Atelier Cloud</span><span>Fashion commerce workspace</span></div>
      </footer>
    </main>
  );
}
