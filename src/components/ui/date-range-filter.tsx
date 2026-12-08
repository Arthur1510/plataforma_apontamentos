"use client";

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Calendar as CalendarIcon, ChevronDown, RotateCcw, Check } from 'lucide-react';
import { cn, formatDateShort } from '@/lib/utils';

interface DateRangeFilterProps {
  dataInicio: string; // YYYY-MM-DD
  dataFim: string;    // YYYY-MM-DD
  onChange: (inicio: string, fim: string) => void;
  label?: string;
  placeholder?: string;
  className?: string;
  variant?: 'default' | 'brand' | 'amber' | 'emerald';
}

function getTodayString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDateNDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getFirstDayOfMonth(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}-01`;
}

function getFirstDayOfYear(): string {
  const now = new Date();
  return `${now.getFullYear()}-01-01`;
}

export function DateRangeFilter({
  dataInicio,
  dataFim,
  onChange,
  label = 'Data',
  placeholder = 'Todas',
  className,
  variant = 'default',
}: DateRangeFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Estados locais para edição antes de aplicar
  const [tempInicio, setTempInicio] = useState(dataInicio);
  const [tempFim, setTempFim] = useState(dataFim);

  // Sincronizar com props quando o modal abrir ou props mudarem
  useEffect(() => {
    setTempInicio(dataInicio);
    setTempFim(dataFim);
  }, [dataInicio, dataFim, isOpen]);

  // Fechar ao clicar fora
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const hasActiveFilter = Boolean(dataInicio || dataFim);

  // Texto exibido no botão
  const buttonDisplayText = useMemo(() => {
    if (!dataInicio && !dataFim) {
      return `${label}: ${placeholder}`;
    }
    if (dataInicio && dataFim) {
      if (dataInicio === dataFim) {
        return `${label}: ${formatDateShort(dataInicio)}`;
      }
      return `${label}: ${formatDateShort(dataInicio)} a ${formatDateShort(dataFim)}`;
    }
    if (dataInicio) {
      return `${label}: a partir de ${formatDateShort(dataInicio)}`;
    }
    return `${label}: até ${formatDateShort(dataFim)}`;
  }, [label, placeholder, dataInicio, dataFim]);

  const handleApply = () => {
    onChange(tempInicio, tempFim);
    setIsOpen(false);
  };

  const handleClear = () => {
    setTempInicio('');
    setTempFim('');
    onChange('', '');
    setIsOpen(false);
  };

  const applyPreset = (inicio: string, fim: string) => {
    setTempInicio(inicio);
    setTempFim(fim);
    onChange(inicio, fim);
    setIsOpen(false);
  };

  const today = getTodayString();

  return (
    <div className={cn("relative w-full", className)} ref={dropdownRef}>
      {/* Botão Gatilho */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "w-full h-10 px-3.5 flex items-center justify-between rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer shadow-2xs border text-left",
          "bg-white dark:bg-brand/80 text-brand dark:text-neutral-100",
          hasActiveFilter
            ? "border-brand-accent ring-1 ring-brand-accent/30 dark:border-brand-accent bg-brand-accent/5 text-brand-accent-hover dark:text-brand-accent-light"
            : "border-neutral-200 dark:border-brand-surface hover:border-brand-accent dark:hover:border-brand-accent",
          variant === 'amber' && hasActiveFilter && "border-amber-400 bg-amber-50/40 text-amber-900 dark:text-amber-200 dark:bg-amber-950/30",
          variant === 'emerald' && hasActiveFilter && "border-emerald-400 bg-emerald-50/40 text-emerald-900 dark:text-emerald-200 dark:bg-emerald-950/30"
        )}
      >
        <div className="flex items-center gap-2 truncate pr-2">
          <CalendarIcon className={cn("h-3.5 w-3.5 shrink-0", hasActiveFilter ? "text-brand-accent dark:text-brand-accent-light" : "text-neutral-400")} />
          <span className="truncate">{buttonDisplayText}</span>
          {hasActiveFilter && (
            <span className="w-2 h-2 rounded-full bg-brand-accent shrink-0" />
          )}
        </div>
        <ChevronDown className={cn("h-4 w-4 text-neutral-400 dark:text-neutral-400 shrink-0 transition-transform duration-200", isOpen && "rotate-180")} />
      </button>

      {/* Menu Suspenso (Dropdown) */}
      {isOpen && (
        <div className="absolute z-50 mt-1.5 w-80 max-w-[95vw] sm:max-w-sm bg-white dark:bg-brand border border-neutral-200 dark:border-brand-surface rounded-2xl shadow-xl p-3 space-y-3 animate-in fade-in-0 zoom-in-95 duration-150">
          {/* Cabeçalho */}
          <div className="flex items-center justify-between pb-2 border-b border-neutral-100 dark:border-brand-surface">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-brand dark:text-neutral-200 uppercase tracking-wider">
              <CalendarIcon className="h-3.5 w-3.5 text-brand-accent" />
              <span>Filtrar por Período</span>
            </div>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleClear}
                className="text-[10px] font-bold text-rose-500 hover:underline flex items-center gap-0.5 cursor-pointer"
              >
                <RotateCcw className="h-2.5 w-2.5" /> Limpar
              </button>
            )}
          </div>

          {/* Atalhos Rápidos (Presets) */}
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-400 uppercase tracking-wider block">
              Atalhos Rápidos:
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset(today, today)}
                className="px-2 py-1.5 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-50 hover:bg-brand-accent/15 hover:text-brand-accent-hover dark:bg-brand-bg dark:hover:bg-brand-surface transition-colors text-left truncate cursor-pointer border border-neutral-100 dark:border-neutral-800"
              >
                Hoje
              </button>
              <button
                type="button"
                onClick={() => applyPreset(getDateNDaysAgo(6), today)}
                className="px-2 py-1.5 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-50 hover:bg-brand-accent/15 hover:text-brand-accent-hover dark:bg-brand-bg dark:hover:bg-brand-surface transition-colors text-left truncate cursor-pointer border border-neutral-100 dark:border-neutral-800"
              >
                Últimos 7 dias
              </button>
              <button
                type="button"
                onClick={() => applyPreset(getDateNDaysAgo(29), today)}
                className="px-2 py-1.5 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-50 hover:bg-brand-accent/15 hover:text-brand-accent-hover dark:bg-brand-bg dark:hover:bg-brand-surface transition-colors text-left truncate cursor-pointer border border-neutral-100 dark:border-neutral-800"
              >
                Últimos 30 dias
              </button>
              <button
                type="button"
                onClick={() => applyPreset(getFirstDayOfMonth(), today)}
                className="px-2 py-1.5 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-50 hover:bg-brand-accent/15 hover:text-brand-accent-hover dark:bg-brand-bg dark:hover:bg-brand-surface transition-colors text-left truncate cursor-pointer border border-neutral-100 dark:border-neutral-800"
              >
                Este Mês
              </button>
              <button
                type="button"
                onClick={() => applyPreset(getFirstDayOfYear(), today)}
                className="col-span-2 px-2 py-1.5 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-50 hover:bg-brand-accent/15 hover:text-brand-accent-hover dark:bg-brand-bg dark:hover:bg-brand-surface transition-colors text-left truncate cursor-pointer border border-neutral-100 dark:border-neutral-800"
              >
                Este Ano ({new Date().getFullYear()})
              </button>
            </div>
          </div>

          {/* Inputs Personalizados De / Até */}
          <div className="space-y-2 pt-1 border-t border-neutral-100 dark:border-brand-surface">
            <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-400 uppercase tracking-wider block">
              Intervalo Personalizado:
            </span>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-neutral-500 dark:text-neutral-400 mb-0.5">
                  De (Início):
                </label>
                <input
                  type="date"
                  value={tempInicio}
                  onChange={(e) => setTempInicio(e.target.value)}
                  className="w-full h-8 px-2 text-xs rounded-lg bg-neutral-50 dark:bg-brand-bg border border-neutral-200 dark:border-brand-surface text-brand dark:text-neutral-100 focus:outline-none focus:border-brand-accent"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-neutral-500 dark:text-neutral-400 mb-0.5">
                  Até (Fim):
                </label>
                <input
                  type="date"
                  value={tempFim}
                  onChange={(e) => setTempFim(e.target.value)}
                  className="w-full h-8 px-2 text-xs rounded-lg bg-neutral-50 dark:bg-brand-bg border border-neutral-200 dark:border-brand-surface text-brand dark:text-neutral-100 focus:outline-none focus:border-brand-accent"
                />
              </div>
            </div>
          </div>

          {/* Rodapé com Botões de Ação */}
          <div className="pt-2 border-t border-neutral-100 dark:border-brand-surface flex items-center justify-between">
            <button
              type="button"
              onClick={handleClear}
              className="text-xs font-semibold text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white cursor-pointer"
            >
              Limpar
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-2.5 py-1 text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-brand-surface rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="px-3.5 py-1 text-xs font-bold bg-brand-accent text-white hover:bg-brand-accent-hover rounded-lg shadow-sm cursor-pointer flex items-center gap-1"
              >
                <Check className="h-3.5 w-3.5" /> Aplicar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
