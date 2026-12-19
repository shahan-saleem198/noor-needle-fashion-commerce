import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[36px] text-[14px] font-semibold tracking-[-0.22px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-apple-blue focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45",
  {
    variants: {
      variant: {
        // DESIGN.md: Single filled chromatic CTA — Apple Blue #0071e3
        default: "bg-apple-blue text-paper-white hover:bg-[#0077ed]",
        destructive: "bg-obsidian text-frost-white hover:bg-graphite",
        outline:
          "border border-hairline bg-transparent text-obsidian hover:bg-frost-white",
        secondary: "bg-graphite text-frost-white hover:bg-smoke",
        ghost: "bg-transparent text-foreground hover:bg-black/5",
        link: "rounded-[10px] text-link-blue underline-offset-4 hover:underline",
      },
      size: {
        default: "px-5 py-2.5",
        sm: "px-4 py-2 text-[12px]",
        lg: "px-6 py-3 text-[15px]",
        icon: "h-10 w-10 shrink-0 rounded-[980px] p-0",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  ),
);
Button.displayName = "Button";

export { buttonVariants };
