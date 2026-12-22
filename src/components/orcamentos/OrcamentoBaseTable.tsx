"use client";

import React, { useState, useMemo } from 'react';
import {
  ItemOrcamento,
  Obra,
  Contrato,
  StatusOrcamento,
  STATUS_ORCAMENTO_OPCOES,
  STATUS_ORCAMENTO_COLORS,
  CategoriaContrato,
  CATEGORIA_CONTRATO_OPCOES,
  CATEGORIA_CONTRATO_CONFIG,
  getCategoriaBadgeClass,
  normalizeCategoria,
} from '@/types/orcamento';
import { formatCurrency, formatPercent, getCanonicalObra } from '@/lib/orcamento-utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Search,
  Plus,
  Filter,
  DollarSign,
  FileSpreadsheet,
  Edit2,
  Trash2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Building,
  TrendingUp,
  TrendingDown,
  Info,
  X,
} from 'lucide-react';

interface OrcamentoBaseTableProps {
  orcamentos: ItemOrcamento[];
  contratos?: Contrato[];
  obras: Obra[];
  filtroObra: string;
  setFiltroObra: (obra: string) => void;
  onNovoItem: () => void;
  onEditarItem: (item: ItemOrcamento) => void;
  onExcluirItem: (id: string) => void;
  onMudarStatusItem?: (item: ItemOrcamento, novoStatus: StatusOrcamento) => void;
  onSalvarItem?: (item: ItemOrcamento) => Promise<boolean | void> | void;
}

type SortField =
  | 'obra'
  | 'categoria'
  | 'disciplina'
  | 'subdisciplina'
  | 'orcamento_base'
  | 'valor_tendencia'
  | 'valor_contratado'
  | 'saldo_a_contratar'
  | 'valor_medido'
  | 'saldo_medicao'
  | 'status';

type SortDirection = 'asc' | 'desc';

export function OrcamentoBaseTable({
  orcamentos,
  contratos = [],
  obras,
  filtroObra,
  setFiltroObra,
  onNovoItem,
  onEditarItem,
  onExcluirItem,
  onMudarStatusItem,
  onSalvarItem,
}: OrcamentoBaseTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filtroStatus, setFiltroStatus] = useState<string>('');
  const [filtroDisciplina, setFiltroDisciplina] = useState<string>('');
  const [filtroCategoria, setFiltroCategoria] = useState<'Todos' | CategoriaContrato>('Todos');

  // Estados de edição rápida de tendência
  const [itemParaEditarTendencia, setItemParaEditarTendencia] = useState<ItemOrcamento | null>(null);
  const [valorTendenciaTemp, setValorTendenciaTemp] = useState<string>('');
  const [justificativaTemp, setJustificativaTemp] = useState<string>('');
  const [isSavingTendencia, setIsSavingTendencia] = useState(false);

  const handleAbrirEdicaoTendencia = (item: ItemOrcamento) => {
    setItemParaEditarTendencia(item);
    setValorTendenciaTemp(String(item.valor_tendencia ?? item.tendencia_efetiva ?? item.orcamento_base ?? ''));
    setJustificativaTemp(item.justificativa_tendencia || '');
  };

  const handleSalvarTendenciaRapida = async () => {
    if (!itemParaEditarTendencia) return;
    setIsSavingTendencia(true);
    try {
      const num = valorTendenciaTemp.trim() === '' ? null : Number(valorTendenciaTemp);
      const just = justificativaTemp.trim() || null;
      const itemAtualizado: ItemOrcamento = {
        ...itemParaEditarTendencia,
        valor_tendencia: num,
        justificativa_tendencia: just,
      };
      if (onSalvarItem) {
        await onSalvarItem(itemAtualizado);
      } else {
        onEditarItem(itemAtualizado);
      }
      setItemParaEditarTendencia(null);
    } catch (err) {
      console.error('Erro ao salvar tendência rápida:', err);
      alert('Erro ao atualizar tendência.');
    } finally {
      setIsSavingTendencia(false);
    }
  };

  // Estados de ordenação
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else {
        // Terceiro clique reseta para o padrão multinível
        setSortField(null);
        setSortDirection('asc');
      }
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown className="h-3 w-3 text-neutral-400/40 group-hover:text-neutral-600 dark:group-hover:text-neutral-300 shrink-0 transition-colors" />
      );
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-brand-accent font-bold shrink-0" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-brand-accent font-bold shrink-0" />
    );
  };

  // Base de orçamentos filtrada por critérios exceto categoria
  const orcamentosBase = useMemo(() => {
    const canonFiltro = filtroObra ? getCanonicalObra(filtroObra, obras) : '';
    return orcamentos.filter((item) => {
      if (canonFiltro && getCanonicalObra(item.obra, obras) !== canonFiltro) return false;
      if (filtroStatus && item.status !== filtroStatus) return false;
      if (filtroDisciplina && item.disciplina !== filtroDisciplina) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchDisc = item.disciplina.toLowerCase().includes(q);
        const matchSub = item.subdisciplina.toLowerCase().includes(q);
        const matchObra = item.obra.toLowerCase().includes(q);
        if (!matchDisc && !matchSub && !matchObra) return false;
      }

      return true;
    });
  }, [orcamentos, obras, filtroObra, filtroStatus, filtroDisciplina, searchQuery]);

  const countTodos = orcamentosBase.length;
  const countsCategoria = useMemo(() => {
    const counts: Record<string, number> = {
      Todos: orcamentosBase.length,
    };
    CATEGORIA_CONTRATO_OPCOES.forEach((cat) => {
      counts[cat] = orcamentosBase.filter((o) => normalizeCategoria(o.categoria, o.disciplina) === cat).length;
    });
    return counts;
  }, [orcamentosBase]);

  // Lista única de disciplinas (considera filtro de obra caso selecionado)
  const disciplinasUnicas = useMemo(() => {
    const set = new Set<string>();
    const canonFiltro = filtroObra ? getCanonicalObra(filtroObra, obras) : '';
    const list = canonFiltro ? orcamentos.filter((o) => getCanonicalObra(o.obra, obras) === canonFiltro) : orcamentos;
    list.forEach((o) => {
      if (o.disciplina) set.add(o.disciplina);
    });
    return Array.from(set).sort();
  }, [orcamentos, obras, filtroObra]);

  // Filtros aplicados incluindo categoria
  const orcamentosFiltrados = useMemo(() => {
    if (filtroCategoria === 'Todos') return orcamentosBase;
    return orcamentosBase.filter((item) => normalizeCategoria(item.categoria, item.disciplina) === filtroCategoria);
  }, [orcamentosBase, filtroCategoria]);

  // Lista ordenada: padrão hierárquico (Obra ➔ Disciplina ➔ Subdisciplina) ou pela coluna ativa
  const orcamentosOrdenados = useMemo(() => {
    const list = [...orcamentosFiltrados];

    if (!sortField) {
      // 🌟 ORDENAÇÃO PADRÃO MULTINÍVEL (Hierárquica):
      // 1º Obra (A-Z) ➔ 2º Disciplina (A-Z) ➔ 3º Subdisciplina (A-Z)
      return list.sort((a, b) => {
        const cmpObra = (a.obra || '').localeCompare(b.obra || '', 'pt-BR', { numeric: true, sensitivity: 'base' });
        if (cmpObra !== 0) return cmpObra;

        const cmpDisc = (a.disciplina || '').localeCompare(b.disciplina || '', 'pt-BR', { sensitivity: 'base' });
        if (cmpDisc !== 0) return cmpDisc;

        return (a.subdisciplina || '').localeCompare(b.subdisciplina || '', 'pt-BR', { sensitivity: 'base' });
      });
    }

    return list.sort((a, b) => {
      let cmp = 0;

      switch (sortField) {
        case 'obra':
          cmp = (a.obra || '').localeCompare(b.obra || '', 'pt-BR', { numeric: true, sensitivity: 'base' });
          if (cmp === 0) {
            cmp = (a.disciplina || '').localeCompare(b.disciplina || '', 'pt-BR');
          }
          break;
        case 'categoria': {
          const catA = normalizeCategoria(a.categoria, a.disciplina);
          const catB = normalizeCategoria(b.categoria, b.disciplina);
          cmp = catA.localeCompare(catB, 'pt-BR');
          if (cmp === 0) {
            cmp = (a.disciplina || '').localeCompare(b.disciplina || '', 'pt-BR');
          }
          break;
        }
        case 'disciplina':
          cmp = (a.disciplina || '').localeCompare(b.disciplina || '', 'pt-BR');
          if (cmp === 0) {
            cmp = (a.subdisciplina || '').localeCompare(b.subdisciplina || '', 'pt-BR');
          }
          break;
        case 'subdisciplina':
          cmp = (a.subdisciplina || '').localeCompare(b.subdisciplina || '', 'pt-BR');
          break;
        case 'orcamento_base':
          cmp = (a.orcamento_base || 0) - (b.orcamento_base || 0);
          break;
        case 'valor_tendencia': {
          const valA = a.tendencia_efetiva ?? a.valor_tendencia ?? (a.orcamento_base || 0);
          const valB = b.tendencia_efetiva ?? b.valor_tendencia ?? (b.orcamento_base || 0);
          cmp = valA - valB;
          break;
        }
        case 'valor_contratado':
          cmp = (a.valor_contratado || 0) - (b.valor_contratado || 0);
          break;
        case 'saldo_a_contratar': {
          const valA = a.status === 'Cancelado' ? 0 : (a.saldo_a_contratar || 0);
          const valB = b.status === 'Cancelado' ? 0 : (b.saldo_a_contratar || 0);
          cmp = valA - valB;
          break;
        }
        case 'valor_medido':
          cmp = (a.valor_medido || 0) - (b.valor_medido || 0);
          break;
        case 'saldo_medicao':
          cmp = (a.saldo_medicao || 0) - (b.saldo_medicao || 0);
          break;
        case 'status':
          cmp = (a.status || '').localeCompare(b.status || '', 'pt-BR');
          break;
        default:
          cmp = 0;
      }

      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [orcamentosFiltrados, sortField, sortDirection]);

  // Totais da tabela filtrada
  const totais = useMemo(() => {
    let base = 0;
    let tendencia = 0;
    let contratado = 0;
    let saldoContratar = 0;
    let medido = 0;
    let saldoMedicao = 0;

    for (const o of orcamentosFiltrados) {
      base += o.orcamento_base || 0;
      tendencia += o.tendencia_efetiva ?? o.valor_tendencia ?? (o.orcamento_base || 0);
      contratado += o.valor_contratado || 0;
      saldoContratar += o.status === 'Cancelado' ? 0 : (o.saldo_a_contratar || 0);
      medido += o.valor_medido || 0;
      saldoMedicao += o.saldo_medicao || 0;
    }

    return {
      base,
      tendencia,
      contratado,
      saldoContratar,
      medido,
      saldoMedicao,
    };
  }, [orcamentosFiltrados]);

  return (
    <div className="space-y-4">
      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-brand border border-neutral-200 dark:border-brand-surface shadow-sm">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          {/* Busca por texto */}
          <div className="relative w-full sm:w-64 md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar disciplina, subdisciplina..."
              className="pl-9 text-xs h-9 rounded-xl bg-neutral-50 dark:bg-brand-surface border-neutral-200 dark:border-brand-surface"
            />
          </div>

          {/* Filtro Obra */}
          <select
            value={filtroObra}
            onChange={(e) => setFiltroObra(e.target.value)}
            className="text-xs font-semibold px-3 py-2 rounded-xl bg-neutral-50 dark:bg-brand-surface border border-neutral-200 dark:border-brand-surface text-neutral-800 dark:text-neutral-100 h-9 min-w-[140px] max-w-[200px] focus:outline-none focus:ring-2 focus:ring-brand-accent truncate"
          >
            <option value="">🏢 Todas as Obras</option>
            {obras.map((o) => (
              <option key={o.id} value={o.codigo}>
                {o.codigo} - {o.nome}
              </option>
            ))}
          </select>

          {/* Filtro Disciplina */}
          <select
            value={filtroDisciplina}
            onChange={(e) => setFiltroDisciplina(e.target.value)}
            className="text-xs font-semibold px-3 py-2 rounded-xl bg-neutral-50 dark:bg-brand-surface border border-neutral-200 dark:border-brand-surface text-neutral-800 dark:text-neutral-100 h-9 min-w-[140px] max-w-[200px] focus:outline-none focus:ring-2 focus:ring-brand-accent truncate"
          >
            <option value="">📐 Disciplinas</option>
            {disciplinasUnicas.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          {/* Filtro Status */}
          <select
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
            className="text-xs font-semibold px-3 py-2 rounded-xl bg-neutral-50 dark:bg-brand-surface border border-neutral-200 dark:border-brand-surface text-neutral-800 dark:text-neutral-100 h-9 min-w-[130px] max-w-[170px] focus:outline-none focus:ring-2 focus:ring-brand-accent"
          >
            <option value="">📋 Status</option>
            {STATUS_ORCAMENTO_OPCOES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          {/* Filtro Categoria */}
          <div className="flex flex-wrap items-center rounded-xl bg-neutral-100 dark:bg-brand-surface p-0.5 border border-neutral-200 dark:border-brand-surface min-h-9">
            <button
              type="button"
              onClick={() => setFiltroCategoria('Todos')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                filtroCategoria === 'Todos'
                  ? 'bg-white dark:bg-brand text-brand dark:text-white shadow-2xs'
                  : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
              }`}
            >
              Todos ({countTodos})
            </button>
            {CATEGORIA_CONTRATO_OPCOES.map((cat) => {
              const cfg = CATEGORIA_CONTRATO_CONFIG[cat];
              const isSelected = filtroCategoria === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFiltroCategoria(cat)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    isSelected
                      ? cfg.activeButton
                      : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
                  }`}
                >
                  {cfg.plural} ({countsCategoria[cat] || 0})
                </button>
              );
            })}
          </div>

          {(searchQuery || filtroObra || filtroDisciplina || filtroStatus || filtroCategoria !== 'Todos' || sortField !== null) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setFiltroObra('');
                setFiltroDisciplina('');
                setFiltroStatus('');
                setFiltroCategoria('Todos');
                setSortField(null);
                setSortDirection('asc');
              }}
              className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 h-9 px-2.5"
            >
              Limpar
            </Button>
          )}
        </div>

        {/* Botão Adicionar Item */}
        <div className="flex items-center gap-2 shrink-0 self-end xl:self-center">
          <Button
            size="sm"
            onClick={onNovoItem}
            className="bg-brand-accent hover:bg-brand-accent-hover text-white text-xs font-bold gap-1.5 h-9 px-3 rounded-xl shadow-xs"
          >
            <Plus className="h-4 w-4" /> Nova Linha de Orçamento
          </Button>
        </div>
      </div>

      {/* Tabela de Orçamentos */}
      <div className="rounded-2xl border border-neutral-200 dark:border-brand-surface bg-white dark:bg-brand overflow-hidden shadow-sm">
        {/* Barra informativa de ordenação atual */}
        <div className="px-4 py-2 bg-neutral-50/70 dark:bg-brand-raised/50 border-b border-neutral-200/80 dark:border-brand-surface flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500 dark:text-neutral-400">
          <div className="flex items-center gap-1.5 font-medium">
            <span>Ordem:</span>
            {!sortField ? (
              <span className="font-bold text-neutral-700 dark:text-neutral-200 bg-white dark:bg-brand px-2 py-0.5 rounded-md border border-neutral-200 dark:border-brand-surface">
                🏢 Obra ➔ 📑 Disciplina ➔ 📝 Subdisciplina (A–Z)
              </span>
            ) : (
              <span className="font-bold text-brand-accent-hover dark:text-brand-accent-light bg-brand-accent/10 px-2 py-0.5 rounded-md border border-brand-accent/30">
                Coluna: {sortField === 'obra' ? 'Obra' : sortField === 'categoria' ? 'Tipo' : sortField === 'disciplina' ? 'Disciplina' : sortField === 'subdisciplina' ? 'Subdisciplina' : sortField === 'orcamento_base' ? 'Orçamento Base' : sortField === 'valor_tendencia' ? 'Tendência' : sortField === 'valor_contratado' ? 'Valor Contratado' : sortField === 'saldo_a_contratar' ? 'Saldo a Contratar' : sortField === 'valor_medido' ? 'Valor Medido' : sortField === 'saldo_medicao' ? 'Saldo Medição' : 'Status'} ({sortDirection === 'asc' ? 'Crescente / A–Z' : 'Decrescente / Z–A'})
              </span>
            )}
          </div>

          {(() => {
            const naoOrcados = orcamentosFiltrados.filter((o) => o.origem === 'nao_orcado');
            if (naoOrcados.length === 0) return null;
            const totalNaoOrcado = naoOrcados.reduce((acc, o) => acc + (Number(o.valor_contratado) || 0), 0);
            return (
              <span className="font-bold text-rose-700 dark:text-rose-300 bg-rose-500/10 px-2 py-0.5 rounded-md border border-rose-500/30">
                Não orçado: {naoOrcados.length} {naoOrcados.length === 1 ? 'item' : 'itens'} · {formatCurrency(totalNaoOrcado)} contratado
              </span>
            );
          })()}

          {sortField && (
            <button
              type="button"
              onClick={() => {
                setSortField(null);
                setSortDirection('asc');
              }}
              className="text-[10px] font-bold text-neutral-500 hover:text-brand-accent dark:hover:text-brand-accent-light underline transition-colors"
            >
              Restaurar ordem padrão hierárquica
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-neutral-50 dark:bg-brand-surface text-neutral-600 dark:text-neutral-300 font-bold uppercase tracking-wider text-[11px] border-b border-neutral-200 dark:border-brand-surface">
              <tr>
                <th
                  onClick={() => handleSort('obra')}
                  className="py-3 px-3.5 cursor-pointer select-none group hover:bg-neutral-100 dark:hover:bg-brand-raised transition-colors"
                  title="Clique para ordenar por Obra"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Obra</span>
                    {renderSortIcon('obra')}
                  </div>
                </th>

                <th
                  onClick={() => handleSort('categoria')}
                  className="py-3 px-3.5 cursor-pointer select-none group hover:bg-neutral-100 dark:hover:bg-brand-raised transition-colors"
                  title="Clique para ordenar por Tipo (Projeto / Legalização / Qualidade...)"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Tipo</span>
                    {renderSortIcon('categoria')}
                  </div>
                </th>

                <th
                  onClick={() => handleSort('disciplina')}
                  className="py-3 px-3.5 cursor-pointer select-none group hover:bg-neutral-100 dark:hover:bg-brand-raised transition-colors"
                  title="Clique para ordenar por Disciplina (A–Z)"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Disciplina</span>
                    {renderSortIcon('disciplina')}
                  </div>
                </th>

                <th
                  onClick={() => handleSort('subdisciplina')}
                  className="py-3 px-3.5 cursor-pointer select-none group hover:bg-neutral-100 dark:hover:bg-brand-raised transition-colors"
                  title="Clique para ordenar por Subdisciplina (A–Z)"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Subdisciplina</span>
                    {renderSortIcon('subdisciplina')}
                  </div>
                </th>

                <th
                  onClick={() => handleSort('orcamento_base')}
                  className="py-3 px-3.5 text-right cursor-pointer select-none group hover:bg-neutral-100 dark:hover:bg-brand-raised transition-colors"
                  title="Clique para ordenar por Orçamento Base"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <span>Orçamento Base</span>
                    {renderSortIcon('orcamento_base')}
                  </div>
                </th>

                <th
                  onClick={() => handleSort('valor_tendencia')}
                  className="py-3 px-3.5 text-right cursor-pointer select-none group hover:bg-neutral-100 dark:hover:bg-brand-raised transition-colors"
                  title="Tendência de Contratação (previsão orçamentária considerando premissas de contratação)"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <TrendingUp className="h-3 w-3 text-neutral-500" />
                    <span>Tendência</span>
                    {renderSortIcon('valor_tendencia')}
                  </div>
                </th>

                <th
                  onClick={() => handleSort('valor_contratado')}
                  className="py-3 px-3.5 text-right cursor-pointer select-none group hover:bg-neutral-100 dark:hover:bg-brand-raised transition-colors"
                  title="Clique para ordenar por Valor Contratado"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <span>Valor Contratado</span>
                    {renderSortIcon('valor_contratado')}
                  </div>
                </th>

                <th
                  onClick={() => handleSort('saldo_a_contratar')}
                  className="py-3 px-3.5 text-right cursor-pointer select-none group hover:bg-neutral-100 dark:hover:bg-brand-raised transition-colors"
                  title="Clique para ordenar por Saldo a Contratar"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <span>Saldo a Contratar</span>
                    {renderSortIcon('saldo_a_contratar')}
                  </div>
                </th>

                <th
                  onClick={() => handleSort('valor_medido')}
                  className="py-3 px-3.5 text-right cursor-pointer select-none group hover:bg-neutral-100 dark:hover:bg-brand-raised transition-colors"
                  title="Clique para ordenar por Valor Medido"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <span>Valor Medido</span>
                    {renderSortIcon('valor_medido')}
                  </div>
                </th>

                <th
                  onClick={() => handleSort('saldo_medicao')}
                  className="py-3 px-3.5 text-right cursor-pointer select-none group hover:bg-neutral-100 dark:hover:bg-brand-raised transition-colors"
                  title="Clique para ordenar por Saldo Medição"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <span>Saldo Medição</span>
                    {renderSortIcon('saldo_medicao')}
                  </div>
                </th>

                <th
                  onClick={() => handleSort('status')}
                  className="py-3 px-3.5 text-center cursor-pointer select-none group hover:bg-neutral-100 dark:hover:bg-brand-raised transition-colors"
                  title="Clique para ordenar por Status"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span>Status</span>
                    {renderSortIcon('status')}
                  </div>
                </th>

                <th className="py-3 px-3.5 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-brand-surface/60 text-neutral-700 dark:text-neutral-200">
              {orcamentosOrdenados.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-10 text-center text-neutral-400">
                    Nenhum item de orçamento encontrado para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                orcamentosOrdenados.map((item) => {
                  const statusColor = STATUS_ORCAMENTO_COLORS[item.status] || {
                    bg: 'bg-neutral-100 dark:bg-neutral-800',
                    text: 'text-neutral-700 dark:text-neutral-300',
                    border: 'border-neutral-300',
                  };
                  const isCancelado = item.status === 'Cancelado';
                  const saldoAContratar = isCancelado ? 0 : (item.saldo_a_contratar || 0);
                  const isContratado = !isCancelado && (item.status === 'Contratado' || item.valor_contratado > 0);
                  const isEstouro = !isCancelado && saldoAContratar < -0.01;
                  const isEconomia = !isCancelado && isContratado && saldoAContratar > 0.01;

                  const valorTendenciaItem = item.tendencia_efetiva ?? item.valor_tendencia ?? item.orcamento_base;
                  const temTendenciaCustom = valorTendenciaItem !== item.orcamento_base;
                  const diffTendencia = valorTendenciaItem - item.orcamento_base;

                  return (
                    <tr
                      key={item.id}
                      className="group/row hover:bg-neutral-50 dark:hover:bg-brand-surface/30 transition-colors"
                    >
                      <td className="py-2.5 px-3.5 font-bold whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md bg-brand-accent/15 text-brand-accent-hover dark:text-brand-accent-light text-[10px] font-extrabold">
                          {item.obra}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold ${getCategoriaBadgeClass(normalizeCategoria(item.categoria, item.disciplina))}`}
                        >
                          {normalizeCategoria(item.categoria, item.disciplina)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 font-semibold text-neutral-900 dark:text-white max-w-[160px] break-words">
                        {item.disciplina}
                      </td>
                      <td className="py-2.5 px-3.5 text-neutral-600 dark:text-neutral-300 max-w-[180px] break-words">
                        {item.subdisciplina}
                        {item.origem === 'nao_orcado' && (
                          <span
                            title="Linha criada a partir de contrato/aditivo sem previsão no orçamento base (base R$ 0): todo o valor é estouro"
                            className="ml-1.5 inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30 align-middle whitespace-nowrap"
                          >
                            Não orçado
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-bold text-neutral-900 dark:text-white font-mono whitespace-nowrap">
                        {formatCurrency(item.orcamento_base)}
                      </td>

                      {/* Coluna Tendência de Contratação */}
                      <td className="py-2.5 px-3.5 text-right font-mono whitespace-nowrap bg-neutral-50/20 dark:bg-neutral-950/10">
                        <div className="flex flex-col items-end">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleAbrirEdicaoTendencia(item)}
                              className={`cursor-pointer hover:underline font-bold transition-colors text-right ${
                                temTendenciaCustom
                                  ? 'text-neutral-600 dark:text-neutral-400'
                                  : 'text-neutral-700 dark:text-neutral-300'
                              }`}
                              title="Clique para editar a tendência e premissa desta linha"
                            >
                              {formatCurrency(valorTendenciaItem)}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAbrirEdicaoTendencia(item)}
                              className="opacity-0 group-hover/row:opacity-100 p-0.5 rounded text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-400 transition-opacity"
                              title="Ajustar premissa de tendência"
                            >
                              <Edit2 className="h-2.5 w-2.5" />
                            </button>
                          </div>

                          {temTendenciaCustom ? (
                            <div className="flex items-center gap-1 mt-0.5">
                              {diffTendencia > 0 ? (
                                <span className="text-[9px] font-sans font-bold text-amber-600 dark:text-amber-400">
                                  ▲ +{formatCurrency(diffTendencia)}
                                </span>
                              ) : (
                                <span className="text-[9px] font-sans font-bold text-emerald-600 dark:text-emerald-400">
                                  ▼ -{formatCurrency(Math.abs(diffTendencia))}
                                </span>
                              )}
                              {item.justificativa_tendencia && (
                                <span
                                  className="text-[9px] font-sans text-neutral-600 dark:text-neutral-300 font-medium cursor-help max-w-[130px] truncate"
                                  title={`Premissa: ${item.justificativa_tendencia}`}
                                >
                                  • {item.justificativa_tendencia}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[9px] font-sans text-neutral-400 dark:text-neutral-500">
                              Igual à base
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-3.5 text-right font-semibold text-brand-accent-hover dark:text-brand-accent-light font-mono whitespace-nowrap">
                        {formatCurrency(item.valor_contratado)}
                      </td>
                      <td
                        className={`py-2.5 px-3.5 text-right font-semibold font-mono whitespace-nowrap ${
                          isCancelado
                            ? 'text-neutral-400 dark:text-neutral-500'
                            : isEstouro
                            ? 'text-rose-600 dark:text-rose-400'
                            : isEconomia
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-neutral-700 dark:text-neutral-300'
                        }`}
                      >
                        <div className="flex flex-col items-end">
                          <span>{formatCurrency(saldoAContratar)}</span>
                          {isCancelado && (
                            <span className="text-[9px] font-sans font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                              Cancelado
                            </span>
                          )}
                          {!isCancelado && temTendenciaCustom && (
                            <span className="text-[9px] font-sans font-semibold text-neutral-600 dark:text-neutral-400">
                              Pela tendência
                            </span>
                          )}
                          {isEstouro && (
                            <span className="text-[9px] font-sans font-bold uppercase tracking-wider text-rose-500 dark:text-rose-400">
                              Acima do orçado
                            </span>
                          )}
                          {isEconomia && (
                            <span className="text-[9px] font-sans font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                              Economia
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-semibold text-emerald-600 dark:text-emerald-400 font-mono whitespace-nowrap">
                        {formatCurrency(item.valor_medido)}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-semibold text-neutral-600 dark:text-neutral-400 font-mono whitespace-nowrap">
                        {formatCurrency(item.saldo_medicao)}
                      </td>
                      <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                        <select
                          value={item.status}
                          onChange={(e) => onMudarStatusItem?.(item, e.target.value as StatusOrcamento)}
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-accent ${statusColor.bg} ${statusColor.text} ${statusColor.border}`}
                          title="Alterar status do orçamento"
                        >
                          {STATUS_ORCAMENTO_OPCOES.map((st) => (
                            <option key={st} value={st} className="bg-white dark:bg-brand text-neutral-800 dark:text-neutral-100 font-semibold">
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3.5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => onEditarItem(item)}
                            title="Editar Item"
                            className="p-1 rounded-md text-neutral-400 hover:text-brand-accent hover:bg-neutral-100 dark:hover:bg-brand-surface transition-colors"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => onExcluirItem(item.id)}
                            title="Excluir Item"
                            className="p-1 rounded-md text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* Linha de Totais */}
            <tfoot className="bg-neutral-100/90 dark:bg-brand-deep text-neutral-900 dark:text-white font-extrabold border-t-2 border-neutral-300 dark:border-brand-accent/40">
              <tr>
                <td colSpan={4} className="py-3 px-3.5 text-left uppercase tracking-wider text-xs">
                  Totais ({orcamentosFiltrados.length} itens)
                </td>
                <td className="py-3 px-3.5 text-right text-xs">
                  {formatCurrency(totais.base)}
                </td>
                <td className="py-3 px-3.5 text-right text-xs font-mono bg-neutral-50/20 dark:bg-neutral-950/20">
                  <div className="flex flex-col items-end">
                    <span className="text-neutral-600 dark:text-neutral-400 font-extrabold">
                      {formatCurrency(totais.tendencia)}
                    </span>
                    {Math.abs(totais.tendencia - totais.base) > 0.01 && (
                      <span
                        className={`text-[10px] font-sans font-bold ${
                          totais.tendencia > totais.base
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {totais.tendencia > totais.base
                          ? `▲ +${formatCurrency(totais.tendencia - totais.base)}`
                          : `▼ -${formatCurrency(totais.base - totais.tendencia)}`}
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-3 px-3.5 text-right text-xs text-brand-accent-hover dark:text-brand-accent-light">
                  {formatCurrency(totais.contratado)}
                </td>
                <td
                  className={`py-3 px-3.5 text-right text-xs ${
                    totais.saldoContratar < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : totais.contratado > 0 && totais.saldoContratar > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-neutral-900 dark:text-white'
                  }`}
                >
                  {formatCurrency(totais.saldoContratar)}
                </td>
                <td className="py-3 px-3.5 text-right text-xs text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(totais.medido)}
                </td>
                <td className="py-3 px-3.5 text-right text-xs text-neutral-600 dark:text-neutral-400">
                  {formatCurrency(totais.saldoMedicao)}
                </td>
                <td colSpan={2}></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Modal de Edição Rápida da Tendência */}
      {itemParaEditarTendencia && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-xs animate-in fade-in-0">
          <div className="bg-white dark:bg-brand rounded-2xl border border-neutral-200 dark:border-brand-surface max-w-sm w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-brand-surface pb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-neutral-50 dark:bg-neutral-950/60 text-neutral-600 dark:text-neutral-400">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-neutral-900 dark:text-white">Tendência de Contratação</h4>
                  <p className="text-[11px] text-neutral-500 truncate max-w-[200px]">
                    {itemParaEditarTendencia.obra} - {itemParaEditarTendencia.disciplina}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setItemParaEditarTendencia(null)}
                className="text-neutral-400 hover:text-neutral-600 dark:hover:text-white p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="text-xs p-2.5 rounded-xl bg-neutral-50 dark:bg-brand-surface border border-neutral-200 dark:border-neutral-700 flex justify-between">
                <span className="text-neutral-500 dark:text-neutral-400">Orçamento Base:</span>
                <span className="font-bold font-mono text-neutral-900 dark:text-white">
                  {formatCurrency(itemParaEditarTendencia.orcamento_base)}
                </span>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Novo Valor de Tendência (R$)
                </label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={valorTendenciaTemp}
                  onChange={(e) => setValorTendenciaTemp(e.target.value)}
                  placeholder={`Padrão: ${itemParaEditarTendencia.orcamento_base}`}
                  className="text-xs h-9 rounded-xl font-bold font-mono"
                  autoFocus
                />
                <p className="text-[10px] text-neutral-500 mt-1">
                  * Se vazio ou igual à base, assume o Orçamento Base.
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Premissa / Justificativa
                </label>
                <Input
                  value={justificativaTemp}
                  onChange={(e) => setJustificativaTemp(e.target.value)}
                  placeholder="Ex: Aumento devido a cotações ou mudança de premissa..."
                  className="text-xs h-9 rounded-xl"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100 dark:border-brand-surface">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setItemParaEditarTendencia(null)}
                className="text-xs"
              >
                Cancelar
              </Button>
              <Button
                size="sm"
                disabled={isSavingTendencia}
                onClick={handleSalvarTendenciaRapida}
                className="bg-neutral-600 hover:bg-neutral-700 text-white text-xs font-bold gap-1.5"
              >
                {isSavingTendencia ? 'Salvando...' : 'Salvar Tendência'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
