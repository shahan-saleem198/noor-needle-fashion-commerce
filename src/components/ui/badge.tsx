import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-[980px] border px-3 py-1 text-[12px] font-semibold leading-none tracking-[-0.12px]",
  {
    variants: {
      variant: {
        default: "border-transparent bg-apple-blue text-paper-white",
        secondary: "border-transparent bg-frost-white text-obsidian",
        outline: "border-smoke bg-transparent text-frost-white",
        destructive: "border-transparent bg-obsidian text-frost-white",
      },
    },
    defaultVariants: { variant: "secondary" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
