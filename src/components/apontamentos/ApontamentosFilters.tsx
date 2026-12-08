"use client";

import React from 'react';
import { Search, Filter, RefreshCw, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { MultiSelectFilter, MultiSelectOption } from '@/components/ui/multi-select-filter';
import { DateRangeFilter } from '@/components/ui/date-range-filter';
import { SelectNative } from '@/components/ui/select-native';
import { DISCIPLINAS_OPCOES, Projeto, TIPOS_CONFLITO_OPCOES } from '@/types/apontamento';
import { SortCriteria, SORT_OPTIONS } from '@/lib/sorting';
import { formatDateShort } from '@/lib/utils';

interface ApontamentosFiltersProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  selectedStatus: string[];
  onStatusChange: (status: string[]) => void;
  selectedPrioridades: string[];
  onPrioridadesChange: (prioridades: string[]) => void;
  selectedDisciplinasOrigem?: string[];
  onDisciplinasOrigemChange?: (disciplinas: string[]) => void;
  selectedDisciplinasDestino?: string[];
  onDisciplinasDestinoChange?: (disciplinas: string[]) => void;
  // Retrocompatibilidade opcional
  selectedDisciplinas?: string[];
  onDisciplinasChange?: (disciplinas: string[]) => void;
  selectedTiposConflito: string[];
  onTiposConflitoChange: (tipos: string[]) => void;
  selectedProjetos: string[];
  onProjetosChange: (projetosIds: string[]) => void;
  dataInicio?: string;
  dataFim?: string;
  onDateRangeChange?: (inicio: string, fim: string) => void;
  projetosList: Projeto[];
  onResetFilters: () => void;
  sortCriteria?: SortCriteria;
  onSortCriteriaChange?: (criteria: SortCriteria) => void;
}

export function ApontamentosFilters({
  searchTerm,
  onSearchChange,
  selectedStatus,
  onStatusChange,
  selectedPrioridades,
  onPrioridadesChange,
  selectedDisciplinasOrigem = [],
  onDisciplinasOrigemChange = () => {},
  selectedDisciplinasDestino = [],
  onDisciplinasDestinoChange = () => {},
  selectedDisciplinas = [],
  onDisciplinasChange,
  selectedTiposConflito,
  onTiposConflitoChange,
  selectedProjetos,
  onProjetosChange,
  dataInicio = '',
  dataFim = '',
  onDateRangeChange,
  projetosList,
  onResetFilters,
  sortCriteria = 'data_desc',
  onSortCriteriaChange,
}: ApontamentosFiltersProps) {
  const hasActiveFilters =
    Boolean(searchTerm) ||
    selectedStatus.length > 0 ||
    selectedPrioridades.length > 0 ||
    selectedDisciplinasOrigem.length > 0 ||
    selectedDisciplinasDestino.length > 0 ||
    selectedDisciplinas.length > 0 ||
    selectedTiposConflito.length > 0 ||
    selectedProjetos.length > 0 ||
    Boolean(dataInicio || dataFim);

  const projetoOptions: MultiSelectOption[] = projetosList.map((p) => ({
    value: p.id,
    label: p.nome,
  }));

  const tipoConflitoOptions: MultiSelectOption[] = TIPOS_CONFLITO_OPCOES.map((tc) => ({
    value: tc,
    label: tc,
  }));

  const statusOptions: MultiSelectOption[] = [
    { value: 'Aberto', label: 'Aberto' },
    { value: 'Resolvido', label: 'Resolvido' },
  ];

  const prioridadeOptions: MultiSelectOption[] = [
    { value: 'Alta', label: 'Alto' },
    { value: 'Média', label: 'Médio' },
    { value: 'Baixa', label: 'Baixo' },
  ];

  const disciplinaOptions: MultiSelectOption[] = DISCIPLINAS_OPCOES.map((d) => ({
    value: d,
    label: d,
  }));

  return (
    <div className="bg-white dark:bg-brand/90 border border-neutral-200/80 dark:border-brand-surface rounded-2xl p-4 shadow-2xs space-y-3.5">
      {/* Cabeçalho do Bloco de Filtros */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 text-xs font-extrabold text-brand dark:text-neutral-100 uppercase tracking-wider">
          <Filter className="h-3.5 w-3.5 text-brand-accent dark:text-brand-accent-light" /> Filtros Dinâmicos (Multi-Seleção)
        </div>

        <div className="flex items-center gap-2.5 self-end sm:self-auto">
          {onSortCriteriaChange && (
            <div className="flex items-center gap-1.5 text-xs">
              <label htmlFor="filter-sort" className="font-bold text-neutral-500 text-[10.5px] uppercase tracking-wider shrink-0">
                Ordenar:
              </label>
              <div className="w-48 sm:w-56">
                <SelectNative
                  id="filter-sort"
                  value={sortCriteria}
                  onChange={(e) => onSortCriteriaChange(e.target.value as SortCriteria)}
                  className="h-8 text-xs font-semibold rounded-xl bg-neutral-50 dark:bg-brand-bg border-neutral-200 dark:border-brand-surface"
                >
                  {SORT_OPTIONS.filter((o) => o.value !== 'manual').map((opt) => (
                    <option key={`opt-filter-${opt.value}`} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </SelectNative>
              </div>
            </div>
          )}

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onResetFilters}
              className="text-xs font-semibold text-neutral-500 hover:text-rose-500 dark:text-neutral-400 dark:hover:text-rose-400 h-8 gap-1 shrink-0"
            >
              <RefreshCw className="h-3 w-3" /> Limpar Filtros
            </Button>
          )}
        </div>
      </div>

      {/* Grid de Controles Multi-Select e Data */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-8 gap-2.5">
        {/* Campo de Busca Textual */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <Input
            placeholder="Buscar por texto..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 text-xs sm:text-sm h-10 rounded-xl"
          />
        </div>

        {/* Multi-Select de Projetos */}
        <MultiSelectFilter
          label="Projeto"
          placeholder="Todos"
          options={projetoOptions}
          selectedValues={selectedProjetos}
          onChange={onProjetosChange}
          variant="brand"
          searchable
        />

        {/* Multi-Select de Tipo de Apontamento */}
        <MultiSelectFilter
          label="Tipo"
          placeholder="Todos"
          options={tipoConflitoOptions}
          selectedValues={selectedTiposConflito}
          onChange={onTiposConflitoChange}
          variant="amber"
          searchable
        />

        {/* Multi-Select de Status */}
        <MultiSelectFilter
          label="Status"
          placeholder="Todos"
          options={statusOptions}
          selectedValues={selectedStatus}
          onChange={onStatusChange}
          variant="emerald"
        />

        {/* Multi-Select de Prioridade */}
        <MultiSelectFilter
          label="Prioridade"
          placeholder="Todas"
          options={prioridadeOptions}
          selectedValues={selectedPrioridades}
          onChange={onPrioridadesChange}
          variant="default"
        />

        {/* Multi-Select de Disciplina de Origem */}
        <MultiSelectFilter
          label="Disc. Origem"
          placeholder="Todas"
          options={disciplinaOptions}
          selectedValues={selectedDisciplinasOrigem}
          onChange={onDisciplinasOrigemChange}
          variant="brand"
          searchable
        />

        {/* Multi-Select de Disciplina de Destino */}
        <MultiSelectFilter
          label="Disc. Destino"
          placeholder="Todas"
          options={disciplinaOptions}
          selectedValues={selectedDisciplinasDestino}
          onChange={onDisciplinasDestinoChange}
          variant="default"
          searchable
        />

        {/* Filtro de Intervalo de Datas */}
        <DateRangeFilter
          label="Data"
          placeholder="Todas"
          dataInicio={dataInicio}
          dataFim={dataFim}
          onChange={onDateRangeChange || (() => {})}
          variant="brand"
        />
      </div>

      {/* Chips / Tags de Filtros Ativos (Removíveis com 1 clique) */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-neutral-100 dark:border-brand-surface text-xs">
          <span className="text-[11px] font-bold text-neutral-400 mr-1">Filtros ativos:</span>

          {searchTerm && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-brand-surface text-brand dark:text-neutral-200 text-[11px] font-medium border border-neutral-200 dark:border-neutral-700">
              Busca: &quot;{searchTerm}&quot;
              <button type="button" onClick={() => onSearchChange('')} className="hover:text-rose-500">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {selectedProjetos.map((projId) => {
            const name = projetosList.find((p) => p.id === projId)?.nome || projId;
            return (
              <span key={`chip-proj-${projId}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-accent/15 text-brand-accent-hover dark:text-brand-accent-light text-[11px] font-bold border border-brand-accent/30">
                Proj: {name}
                <button type="button" onClick={() => onProjetosChange(selectedProjetos.filter((id) => id !== projId))} className="hover:text-rose-500">
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}

          {selectedTiposConflito.map((tipo) => (
            <span key={`chip-tc-${tipo}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-[11px] font-bold border border-amber-300 dark:border-amber-800">
              {tipo}
              <button type="button" onClick={() => onTiposConflitoChange(selectedTiposConflito.filter((t) => t !== tipo))} className="hover:text-rose-500">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}

          {selectedStatus.map((st) => (
            <span key={`chip-st-${st}`} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${st === 'Aberto' ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 border-amber-300 dark:border-amber-800' : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 border-emerald-300 dark:border-emerald-800'}`}>
              Status: {st}
              <button type="button" onClick={() => onStatusChange(selectedStatus.filter((s) => s !== st))} className="hover:text-rose-500">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}

          {selectedPrioridades.map((prio) => (
            <span key={`chip-prio-${prio}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-brand-surface text-brand dark:text-neutral-200 text-[11px] font-bold border border-neutral-200 dark:border-neutral-700">
              Prio: {prio}
              <button type="button" onClick={() => onPrioridadesChange(selectedPrioridades.filter((p) => p !== prio))} className="hover:text-rose-500">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}

          {selectedDisciplinasOrigem.map((disc) => (
            <span key={`chip-disc-origem-${disc}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-neutral-50 dark:bg-brand-accent/15 text-brand-accent-hover dark:text-brand-accent-light text-[11px] font-bold border border-brand-accent/30">
              Origem: {disc}
              <button type="button" onClick={() => onDisciplinasOrigemChange(selectedDisciplinasOrigem.filter((d) => d !== disc))} className="hover:text-rose-500">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}

          {selectedDisciplinasDestino.map((disc) => (
            <span key={`chip-disc-destino-${disc}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-neutral-50 dark:bg-neutral-950/40 text-neutral-700 dark:text-neutral-300 text-[11px] font-bold border border-neutral-300 dark:border-neutral-800">
              Destino: {disc}
              <button type="button" onClick={() => onDisciplinasDestinoChange(selectedDisciplinasDestino.filter((d) => d !== disc))} className="hover:text-rose-500">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}

          {selectedDisciplinas.map((disc) => (
            <span key={`chip-disc-${disc}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-neutral-50 dark:bg-brand-accent/15 text-brand-accent-hover dark:text-brand-accent-light text-[11px] font-bold border border-brand-accent/30">
              Disc: {disc}
              <button type="button" onClick={() => onDisciplinasChange && onDisciplinasChange(selectedDisciplinas.filter((d) => d !== disc))} className="hover:text-rose-500">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}

          {(dataInicio || dataFim) && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-brand-surface text-brand dark:text-neutral-200 text-[11px] font-bold border border-neutral-200 dark:border-neutral-700">
              Data: {dataInicio && dataFim ? (dataInicio === dataFim ? formatDateShort(dataInicio) : `${formatDateShort(dataInicio)} a ${formatDateShort(dataFim)}`) : dataInicio ? `A partir de ${formatDateShort(dataInicio)}` : `Até ${formatDateShort(dataFim)}`}
              <button type="button" onClick={() => onDateRangeChange?.('', '')} className="hover:text-rose-500">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
