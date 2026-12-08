"use client";

import React, { SelectHTMLAttributes, forwardRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SelectNativeProps extends SelectHTMLAttributes<HTMLSelectElement> {
  variant?: 'default' | 'brand' | 'indigo' | 'amber' | 'emerald';
}

export const SelectNative = forwardRef<HTMLSelectElement, SelectNativeProps>(
  ({ className, children, variant = 'default', ...props }, ref) => {
    return (
      <div className="relative flex items-center w-full">
        <select
          ref={ref}
          className={cn(
            "appearance-none h-10 w-full rounded-xl px-3.5 pr-9 text-xs sm:text-sm font-medium transition-all duration-200 outline-none cursor-pointer",
            "bg-white dark:bg-brand/80 text-brand dark:text-neutral-100 border shadow-2xs",
            "border-neutral-200 dark:border-neutral-800 hover:border-brand-accent dark:hover:border-brand-accent",
            "focus:ring-2 focus:ring-brand-accent/20 focus:border-brand-accent dark:focus:border-brand-accent",
            (variant === 'brand' || variant === 'indigo') && "border-brand-accent/40 dark:border-brand-accent/40 bg-brand-accent/5 dark:bg-brand-accent/10 text-brand dark:text-brand-accent-light",
            variant === 'emerald' && "border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/30 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-200",
            variant === 'amber' && "border-amber-300 dark:border-amber-800/80 bg-amber-50/30 dark:bg-amber-950/30 text-amber-950 dark:text-amber-200",
            className
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown className="absolute right-3 h-4 w-4 text-neutral-400 dark:text-neutral-500 pointer-events-none transition-transform" />
      </div>
    );
  }
);

SelectNative.displayName = 'SelectNative';
