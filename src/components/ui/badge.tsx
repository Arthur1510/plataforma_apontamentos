import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-brand text-white shadow dark:bg-white dark:text-brand",
        secondary:
          "border-transparent bg-neutral-100 text-brand dark:bg-brand-surface dark:text-neutral-100",
        destructive:
          "border-transparent bg-rose-600 text-white shadow dark:bg-rose-900 dark:text-white",
        outline: "text-brand dark:text-neutral-100 border-neutral-200 dark:border-neutral-800",
        
        // Variantes da marca
        brand: "border-transparent bg-brand-accent text-white font-bold shadow-xs",
        cyan: "border-brand-accent/40 bg-brand-accent/15 text-brand-accent-hover dark:bg-brand-accent/20 dark:text-brand-accent-light dark:border-brand-accent/40",
        emerald: "border-emerald-500/40 bg-emerald-500/15 text-[#047857] dark:bg-emerald-500/20 dark:text-[#34D399] dark:border-emerald-500/40",
        gradient: "border-transparent bg-gradient-to-r from-brand-accent to-brand-secondary text-white font-bold shadow-xs",

        // Custom domain status & priority badges
        aberto: "border-amber-500/40 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700/50",
        resolvido: "border-emerald-500/40 bg-emerald-50 text-[#047857] dark:bg-emerald-950/50 dark:text-[#34D399] dark:border-emerald-500/50",
        
        alta: "border-rose-500/40 bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-700/50",
        media: "border-orange-500/40 bg-orange-50 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-700/50",
        baixa: "border-brand-accent/40 bg-brand-accent/10 text-brand-accent-hover dark:bg-brand-accent/20 dark:text-brand-accent-light dark:border-brand-accent/50",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
