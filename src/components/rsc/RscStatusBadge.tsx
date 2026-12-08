"use client";

import React from 'react';
import { StatusConflitoRsc, STATUS_RSC_COLORS } from '@/types/rsc';
import { cn } from '@/lib/utils';
import { CheckCircle2, Clock, FileCheck, HelpCircle, ArrowRightCircle, Sparkles } from 'lucide-react';

interface RscStatusBadgeProps {
  status: StatusConflitoRsc;
  className?: string;
  size?: 'sm' | 'md';
}

export function RscStatusBadge({ status, className, size = 'md' }: RscStatusBadgeProps) {
  const config = STATUS_RSC_COLORS[status] || {
    bg: 'bg-neutral-100 dark:bg-neutral-800',
    text: 'text-neutral-700 dark:text-neutral-300',
    border: 'border-neutral-300 dark:border-neutral-700',
  };

  const getIcon = () => {
    switch (status) {
      case 'Aguardando Solução':
        return <Clock className="h-3 w-3 shrink-0" />;
      case 'Solução Proposta por Construtora':
      case 'Solução Proposta por Projetista':
      case 'Solução Proposta por Cliente':
        return <ArrowRightCircle className="h-3 w-3 shrink-0" />;
      case 'Solução Aguardando Aprovação':
        return <Sparkles className="h-3 w-3 shrink-0" />;
      case 'Solução Aprovada':
        return <FileCheck className="h-3 w-3 shrink-0" />;
      case 'Encerrado':
        return <CheckCircle2 className="h-3 w-3 shrink-0" />;
      default:
        return <HelpCircle className="h-3 w-3 shrink-0" />;
    }
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 font-bold uppercase tracking-wider rounded-full border transition-all',
        config.bg,
        config.text,
        config.border,
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]',
        className
      )}
    >
      {getIcon()}
      <span className="truncate">{status}</span>
    </span>
  );
}
