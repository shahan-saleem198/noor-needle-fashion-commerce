import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "flex h-12 w-full rounded-[10px] border border-input bg-background px-4 py-3 text-[14px] tracking-[-0.22px] text-foreground transition-colors placeholder:text-platinum focus-visible:border-apple-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-apple-blue/25 disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";
