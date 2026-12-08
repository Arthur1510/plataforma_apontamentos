"use client";

import React from 'react';
import { HardDrive } from 'lucide-react';
import { brand } from '@/config/brand';
import { publicBackend } from '@/lib/backend/public-config';

/**
 * Aviso exibido quando a plataforma roda no modo local (banco em arquivo e/ou sem login),
 * indicado para demonstração e desenvolvimento. Em Supabase ou PostgreSQL não exibe nada.
 */
export function BackendStatusBanner() {
  const fileData = publicBackend.data === 'file';
  const noAuth = publicBackend.auth === 'none';

  if (!fileData && !noAuth) return null;

  const detalhes = [
    fileData ? 'dados gravados em arquivo no servidor' : null,
    noAuth ? 'acesso sem login' : null,
  ]
    .filter(Boolean)
    .join(' • ');

  return (
    <div className="w-full mb-6">
      <div className="rounded-xl border border-brand-accent/30 bg-neutral-50/70 p-4 dark:bg-brand dark:border-brand-surface flex items-center justify-between gap-3 text-xs sm:text-sm text-brand dark:text-neutral-100 shadow-sm">
        <div className="flex items-center gap-2.5">
          <HardDrive className="h-5 w-5 text-brand-accent dark:text-brand-accent-light shrink-0" />
          <div>
            <span className="font-bold">{brand.shortName} • Modo local de demonstração</span>
            <span className="hidden sm:inline text-neutral-600 dark:text-neutral-400"> | {detalhes}</span>
          </div>
        </div>
        <span className="text-[11px] font-mono bg-brand-accent/15 dark:bg-brand-accent/25 px-2 py-1 rounded text-brand-accent-hover dark:text-brand-accent-light font-bold shrink-0">
          Local Mode
        </span>
      </div>
    </div>
  );
}
