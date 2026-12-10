import { AlertTriangle, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export function CatalogLoadingState({ title }: { title: string }) {
  return <div aria-busy="true" className="space-y-6"><div className="border-b border-border pb-6"><div className="h-3 w-28 animate-pulse rounded bg-muted" /><div className="mt-4 h-10 w-64 animate-pulse rounded bg-muted" /><div className="mt-3 h-4 w-80 max-w-full animate-pulse rounded bg-muted" /></div><Card><CardHeader><h2 className="text-xl font-semibold">Loading {title}</h2></CardHeader><CardContent className="space-y-3"><div className="h-11 animate-pulse rounded-lg bg-muted" /><div className="h-11 animate-pulse rounded-lg bg-muted" /><div className="h-11 animate-pulse rounded-lg bg-muted" /></CardContent></Card><span className="sr-only"><LoaderCircle className="h-4 w-4" />Loading {title}</span></div>;
}

export function CatalogErrorState({ reset }: { reset: () => void }) {
  return <Card role="alert"><CardHeader className="flex flex-row items-start gap-3"><AlertTriangle className="mt-1 h-5 w-5 text-destructive" aria-hidden="true" /><div><h2 className="text-xl font-semibold">Catalog could not be loaded</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Please retry. If this continues, confirm the catalog migration has been applied to this environment.</p></div></CardHeader><CardContent><Button type="button" variant="outline" onClick={reset}>Try again</Button></CardContent></Card>;
}
