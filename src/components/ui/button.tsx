import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
  {
    variants: {
      variant: {
        default:
          "bg-brand text-white hover:bg-brand-surface shadow-sm dark:bg-white dark:text-brand dark:hover:bg-neutral-100",
        destructive:
          "bg-rose-600 text-white hover:bg-rose-700 shadow-sm dark:bg-rose-900 dark:text-white dark:hover:bg-rose-800",
        outline:
          "border border-neutral-200 bg-white hover:bg-neutral-50 hover:text-brand dark:border-neutral-800 dark:bg-brand/40 dark:hover:bg-brand dark:hover:text-white",
        secondary:
          "bg-neutral-100 text-brand hover:bg-neutral-200 dark:bg-brand-surface dark:text-neutral-100 dark:hover:bg-brand-surface-hover",
        ghost:
          "hover:bg-neutral-100 hover:text-brand dark:hover:bg-brand-surface/50 dark:hover:text-white",
        link: "text-brand-accent underline-offset-4 hover:underline dark:text-brand-accent",
        brand: "bg-brand-accent text-white hover:bg-brand-accent-hover shadow-md shadow-brand-accent/25 font-semibold",
        "brand-gradient": "bg-gradient-to-r from-brand-accent to-brand-secondary text-white hover:opacity-95 shadow-md shadow-brand-accent/20 font-bold",
        indigo: "bg-brand-accent text-white hover:bg-brand-accent-hover shadow-md shadow-brand-accent/25 dark:bg-brand-accent dark:hover:bg-brand-accent-hover",
        emerald: "bg-emerald-500 text-white hover:bg-emerald-600 shadow-md shadow-emerald-500/25 dark:bg-emerald-500 dark:hover:bg-emerald-600",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-11 rounded-lg px-8 text-base",
        icon: "h-9 w-9 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
