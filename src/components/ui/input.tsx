import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => <input ref={ref} type={type} className={cn("flex h-11 w-full rounded-lg border border-input bg-white px-3.5 py-2.5 text-sm text-foreground shadow-sm shadow-black/[0.02] transition placeholder:text-muted-foreground/75 hover:border-foreground/25 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:bg-muted/60 disabled:opacity-70", className)} {...props} />,
);
Input.displayName = "Input";
