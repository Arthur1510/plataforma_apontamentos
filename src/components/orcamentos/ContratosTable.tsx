"use client";

import React, { useState, useMemo } from 'react';
import {
  Contrato,
  Medicao,
  Obra,
  Fornecedor,
  STATUS_CONTRATO_COLORS,
  CategoriaContrato,
  CATEGORIA_CONTRATO_OPCOES,
  CATEGORIA_CONTRATO_CONFIG,
  getCategoriaBadgeClass,
} from '@/types/orcamento';
import {
  formatCurrency,
  formatPercent,
  getCanonicalObra,
  getObraStatus,
  getApropriacoesValidas,
} from '@/lib/orcamento-utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Search,
  Plus,
  Briefcase,
  Eye,
  Edit2,
  Trash2,
  PlusCircle,
  Building,
  FilePlus2,
  FileX2,
  LayoutGrid,
  List,
  AlertTriangle,
} from 'lucide-react';

function RateioBadge({ contrato }: { contrato: Contrato }) {
  const parcelas = getApropriacoesValidas(contrato);
  if (parcelas.length === 0) return null;
  return (
    <span
      title={parcelas.map((p) => `${p.subdisciplina}: ${formatCurrency(p.valor)}`).join('\n')}
      className="inline-block ml-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-brand-accent/10 text-brand-accent-hover dark:text-brand-accent-light border border-brand-accent/30 align-middle"
    >
      Rateado ({parcelas.length})
    </span>
  );
}

interface ContratosTableProps {
  contratos: Contrato[];
  medicoes: Medicao[];
  obras: Obra[];
  fornecedores: Fornecedor[];
  filtroObra: string;
  setFiltroObra: (obra: string) => void;
  onNovoContrato: () => void;
  onEditarContrato: (contrato: Contrato) => void;
  onExcluirContrato: (id: string) => void;
  onVerMedicoesContrato: (contrato: Contrato) => void;
  onNovaMedicaoParaContrato: (contrato: Contrato) => void;
  onAbrirAditivo?: (contrato: Contrato) => void;
  onAbrirDistrato?: (contrato: Contrato) => void;
}

export function ContratosTable({
  contratos,
  medicoes,
  obras,
  fornecedores,
  filtroObra,
  setFiltroObra,
  onNovoContrato,
  onEditarContrato,
  onExcluirContrato,
  onVerMedicoesContrato,
  onNovaMedicaoParaContrato,
  onAbrirAditivo,
  onAbrirDistrato,
}: ContratosTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filtroFornecedor, setFiltroFornecedor] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState<'Todos' | CategoriaContrato>('Todos');
  const [filtroStatus, setFiltroStatus] = useState<string>('');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  // Contagem de medições por contrato
  const medicoesCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const m of medicoes) {
      map[m.contrato_id] = (map[m.contrato_id] || 0) + 1;
    }
    return map;
  }, [medicoes]);

  // Base de contratos filtrada por critérios exceto categoria
  const contratosBase = useMemo(() => {
    const canonFiltro = filtroObra ? getCanonicalObra(filtroObra, obras) : '';
    return contratos.filter((c) => {
      if (canonFiltro && getCanonicalObra(c.obra, obras) !== canonFiltro) return false;
      if (filtroFornecedor && c.empresa !== filtroFornecedor) return false;
      if (filtroStatus && (c.status || 'Ativo') !== filtroStatus) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchEmpresa = c.empresa.toLowerCase().includes(q);
        const matchId = c.id.toLowerCase().includes(q);
        const matchSienge = (c.num_sienge || '').toLowerCase().includes(q);
        const matchSub = (c.subdisciplina || '').toLowerCase().includes(q);
        const matchObra = (c.obra || '').toLowerCase().includes(q);
        if (!matchEmpresa && !matchId && !matchSienge && !matchSub && !matchObra) return false;
      }

      return true;
    });
  }, [contratos, obras, filtroObra, filtroFornecedor, filtroStatus, searchQuery]);

  const countTodos = contratosBase.length;
  const countsCategoria = useMemo(() => {
    const counts: Record<string, number> = {
      Todos: contratosBase.length,
    };
    CATEGORIA_CONTRATO_OPCOES.forEach((cat) => {
      counts[cat] = contratosBase.filter((c) => c.categoria === cat).length;
    });
    return counts;
  }, [contratosBase]);
  const countDistratados = useMemo(() => {
    const canonFiltro = filtroObra ? getCanonicalObra(filtroObra, obras) : '';
    return contratos.filter((c) => {
      if (canonFiltro && getCanonicalObra(c.obra, obras) !== canonFiltro) return false;
      if (filtroFornecedor && c.empresa !== filtroFornecedor) return false;
      return c.status === 'Distratado';
    }).length;
  }, [contratos, obras, filtroObra, filtroFornecedor]);

  // Contratos filtrados (aplicando categoria)
  const contratosFiltrados = useMemo(() => {
    if (filtroCategoria === 'Todos') return contratosBase;
    return contratosBase.filter((c) => c.categoria === filtroCategoria);
  }, [contratosBase, filtroCategoria]);

  // Totais
  const totais = useMemo(() => {
    let valorContrato = 0;
    let valorMedido = 0;
    let saldoAMedir = 0;
    let saldoPausado = 0;
    let saldoADistratar = 0;

    for (const c of contratosFiltrados) {
      valorContrato += c.valor_contrato || 0;
      valorMedido += c.valor_medido || 0;
      const stObra = getObraStatus(c.obra, obras);
      const saldoCt = c.saldo_a_medir || 0;
      if (c.status === 'Distratado') {
        // Distratado não soma em a medir
      } else if (stObra === 'Cancelada') {
        saldoADistratar += saldoCt;
      } else if (stObra === 'Paralisada') {
        saldoPausado += saldoCt;
      } else {
        saldoAMedir += saldoCt;
      }
    }

    const pctGlobal = valorContrato > 0 ? valorMedido / valorContrato : 0;

    return {
      valorContrato,
      valorMedido,
      saldoAMedir,
      saldoPausado,
      saldoADistratar,
      pctGlobal,
    };
  }, [contratosFiltrados, obras]);

  return (
    <div className="space-y-4">
      {/* Barra de Filtros e Ação */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-brand border border-neutral-200 dark:border-brand-surface shadow-sm">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          {/* Busca por texto */}
          <div className="relative w-full sm:w-64 md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar ID, empresa, Sienge..."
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

          {/* Filtro Fornecedor */}
          <select
            value={filtroFornecedor}
            onChange={(e) => setFiltroFornecedor(e.target.value)}
            className="text-xs font-semibold px-3 py-2 rounded-xl bg-neutral-50 dark:bg-brand-surface border border-neutral-200 dark:border-brand-surface text-neutral-800 dark:text-neutral-100 h-9 min-w-[140px] max-w-[200px] focus:outline-none focus:ring-2 focus:ring-brand-accent truncate"
          >
            <option value="">🤝 Fornecedores</option>
            {fornecedores.map((f) => (
              <option key={f.id} value={f.fornecedor}>
                {f.fornecedor}
              </option>
            ))}
          </select>

          {/* Filtro Status (Ativo vs Distratado) */}
          <select
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
            className="text-xs font-semibold px-3 py-2 rounded-xl bg-neutral-50 dark:bg-brand-surface border border-neutral-200 dark:border-brand-surface text-neutral-800 dark:text-neutral-100 h-9 min-w-[120px] max-w-[160px] focus:outline-none focus:ring-2 focus:ring-brand-accent"
          >
              <option value="">📋 Status</option>
              <option value="Ativo">Ativos</option>
              <option value="Distratado">Distratados ({countDistratados})</option>
              <option value="Concluído">Concluídos</option>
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

            {(searchQuery || filtroObra || filtroFornecedor || filtroStatus || filtroCategoria !== 'Todos') && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setFiltroObra('');
                  setFiltroFornecedor('');
                  setFiltroStatus('');
                  setFiltroCategoria('Todos');
                }}
                className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 h-9 px-2.5"
              >
                Limpar
              </Button>
            )}
          </div>

          {/* Toggle de Visualização & Botão Novo Contrato */}
          <div className="flex items-center gap-2 self-end xl:self-center shrink-0">
            <div className="flex items-center rounded-xl bg-neutral-100 dark:bg-brand-surface p-0.5 border border-neutral-200 dark:border-brand-surface h-9">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                title="Visualização em Tabela"
                className={`p-1.5 rounded-lg transition-all ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-brand text-brand-accent shadow-2xs'
                    : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-white'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                title="Visualização em Cards"
                className={`p-1.5 rounded-lg transition-all ${
                  viewMode === 'cards'
                    ? 'bg-white dark:bg-brand text-brand-accent shadow-2xs'
                    : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>

            <Button
              size="sm"
              onClick={onNovoContrato}
              className="bg-brand-accent hover:bg-brand-accent-hover text-white text-xs font-bold gap-1.5 h-9 rounded-xl shadow-xs"
            >
              <Plus className="h-4 w-4" /> Novo Contrato
            </Button>
          </div>
        </div>

      {/* CASO LISTA VAZIA */}
      {contratosFiltrados.length === 0 ? (
        <div className="p-8 sm:p-12 text-center rounded-2xl border border-dashed border-neutral-200 dark:border-brand-surface bg-white dark:bg-brand space-y-3">
          <div className="p-3 rounded-2xl bg-brand-accent/15 text-brand-accent dark:text-brand-accent-light w-fit mx-auto">
            <Briefcase className="h-6 w-6" />
          </div>
          <h4 className="font-extrabold text-neutral-800 dark:text-white text-base">
            Nenhum contrato encontrado
          </h4>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
            {contratos.length === 0
              ? 'A base de contratos está limpa para que você possa cadastrar diretamente seus contratos reais na plataforma.'
              : 'Nenhum contrato coincide com os filtros selecionados.'}
          </p>
          <Button
            size="sm"
            onClick={onNovoContrato}
            className="bg-brand-accent hover:bg-brand-accent-hover text-white text-xs font-bold gap-1.5 h-9 rounded-xl"
          >
            <Plus className="h-4 w-4" /> Cadastrar Primeiro Contrato
          </Button>
        </div>
      ) : viewMode === 'cards' ? (
        /* VISUALIZAÇÃO EM CARDS RESPONSIVOS */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {contratosFiltrados.map((c) => {
            const pct = c.percentual_medido || 0;
            const countMed = medicoesCountMap[c.id] || 0;
            const isDistratado = c.status === 'Distratado';
            const stObra = getObraStatus(c.obra, obras);
            const statusConfig = STATUS_CONTRATO_COLORS[c.status || 'Ativo'] || STATUS_CONTRATO_COLORS['Ativo'];
            const aditivos = c.aditivos || [];

            return (
              <div
                key={c.id}
                className={`p-4 rounded-2xl border bg-white dark:bg-brand shadow-sm flex flex-col justify-between transition-all hover:border-brand-accent/40 ${
                  isDistratado
                    ? 'border-rose-400/40 bg-rose-50/20 dark:bg-rose-950/10'
                    : 'border-neutral-200 dark:border-brand-surface'
                }`}
              >
                <div className="space-y-3">
                  {/* Top badges */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-brand-surface text-brand dark:text-white font-mono text-[11px] font-bold">
                        {c.id}
                      </span>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${statusConfig.bg} ${statusConfig.text}`}>
                        {c.status || 'Ativo'}
                      </span>
                      {!isDistratado && stObra === 'Paralisada' && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                          Paralisada
                        </span>
                      )}
                      {!isDistratado && stObra === 'Cancelada' && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400">
                          A Distratar
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-brand-accent/15 text-brand-accent-hover dark:text-brand-accent-light text-[10px] font-black">
                        {c.obra}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold ${getCategoriaBadgeClass(c.categoria)}`}>
                        {c.categoria || 'Projeto'}
                      </span>
                    </div>
                  </div>

                  {/* Nome da Empresa e Disciplina */}
                  <div>
                    <h4 className="font-extrabold text-neutral-900 dark:text-white text-sm sm:text-base leading-snug break-words">
                      {c.empresa}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 break-words">
                      {c.disciplina} • <span className="font-medium text-slate-700 dark:text-slate-300">{c.subdisciplina}</span>
                      <RateioBadge contrato={c} />
                    </p>
                    {c.num_sienge && (
                      <p className="text-[11px] font-mono text-brand-accent mt-0.5">
                        Sienge: {c.num_sienge}
                      </p>
                    )}
                  </div>

                  {/* Valores Financeiros */}
                  <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-neutral-50 dark:bg-brand-surface/50 text-center">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-neutral-400 block">Vigente</span>
                      <span className="text-xs font-bold text-neutral-900 dark:text-white font-mono block mt-0.5">
                        {formatCurrency(c.valor_contrato)}
                      </span>
                      {isDistratado && c.valor_original && c.valor_original !== c.valor_contrato && (
                        <span className="block text-[9px] text-rose-500 font-bold mt-0.5 line-through">
                          Orig: {formatCurrency(c.valor_original)}
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-neutral-400 block">Medido</span>
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono block mt-0.5">
                        {formatCurrency(c.valor_medido)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-neutral-400 block">
                        {!isDistratado && stObra === 'Cancelada'
                          ? 'A Distratar'
                          : !isDistratado && stObra === 'Paralisada'
                          ? 'Saldo Pausado'
                          : 'Saldo'}
                      </span>
                      <span
                        className={`text-xs font-bold font-mono block mt-0.5 ${
                          !isDistratado && stObra === 'Cancelada'
                            ? 'text-rose-600 dark:text-rose-400'
                            : !isDistratado && stObra === 'Paralisada'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {formatCurrency(c.saldo_a_medir)}
                      </span>
                    </div>
                  </div>

                  {/* Barra de Progresso */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className={pct >= 1 ? 'text-emerald-600 dark:text-emerald-400' : 'text-neutral-600 dark:text-neutral-300'}>
                        {formatPercent(pct)} medido
                      </span>
                      <span className="text-neutral-400 text-[10px]">
                        {countMed} mediç{countMed === 1 ? 'ão' : 'ões'}
                      </span>
                    </div>
                    <div className="w-full bg-neutral-200 dark:bg-brand-surface h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          pct >= 1
                            ? 'bg-emerald-500'
                            : pct > 0.5
                            ? 'bg-brand-accent'
                            : 'bg-amber-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.round(pct * 100))}%` }}
                      />
                    </div>
                  </div>

                  {/* Tags extras: Aditivos */}
                  {aditivos.length > 0 && (
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md">
                      <FilePlus2 className="h-3 w-3" />
                      <span>{aditivos.length} Aditivo(s) ({formatCurrency(c.valor_aditivos)})</span>
                    </div>
                  )}
                </div>

                {/* Ações do Card */}
                <div className="pt-3 mt-3 border-t border-neutral-100 dark:border-brand-surface flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onVerMedicoesContrato(c)}
                      className="h-7 text-xs font-bold text-brand-accent px-2 rounded-lg gap-1"
                    >
                      <Eye className="h-3.5 w-3.5" /> Detalhes
                    </Button>
                    {!isDistratado && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onNovaMedicaoParaContrato(c)}
                        className="h-7 text-xs font-bold text-emerald-600 px-2 rounded-lg gap-1"
                      >
                        <PlusCircle className="h-3.5 w-3.5" /> Medir
                      </Button>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5">
                    {onAbrirAditivo && !isDistratado && (
                      <button
                        onClick={() => onAbrirAditivo(c)}
                        title="Adicionar Termo Aditivo"
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-brand-accent hover:bg-neutral-100 dark:hover:bg-brand-surface transition-colors"
                      >
                        <FilePlus2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {onAbrirDistrato && (
                      <button
                        onClick={() => onAbrirDistrato(c)}
                        title={isDistratado ? 'Ver Distrato' : 'Registrar Distrato'}
                        className={`p-1.5 rounded-lg transition-colors ${
                          isDistratado
                            ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/40'
                            : 'text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                        }`}
                      >
                        <FileX2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => onEditarContrato(c)}
                      title="Editar Contrato"
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-brand-accent hover:bg-neutral-100 dark:hover:bg-brand-surface transition-colors"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => onExcluirContrato(c.id)}
                      title="Excluir Contrato"
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* VISUALIZAÇÃO EM TABELA RESPONSIVA */
        <div className="rounded-2xl border border-neutral-200 dark:border-brand-surface bg-white dark:bg-brand overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-neutral-50 dark:bg-brand-surface text-neutral-600 dark:text-neutral-300 font-bold uppercase tracking-wider text-[11px] border-b border-neutral-200 dark:border-brand-surface">
                <tr>
                  <th className="py-3 px-3">Contrato</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3">Tipo</th>
                  <th className="py-3 px-3">Nº Sienge</th>
                  <th className="py-3 px-3">Empresa / Fornecedor</th>
                  <th className="py-3 px-3">Obra</th>
                  <th className="py-3 px-3">Disciplina / Subdisciplina</th>
                  <th className="py-3 px-3 text-right">Valor Vigente</th>
                  <th className="py-3 px-3 text-right">Valor Medido</th>
                  <th className="py-3 px-3 text-right">Saldo Contrato</th>
                  <th className="py-3 px-3 text-center min-w-[120px]">% Medido</th>
                  <th className="py-3 px-3 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-brand-surface/60 text-neutral-700 dark:text-neutral-200">
                {contratosFiltrados.map((c) => {
                  const pct = c.percentual_medido || 0;
                  const countMed = medicoesCountMap[c.id] || 0;
                  const isDistratado = c.status === 'Distratado';
                  const stObra = getObraStatus(c.obra, obras);
                  const statusConfig = STATUS_CONTRATO_COLORS[c.status || 'Ativo'] || STATUS_CONTRATO_COLORS['Ativo'];
                  const aditivos = c.aditivos || [];

                  return (
                    <tr
                      key={c.id}
                      className={`hover:bg-neutral-50 dark:hover:bg-brand-surface/30 transition-colors ${
                        isDistratado ? 'bg-rose-500/5' : ''
                      }`}
                    >
                      <td className="py-2.5 px-3 font-bold whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-brand-surface text-brand dark:text-white font-mono text-[11px] border border-neutral-200 dark:border-brand-accent/30">
                          {c.id}
                        </span>
                      </td>

                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${statusConfig.bg} ${statusConfig.text}`}>
                          {c.status || 'Ativo'}
                        </span>
                      </td>

                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold ${getCategoriaBadgeClass(c.categoria)}`}
                        >
                          {c.categoria || 'Projeto'}
                        </span>
                      </td>

                      <td className="py-2.5 px-3 font-mono text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                        {c.num_sienge || '-'}
                      </td>

                      <td className="py-2.5 px-3 font-bold text-neutral-900 dark:text-white max-w-[200px] break-words">
                        <div>
                          <span>{c.empresa}</span>
                          {aditivos.length > 0 && (
                            <span className="block text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                              +{aditivos.length} aditivo(s) ({formatCurrency(c.valor_aditivos)})
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-3 font-bold whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span className="px-2 py-0.5 rounded-md bg-brand-accent/15 text-brand-accent-hover dark:text-brand-accent-light text-[10px] font-extrabold">
                            {c.obra}
                          </span>
                          {stObra === 'Paralisada' && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                              Pausada
                            </span>
                          )}
                          {stObra === 'Cancelada' && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400">
                              Cancelada
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-[180px] break-words">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{c.disciplina}</span>
                        <span className="block text-[11px] text-slate-500">
                          {c.subdisciplina}
                          <RateioBadge contrato={c} />
                        </span>
                      </td>

                      <td className="py-2.5 px-3 text-right font-bold text-neutral-900 dark:text-white font-mono whitespace-nowrap">
                        {formatCurrency(c.valor_contrato)}
                        {isDistratado && c.valor_original && c.valor_original !== c.valor_contrato && (
                          <span className="block text-[10px] text-neutral-400 font-normal line-through">
                            Orig: {formatCurrency(c.valor_original)}
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 text-right font-semibold text-emerald-600 dark:text-emerald-400 font-mono whitespace-nowrap">
                        {formatCurrency(c.valor_medido)}
                      </td>

                      <td className="py-2.5 px-3 text-right font-semibold font-mono whitespace-nowrap">
                        {isDistratado ? (
                          <span className="text-rose-500 line-through">{formatCurrency(c.saldo_a_medir)}</span>
                        ) : stObra === 'Cancelada' && (c.saldo_a_medir || 0) > 0 ? (
                          <div className="flex flex-col items-end">
                            <span className="text-rose-600 dark:text-rose-400">{formatCurrency(c.saldo_a_medir)}</span>
                            <span className="text-[9px] font-sans font-bold uppercase text-rose-500">A Distratar</span>
                          </div>
                        ) : stObra === 'Paralisada' && (c.saldo_a_medir || 0) > 0 ? (
                          <div className="flex flex-col items-end">
                            <span className="text-amber-600 dark:text-amber-400">{formatCurrency(c.saldo_a_medir)}</span>
                            <span className="text-[9px] font-sans font-bold uppercase text-amber-500">Saldo Pausado</span>
                          </div>
                        ) : (
                          <span className="text-neutral-600 dark:text-neutral-400">{formatCurrency(c.saldo_a_medir)}</span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 text-center">
                        <div className="flex flex-col items-center gap-1 min-w-[100px]">
                          <div className="flex items-center justify-between w-full text-[10px] font-bold">
                            <span className={pct >= 1 ? 'text-emerald-600 dark:text-emerald-400' : 'text-neutral-600 dark:text-neutral-300'}>
                              {formatPercent(pct)}
                            </span>
                            <span className="text-[9px] text-neutral-400">
                              {countMed} m.
                            </span>
                          </div>
                          <div className="w-full bg-neutral-200 dark:bg-brand-surface h-2 rounded-full overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                pct >= 1
                                  ? 'bg-emerald-500'
                                  : pct > 0.5
                                  ? 'bg-brand-accent'
                                  : 'bg-amber-500'
                              }`}
                              style={{ width: `${Math.min(100, Math.round(pct * 100))}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-0.5">
                          <button
                            onClick={() => onVerMedicoesContrato(c)}
                            title="Ver Medições do Contrato"
                            className="p-1 rounded-md text-neutral-400 hover:text-brand-accent hover:bg-neutral-100 dark:hover:bg-brand-surface transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>

                          {!isDistratado && (
                            <button
                              onClick={() => onNovaMedicaoParaContrato(c)}
                              title="Lançar Nova Medição"
                              className="p-1 rounded-md text-neutral-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors"
                            >
                              <PlusCircle className="h-3.5 w-3.5" />
                            </button>
                          )}

                          {onAbrirAditivo && !isDistratado && (
                            <button
                              onClick={() => onAbrirAditivo(c)}
                              title="Termo Aditivo (+/- Valor, Prazo)"
                              className="p-1 rounded-md text-neutral-400 hover:text-brand-accent hover:bg-neutral-100 dark:hover:bg-brand-surface transition-colors"
                            >
                              <FilePlus2 className="h-3.5 w-3.5" />
                            </button>
                          )}

                          {onAbrirDistrato && (
                            <button
                              onClick={() => onAbrirDistrato(c)}
                              title={isDistratado ? 'Ver Distrato' : 'Registrar Distrato'}
                              className={`p-1 rounded-md transition-colors ${
                                isDistratado
                                  ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/40'
                                  : 'text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                              }`}
                            >
                              <FileX2 className="h-3.5 w-3.5" />
                            </button>
                          )}

                          <button
                            onClick={() => onEditarContrato(c)}
                            title="Editar Contrato"
                            className="p-1 rounded-md text-neutral-400 hover:text-brand-accent hover:bg-neutral-100 dark:hover:bg-brand-surface transition-colors"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>

                          <button
                            onClick={() => onExcluirContrato(c.id)}
                            title="Excluir Contrato"
                            className="p-1 rounded-md text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              {/* Linha de Totais */}
              <tfoot className="bg-neutral-100/90 dark:bg-brand-deep text-neutral-900 dark:text-white font-extrabold border-t-2 border-neutral-300 dark:border-brand-accent/40">
                <tr>
                  <td colSpan={7} className="py-3 px-3 text-left uppercase tracking-wider text-xs">
                    Totais ({contratosFiltrados.length} contratos)
                  </td>
                  <td className="py-3 px-3 text-right text-xs font-mono whitespace-nowrap">
                    {formatCurrency(totais.valorContrato)}
                  </td>
                  <td className="py-3 px-3 text-right text-xs text-emerald-600 dark:text-emerald-400 font-mono whitespace-nowrap">
                    {formatCurrency(totais.valorMedido)}
                  </td>
                  <td className="py-3 px-3 text-right text-xs font-mono whitespace-nowrap">
                    <div className="flex flex-col items-end gap-0.5">
                      <span className="text-neutral-600 dark:text-neutral-400">
                        A Medir: {formatCurrency(totais.saldoAMedir)}
                      </span>
                      {totais.saldoPausado > 0 && (
                        <span className="text-[10px] text-amber-600 dark:text-amber-400">
                          Pausado: {formatCurrency(totais.saldoPausado)}
                        </span>
                      )}
                      {totais.saldoADistratar > 0 && (
                        <span className="text-[10px] text-rose-600 dark:text-rose-400">
                          A Distratar: {formatCurrency(totais.saldoADistratar)}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-center text-xs font-bold text-brand-accent">
                    {formatPercent(totais.pctGlobal)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
