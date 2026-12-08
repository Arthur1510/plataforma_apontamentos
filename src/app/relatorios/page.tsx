"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import {
  FileText,
  Printer,
  Loader2,
  Filter,
  RefreshCw,
  Sparkles,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  Lightbulb,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronsUp,
  ChevronsDown,
  ListOrdered,
  Images,
  ChevronLeft,
  ChevronRight,
  Grid2X2,
  Columns,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { Apontamento, Projeto, DISCIPLINAS_OPCOES, TIPOS_CONFLITO_OPCOES, getDisciplinasDestino } from '@/types/apontamento';
import { unwrap } from '@/lib/backend/action-result';
import { loadApontamentosAction } from '@/lib/actions/apontamentos';
import { BackendStatusBanner } from '@/components/apontamentos/BackendStatusBanner';
import { Button } from '@/components/ui/button';
import { MultiSelectFilter } from '@/components/ui/multi-select-filter';
import { DateRangeFilter } from '@/components/ui/date-range-filter';
import { SelectNative } from '@/components/ui/select-native';
import { ReorderApontamentosModal } from '@/components/apontamentos/ReorderApontamentosModal';
import { SortCriteria, SORT_OPTIONS, sortApontamentos } from '@/lib/sorting';
import { formatDate, matchesDateRange, formatDateDisplay } from '@/lib/utils';
import { brand } from '@/config/brand';

export type ImageSizePreset = 'P' | 'M' | 'G' | 'XG';

export const IMAGE_SIZE_OPTIONS: { value: ImageSizePreset; label: string; desc: string }[] = [
  { value: 'P', label: 'Compacto (P)', desc: 'Menor altura (~50mm), ideal para textos longos' },
  { value: 'M', label: 'Médio / Padrão (M)', desc: 'Tamanho equilibrado (~68mm)' },
  { value: 'G', label: 'Grande (G)', desc: 'Maior destaque (~85mm)' },
  { value: 'XG', label: 'Máximo (XG)', desc: 'Altura máxima (~100mm)' },
];

export type SolucaoImageSizePreset = 'P' | 'M' | 'G' | 'XG';

export const SOLUCAO_IMAGE_SIZE_OPTIONS: { value: SolucaoImageSizePreset; label: string; desc: string }[] = [
  { value: 'P', label: 'Compacto (P)', desc: 'Altura reduzida (~20mm), ideal para textos extensos' },
  { value: 'M', label: 'Médio / Padrão (M)', desc: 'Tamanho equilibrado (~28mm)' },
  { value: 'G', label: 'Grande (G)', desc: 'Maior destaque (~36mm)' },
  { value: 'XG', label: 'Máximo (XG)', desc: 'Altura máxima (~48mm)' },
];

function getSolucaoContainerHeight(size: SolucaoImageSizePreset): string {
  switch (size) {
    case 'P':
      return 'h-20';
    case 'M':
      return 'h-28';
    case 'G':
      return 'h-36';
    case 'XG':
      return 'h-48';
  }
}

/**
 * Calcula a classe de altura da galeria de fotos dinamicamente com base no tamanho escolhido,
 * quantidade de imagens, modo de layout e se o apontamento possui textos longos.
 */
function getImageContainerHeight(
  size: ImageSizePreset,
  count: number,
  layout: 'cols' | 'grid2x2',
  isLongText: boolean,
  solucaoSize?: SolucaoImageSizePreset
): string {
  if (count === 0) return 'h-0 hidden';

  // Se a foto da solução estiver em modo Grande (G) ou Máximo (XG), ajustamos levemente a galeria do conflito
  const isLargeSolucao = solucaoSize === 'G' || solucaoSize === 'XG';

  if (count === 1 || count === 2) {
    switch (size) {
      case 'P':
        return isLongText ? (isLargeSolucao ? 'h-[38mm]' : 'h-[44mm]') : 'h-[54mm]';
      case 'M':
        return isLongText ? (isLargeSolucao ? 'h-[46mm]' : 'h-[52mm]') : 'h-[68mm]';
      case 'G':
        return isLongText ? (isLargeSolucao ? 'h-[56mm]' : 'h-[64mm]') : 'h-[85mm]';
      case 'XG':
        return isLongText ? (isLargeSolucao ? 'h-[68mm]' : 'h-[76mm]') : 'h-[100mm]';
    }
  }

  if (count === 3) {
    switch (size) {
      case 'P':
        return isLongText ? (isLargeSolucao ? 'h-[34mm]' : 'h-[40mm]') : 'h-[50mm]';
      case 'M':
        return isLongText ? (isLargeSolucao ? 'h-[42mm]' : 'h-[48mm]') : 'h-[62mm]';
      case 'G':
        return isLongText ? (isLargeSolucao ? 'h-[50mm]' : 'h-[58mm]') : 'h-[75mm]';
      case 'XG':
        return isLongText ? (isLargeSolucao ? 'h-[60mm]' : 'h-[68mm]') : 'h-[88mm]';
    }
  }

  if (count === 4 && layout === 'grid2x2') {
    switch (size) {
      case 'P':
        return isLongText ? (isLargeSolucao ? 'h-[50mm]' : 'h-[58mm]') : 'h-[72mm]';
      case 'M':
        return isLongText ? (isLargeSolucao ? 'h-[60mm]' : 'h-[68mm]') : 'h-[84mm]';
      case 'G':
        return isLongText ? (isLargeSolucao ? 'h-[70mm]' : 'h-[80mm]') : 'h-[98mm]';
      case 'XG':
        return isLongText ? (isLargeSolucao ? 'h-[82mm]' : 'h-[92mm]') : 'h-[110mm]';
    }
  }

  if (count === 4 && layout === 'cols') {
    switch (size) {
      case 'P':
        return isLongText ? (isLargeSolucao ? 'h-[32mm]' : 'h-[36mm]') : 'h-[45mm]';
      case 'M':
        return isLongText ? (isLargeSolucao ? 'h-[38mm]' : 'h-[44mm]') : 'h-[55mm]';
      case 'G':
        return isLongText ? (isLargeSolucao ? 'h-[48mm]' : 'h-[54mm]') : 'h-[66mm]';
      case 'XG':
        return isLongText ? (isLargeSolucao ? 'h-[56mm]' : 'h-[64mm]') : 'h-[78mm]';
    }
  }

  // 5 ou mais imagens
  switch (size) {
    case 'P':
      return isLongText ? (isLargeSolucao ? 'h-[48mm]' : 'h-[56mm]') : 'h-[70mm]';
    case 'M':
      return isLongText ? (isLargeSolucao ? 'h-[58mm]' : 'h-[66mm]') : 'h-[82mm]';
    case 'G':
      return isLongText ? (isLargeSolucao ? 'h-[70mm]' : 'h-[78mm]') : 'h-[96mm]';
    case 'XG':
      return isLongText ? (isLargeSolucao ? 'h-[80mm]' : 'h-[90mm]') : 'h-[108mm]';
  }
}

export default function RelatoriosPage() {
  const [apontamentos, setApontamentos] = useState<Apontamento[]>([]);
  const [projetosList, setProjetosList] = useState<Projeto[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filtros de Relatório com multi-seleção e data
  const [selectedProjetos, setSelectedProjetos] = useState<string[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string[]>([]);
  const [selectedDisciplinasOrigem, setSelectedDisciplinasOrigem] = useState<string[]>([]);
  const [selectedDisciplinasDestino, setSelectedDisciplinasDestino] = useState<string[]>([]);
  const [selectedTiposConflito, setSelectedTiposConflito] = useState<string[]>([]);
  const [dataInicio, setDataInicio] = useState<string>('');
  const [dataFim, setDataFim] = useState<string>('');

  // Organização & Sequência dos Apontamentos
  const [sortCriteria, setSortCriteria] = useState<SortCriteria>('data_desc');
  const [manualOrderedIds, setManualOrderedIds] = useState<string[]>([]);
  const [isReorderModalOpen, setIsReorderModalOpen] = useState(false);

  // Configurações Globais e Dinâmicas do Quadro de Fotos e Solução
  const [globalDefaultImageCount, setGlobalDefaultImageCount] = useState<string>('2'); // '1', '2', '3', '4', 'all', '0'
  const [globalImageSize, setGlobalImageSize] = useState<ImageSizePreset>('M'); // 'P', 'M', 'G', 'XG'
  const [globalSolucaoImageSize, setGlobalSolucaoImageSize] = useState<SolucaoImageSizePreset>('M'); // 'P', 'M', 'G', 'XG'

  // Overrides individuais por Apontamento
  const [imageCountByApontamento, setImageCountByApontamento] = useState<Record<string, number>>({});
  const [imageSizeByApontamento, setImageSizeByApontamento] = useState<Record<string, ImageSizePreset>>({});
  const [solucaoImageSizeByApontamento, setSolucaoImageSizeByApontamento] = useState<Record<string, SolucaoImageSizePreset>>({});
  const [imageOrderByApontamento, setImageOrderByApontamento] = useState<Record<string, string[]>>({});
  const [imageLayoutByApontamento, setImageLayoutByApontamento] = useState<Record<string, 'cols' | 'grid2x2'>>({});

  // Referência para impressão react-to-print
  const contentRef = useRef<HTMLDivElement>(null);

  const handlePrint = useReactToPrint({
    contentRef,
    documentTitle: `Relatorio_Apontamentos_BIM_${new Date().toISOString().slice(0, 10)}`,
  });

  // Carregar Apontamentos e Projetos
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const { projetos, apontamentos: lista } = unwrap(await loadApontamentosAction());
      setProjetosList(projetos);
      setApontamentos(lista);
    } catch (err) {
      console.error('Erro ao carregar apontamentos:', err);
      setApontamentos([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      await fetchData();
    };
    init();
  }, [fetchData]);

  // Lista Ordenada e Filtrada com suporte a critérios automáticos e ajustes manuais
  const orderedApontamentos = useMemo(() => {
    const filtered = apontamentos.filter((item) => {
      const matchesProjeto =
        selectedProjetos.length === 0 ||
        (Boolean(item.projeto_id) && selectedProjetos.includes(item.projeto_id!));

      const matchesStatus =
        selectedStatus.length === 0 || selectedStatus.includes(item.status);

      const matchesOrigem =
        selectedDisciplinasOrigem.length === 0 ||
        selectedDisciplinasOrigem.includes(item.disciplina_origem);

      const destinos = getDisciplinasDestino(item);
      const matchesDestino =
        selectedDisciplinasDestino.length === 0 ||
        destinos.some((d) => selectedDisciplinasDestino.includes(d));

      const itemTipo = item.tipo_conflito || 'Conflito Físico';
      const matchesTipoConflito =
        selectedTiposConflito.length === 0 || selectedTiposConflito.includes(itemTipo);

      const matchesData = matchesDateRange(item.created_at, dataInicio, dataFim);

      return matchesProjeto && matchesStatus && matchesOrigem && matchesDestino && matchesTipoConflito && matchesData;
    });

    if (sortCriteria === 'manual' && manualOrderedIds.length > 0) {
      const map = new Map(filtered.map((item) => [item.id, item]));
      const result: Apontamento[] = [];
      for (const id of manualOrderedIds) {
        const item = map.get(id);
        if (item) {
          result.push(item);
          map.delete(id);
        }
      }
      for (const item of map.values()) {
        result.push(item);
      }
      return result;
    }

    return sortApontamentos(filtered, sortCriteria);
  }, [apontamentos, selectedProjetos, selectedStatus, selectedDisciplinasOrigem, selectedDisciplinasDestino, selectedTiposConflito, dataInicio, dataFim, sortCriteria, manualOrderedIds]);

  const resetFilters = () => {
    setSelectedProjetos([]);
    setSelectedStatus([]);
    setSelectedDisciplinasOrigem([]);
    setSelectedDisciplinasDestino([]);
    setSelectedTiposConflito([]);
    setDataInicio('');
    setDataFim('');
  };

  // Reordenação manual direta na folha do relatório
  const handleMoveItem = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= orderedApontamentos.length) return;

    const list = [...orderedApontamentos];
    const [moved] = list.splice(index, 1);
    list.splice(targetIndex, 0, moved);

    setManualOrderedIds(list.map((item) => item.id));
    setSortCriteria('manual');
  };

  const handleMoveItemToExtreme = (index: number, position: 'top' | 'bottom') => {
    if (position === 'top' && index === 0) return;
    if (position === 'bottom' && index === orderedApontamentos.length - 1) return;

    const list = [...orderedApontamentos];
    const [moved] = list.splice(index, 1);
    if (position === 'top') {
      list.unshift(moved);
    } else {
      list.push(moved);
    }

    setManualOrderedIds(list.map((item) => item.id));
    setSortCriteria('manual');
  };

  const handleApplyOrderFromModal = (newOrderedList: Apontamento[], criteria: SortCriteria) => {
    setManualOrderedIds(newOrderedList.map((item) => item.id));
    setSortCriteria(criteria);
  };

  // Obter lista de imagens (respeitando ordem customizada se houver)
  const getApontamentoImages = useCallback((apontamento: Apontamento): string[] => {
    const defaultList = apontamento.imagens_apontamento && apontamento.imagens_apontamento.length > 0
      ? apontamento.imagens_apontamento
      : apontamento.url_imagem
      ? [apontamento.url_imagem]
      : [];

    const customOrder = imageOrderByApontamento[apontamento.id];
    if (customOrder && customOrder.length > 0) {
      const validCustom = customOrder.filter((url) => defaultList.includes(url));
      const missing = defaultList.filter((url) => !validCustom.includes(url));
      return [...validCustom, ...missing];
    }
    return defaultList;
  }, [imageOrderByApontamento]);

  // Alterar a quantidade de imagens visíveis para um apontamento específico
  const handleSetImageCount = (apontamentoId: string, count: number) => {
    setImageCountByApontamento((prev) => ({
      ...prev,
      [apontamentoId]: count,
    }));
  };

  // Alterar o tamanho da imagem para um apontamento específico
  const handleSetImageSize = (apontamentoId: string, size: ImageSizePreset) => {
    setImageSizeByApontamento((prev) => ({
      ...prev,
      [apontamentoId]: size,
    }));
  };

  // Alterar o tamanho da foto de solução para um apontamento específico
  const handleSetSolucaoImageSize = (apontamentoId: string, size: SolucaoImageSizePreset) => {
    setSolucaoImageSizeByApontamento((prev) => ({
      ...prev,
      [apontamentoId]: size,
    }));
  };

  // Reordenar posição de uma imagem (mover para esquerda / direita)
  const handleMoveImage = (apontamentoId: string, fromIndex: number, direction: 'left' | 'right') => {
    const currentItem = apontamentos.find((a) => a.id === apontamentoId);
    if (!currentItem) return;

    const currentList = [...getApontamentoImages(currentItem)];
    const toIndex = direction === 'left' ? fromIndex - 1 : fromIndex + 1;

    if (toIndex < 0 || toIndex >= currentList.length) return;

    const [moved] = currentList.splice(fromIndex, 1);
    currentList.splice(toIndex, 0, moved);

    setImageOrderByApontamento((prev) => ({
      ...prev,
      [apontamentoId]: currentList,
    }));
  };

  // Restaurar ordem padrão de fotos de um apontamento
  const handleResetImageOrder = (apontamentoId: string) => {
    setImageOrderByApontamento((prev) => {
      const copy = { ...prev };
      delete copy[apontamentoId];
      return copy;
    });
  };

  // Alternar layout entre grade 2x2 e colunas
  const handleToggleImageLayout = (apontamentoId: string) => {
    setImageLayoutByApontamento((prev) => {
      const current = prev[apontamentoId] || 'grid2x2';
      return {
        ...prev,
        [apontamentoId]: current === 'grid2x2' ? 'cols' : 'grid2x2',
      };
    });
  };

  // Nome do projeto selecionado para a Capa
  const projetoSelecionadoNome =
    selectedProjetos.length === 0
      ? 'TODOS OS PROJETOS'
      : selectedProjetos.length === 1
      ? projetosList.find((p) => p.id === selectedProjetos[0])?.nome || 'PROJETO SELECIONADO'
      : `${selectedProjetos.length} PROJETOS SELECIONADOS`;

  const dataAtualFormatada = new Date().toLocaleDateString('pt-BR');
  const totalPaginasPDF = orderedApontamentos.length + 1; // 1 Capa + N Páginas

  return (
    <main className="min-h-screen bg-neutral-100 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 py-8 px-3 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Banner de status do banco de dados (no-print) */}
        <div className="no-print">
          <BackendStatusBanner />
        </div>

        {/* Cabeçalho do Relatório */}
        <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-200/80 dark:border-brand-surface">
          <div>
            <div className="flex items-center gap-2 text-brand-accent dark:text-brand-accent-light font-bold text-xs uppercase tracking-wider">
              <FileText className="h-4 w-4" /> Gestão BIM • Relatórios & Exportação PDF
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-brand dark:text-white mt-1">
              Relatórios de Compatibilização Técnica
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              Geração de relatórios executivos no padrão A4 oficial para reuniões de projeto e diretoria.
            </p>
          </div>

          <Button
            onClick={() => handlePrint()}
            disabled={orderedApontamentos.length === 0 || isLoading}
            variant="brand-gradient"
            size="lg"
            className="shadow-lg shadow-brand-accent/25 hover:scale-[1.02] active:scale-[0.98] transition-all gap-2 self-start sm:self-auto shrink-0 font-bold cursor-pointer"
          >
            <Printer className="h-4 w-4" /> Imprimir / Salvar PDF
          </Button>
        </div>

        {/* 1. Painel de Filtros (no-print) */}
        <div className="no-print bg-white dark:bg-brand/90 border border-neutral-200/80 dark:border-brand-surface rounded-2xl p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-extrabold text-brand dark:text-neutral-100 uppercase tracking-wider">
              <Filter className="h-3.5 w-3.5 text-brand-accent dark:text-brand-accent-light" /> 1. Filtrar Conteúdo do Relatório (Multi-Seleção & Data)
            </div>
            {(selectedProjetos.length > 0 || selectedStatus.length > 0 || selectedDisciplinasOrigem.length > 0 || selectedDisciplinasDestino.length > 0 || selectedTiposConflito.length > 0 || Boolean(dataInicio || dataFim)) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="text-xs font-semibold text-neutral-500 hover:text-rose-500 dark:text-neutral-400 dark:hover:text-rose-400 h-7 gap-1"
              >
                <RefreshCw className="h-3 w-3" /> Limpar Filtros
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {/* Multi-Select de Projeto */}
            <div>
              <label className="block text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1 uppercase tracking-wider">Projetos:</label>
              <MultiSelectFilter
                label="Projeto"
                placeholder="Todos"
                options={projetosList.map((p) => ({ value: p.id, label: p.nome }))}
                selectedValues={selectedProjetos}
                onChange={setSelectedProjetos}
                variant="brand"
                searchable
              />
            </div>

            {/* Multi-Select de Tipo de Apontamento */}
            <div>
              <label className="block text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1 uppercase tracking-wider">Tipo:</label>
              <MultiSelectFilter
                label="Tipo"
                placeholder="Todos"
                options={TIPOS_CONFLITO_OPCOES.map((tc) => ({ value: tc, label: tc }))}
                selectedValues={selectedTiposConflito}
                onChange={setSelectedTiposConflito}
                variant="amber"
                searchable
              />
            </div>

            {/* Multi-Select de Status */}
            <div>
              <label className="block text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1 uppercase tracking-wider">Status:</label>
              <MultiSelectFilter
                label="Status"
                placeholder="Todos"
                options={[
                  { value: 'Aberto', label: 'Aberto' },
                  { value: 'Resolvido', label: 'Resolvido' },
                ]}
                selectedValues={selectedStatus}
                onChange={setSelectedStatus}
                variant="emerald"
              />
            </div>

            {/* Multi-Select de Disciplina de Origem */}
            <div>
              <label className="block text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1 uppercase tracking-wider">Disc. Origem:</label>
              <MultiSelectFilter
                label="Disc. Origem"
                placeholder="Todas"
                options={DISCIPLINAS_OPCOES.map((d) => ({ value: d, label: d }))}
                selectedValues={selectedDisciplinasOrigem}
                onChange={setSelectedDisciplinasOrigem}
                variant="brand"
                searchable
              />
            </div>

            {/* Multi-Select de Disciplina de Destino */}
            <div>
              <label className="block text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1 uppercase tracking-wider">Disc. Destino:</label>
              <MultiSelectFilter
                label="Disc. Destino"
                placeholder="Todas"
                options={DISCIPLINAS_OPCOES.map((d) => ({ value: d, label: d }))}
                selectedValues={selectedDisciplinasDestino}
                onChange={setSelectedDisciplinasDestino}
                variant="default"
                searchable
              />
            </div>

            {/* Filtro de Intervalo de Datas */}
            <div>
              <label className="block text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1 uppercase tracking-wider">Período / Data:</label>
              <DateRangeFilter
                label="Data"
                placeholder="Todas"
                dataInicio={dataInicio}
                dataFim={dataFim}
                onChange={(inicio, fim) => {
                  setDataInicio(inicio);
                  setDataFim(fim);
                }}
                variant="brand"
              />
            </div>
          </div>
        </div>

        {/* 2. Painel de Organização, Sequência, Tamanho e Quantidade de Fotos (no-print) */}
        <div className="no-print bg-white dark:bg-brand/90 border border-neutral-200/80 dark:border-brand-surface rounded-2xl p-4 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-brand-accent/15 text-brand-accent-hover dark:text-brand-accent-light shrink-0 border border-brand-accent/20 shadow-2xs">
              <ListOrdered className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-black text-brand dark:text-neutral-100 uppercase tracking-wider flex items-center gap-2">
                2. Configurações de Imagens & Sequência ({orderedApontamentos.length} Pranchas)
                {sortCriteria === 'manual' && (
                  <span className="text-[10px] bg-neutral-100 dark:bg-brand-accent/30 text-brand-accent-hover dark:text-brand-accent-light px-2 py-0.2 rounded-full font-bold">
                    Ordem Manual
                  </span>
                )}
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                Defina o padrão global de quantidade e tamanho das imagens no A4 ou personalize prancha por prancha.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full xl:w-auto">
            {/* Seletor Global de Fotos Padrão no Quadro */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="global-photo-count" className="font-bold text-neutral-600 dark:text-neutral-300 text-[11px] uppercase tracking-wider shrink-0 flex items-center gap-1">
                <Images className="h-3.5 w-3.5 text-brand-accent" /> Fotos:
              </label>
              <div className="w-36 sm:w-40">
                <SelectNative
                  id="global-photo-count"
                  value={globalDefaultImageCount}
                  onChange={(e) => {
                    setGlobalDefaultImageCount(e.target.value);
                  }}
                  className="h-8 text-xs font-semibold rounded-xl bg-neutral-50 dark:bg-brand-bg border-neutral-200 dark:border-brand-surface"
                >
                  <option value="2">2 Fotos (Padrão)</option>
                  <option value="1">1 Foto (Foco Único)</option>
                  <option value="3">3 Fotos (3 Colunas)</option>
                  <option value="4">4 Fotos (Grade 2x2)</option>
                  <option value="all">Todas as Fotos</option>
                  <option value="0">Ocultar Fotos</option>
                </SelectNative>
              </div>
            </div>

            {/* Seletor Global de Tamanho das Imagens de Conflito em Botões Pílula Compactos */}
            <div className="flex items-center gap-1.5 bg-neutral-50 dark:bg-brand-bg px-2 py-1 rounded-xl border border-neutral-200 dark:border-brand-surface">
              <span className="font-bold text-neutral-600 dark:text-neutral-300 text-[11px] uppercase tracking-wider shrink-0 flex items-center gap-1">
                <SlidersHorizontal className="h-3.5 w-3.5 text-brand-accent" /> Conflito:
              </span>
              <div className="flex items-center gap-0.5">
                {(['P', 'M', 'G', 'XG'] as ImageSizePreset[]).map((sizeKey) => {
                  const isSelected = globalImageSize === sizeKey;
                  return (
                    <Button
                      key={`global-size-btn-${sizeKey}`}
                      type="button"
                      variant={isSelected ? 'brand' : 'ghost'}
                      size="sm"
                      onClick={() => setGlobalImageSize(sizeKey)}
                      title={`Tamanho Conflito: ${IMAGE_SIZE_OPTIONS.find((o) => o.value === sizeKey)?.label} (${IMAGE_SIZE_OPTIONS.find((o) => o.value === sizeKey)?.desc})`}
                      className="h-6 text-[10.5px] px-2 py-0 font-extrabold min-w-[22px]"
                    >
                      {sizeKey}
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* Seletor Global de Tamanho das Imagens da Solução em Botões Pílula Compactos */}
            <div className="flex items-center gap-1.5 bg-emerald-50/70 dark:bg-emerald-950/30 px-2 py-1 rounded-xl border border-emerald-200 dark:border-emerald-800/60">
              <span className="font-bold text-emerald-800 dark:text-emerald-300 text-[11px] uppercase tracking-wider shrink-0 flex items-center gap-1">
                <Lightbulb className="h-3.5 w-3.5 text-emerald-600" /> Solução:
              </span>
              <div className="flex items-center gap-0.5">
                {(['P', 'M', 'G', 'XG'] as SolucaoImageSizePreset[]).map((sizeKey) => {
                  const isSelected = globalSolucaoImageSize === sizeKey;
                  return (
                    <Button
                      key={`global-sol-size-btn-${sizeKey}`}
                      type="button"
                      variant={isSelected ? 'emerald' : 'ghost'}
                      size="sm"
                      onClick={() => setGlobalSolucaoImageSize(sizeKey)}
                      title={`Tamanho Solução: ${SOLUCAO_IMAGE_SIZE_OPTIONS.find((o) => o.value === sizeKey)?.label} (${SOLUCAO_IMAGE_SIZE_OPTIONS.find((o) => o.value === sizeKey)?.desc})`}
                      className="h-6 text-[10.5px] px-2 py-0 font-extrabold min-w-[22px]"
                    >
                      {sizeKey}
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* Seletor de Ordenação */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="sort-criteria" className="font-bold text-neutral-600 dark:text-neutral-300 text-[11px] uppercase tracking-wider shrink-0">
                Ordem:
              </label>
              <div className="w-36 sm:w-40">
                <SelectNative
                  id="sort-criteria"
                  value={sortCriteria}
                  onChange={(e) => {
                    const val = e.target.value as SortCriteria;
                    setSortCriteria(val);
                  }}
                  className="h-8 text-xs font-semibold rounded-xl bg-neutral-50 dark:bg-brand-bg border-neutral-200 dark:border-brand-surface"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </SelectNative>
              </div>
            </div>

            <Button
              type="button"
              variant="brand"
              size="sm"
              onClick={() => setIsReorderModalOpen(true)}
              className="text-xs h-8 px-2.5 gap-1.5 font-bold cursor-pointer shadow-sm shrink-0"
            >
              <ArrowUpDown className="h-3.5 w-3.5" /> Reordenar
            </Button>
          </div>
        </div>

        {/* Estado de Carregamento */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-brand-accent" />
            <p className="text-xs text-neutral-500 font-medium">Montando relatório técnico A4...</p>
          </div>
        ) : orderedApontamentos.length === 0 ? (
          /* Estado Vazio */
          <div className="bg-white dark:bg-brand/80 border border-dashed border-neutral-300 dark:border-brand-surface rounded-2xl p-12 text-center flex flex-col items-center justify-center gap-3">
            <p className="text-sm font-bold text-brand dark:text-white">Nenhum apontamento encontrado para este filtro.</p>
            <p className="text-xs text-neutral-500">Tente ajustar ou limpar os filtros para gerar o relatório impresso.</p>
            <Button variant="outline" size="sm" onClick={resetFilters} className="text-xs mt-2">
              Limpar Filtros
            </Button>
          </div>
        ) : (
          /* CONTEUDO DO RELATORIO PARA VISUALIZAR E IMPRIMIR */
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 no-print px-1">
              <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
                Visualização do Documento A4 ({orderedApontamentos.length} apontamentos • {totalPaginasPDF} páginas)
              </span>
              <span className="text-[11px] text-brand-accent font-semibold flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 shrink-0" /> Por padrão 2 fotos preenchem a largura da folha. Ajuste quantidade (1, 2, 3, 4, Todas) e tamanho (P, M, G, XG) individualmente.
              </span>
            </div>

            {/* AREA IMPRIMÍVEL (REACT-TO-PRINT) */}
            <div ref={contentRef} className="print-area space-y-8 print:space-y-0 print:m-0 print:p-0 flex flex-col items-center">
              {/* PAGINA 1: CAPA INSTITUCIONAL (FOLHA A4 PADRÃO) */}
              <div
                style={{ color: 'var(--color-brand)', backgroundColor: '#ffffff' }}
                className="report-a4-page w-[210mm] min-h-[296mm] max-h-[296.8mm] h-[296.8mm] p-5 sm:p-6 bg-white text-brand mx-auto flex flex-col justify-between border border-neutral-300 shadow-xl print:shadow-none print:border-none print:m-0 box-border rounded-none dark:bg-white dark:text-brand break-after-page font-sans relative overflow-hidden shrink-0"
              >
                {/* Faixa decorativa topo */}
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-brand-accent to-brand-secondary" />

                {/* Topo da Capa */}
                <div className="flex items-center justify-between border-b border-neutral-300 pb-2 text-[11px] text-neutral-600 font-sans shrink-0">
                  <span className="font-bold text-brand uppercase">RELATÓRIO TÉCNICO DE COMPATIBILIZAÇÃO</span>
                  <span className="font-extrabold text-brand-accent uppercase truncate max-w-[220px]">{projetoSelecionadoNome}</span>
                  <span>{dataAtualFormatada}</span>
                </div>

                {/* Centro da Capa: Logo & Titulos */}
                <div className="my-auto text-center space-y-4 flex flex-col items-center justify-center py-6">
                  <div className="flex flex-col items-center gap-1">
                    <div className="px-4 py-1.5 rounded-xl bg-brand text-white flex items-center justify-center shadow-md border border-brand-accent/30">
                      <span className="text-2xl font-black tracking-widest">{brand.shortName}</span>
                    </div>
                    {brand.tagline && <div className="text-[11px] font-black tracking-[0.25em] text-brand uppercase">{brand.tagline}</div>}
                  </div>

                  <div className="space-y-1.5 py-1">
                    <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-brand uppercase">
                      RELATÓRIO TÉCNICO DE COMPATIBILIZAÇÃO
                    </h2>
                    <div className="w-24 h-1 mx-auto rounded-full bg-gradient-to-r from-brand-accent to-brand-secondary" />
                    <p className="text-base sm:text-lg font-bold text-brand-accent uppercase tracking-wide pt-1">
                      {projetoSelecionadoNome}
                    </p>
                    <p className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                      GESTÃO E CONTROLE DE APONTAMENTOS BIM 2026
                    </p>
                  </div>

                  {/* Resumo e Filtros da Capa */}
                  <div className="max-w-md w-full mx-auto bg-neutral-50 p-4 rounded-xl border border-neutral-200 text-xs space-y-2 font-sans">
                    <div className="font-bold text-xs text-brand border-b border-neutral-200 pb-1.5 flex items-center justify-between">
                      <span>Total de Apontamentos Selecionados:</span>
                      <span className="text-brand-accent font-black text-sm">{orderedApontamentos.length}</span>
                    </div>

                    <div className="space-y-1 text-neutral-600 text-left text-[11px]">
                      <p className="font-bold text-brand">Filtros Aplicados no Documento:</p>
                      <p>• <strong>Projetos:</strong> {selectedProjetos.length > 0 ? projetosList.filter(p => selectedProjetos.includes(p.id)).map(p => p.nome).join(', ') : 'Todos os Projetos'}</p>
                      <p>• <strong>Status:</strong> {selectedStatus.length > 0 ? selectedStatus.join(', ') : 'Todos os Status'}</p>
                      <p>• <strong>Disc. Origem:</strong> {selectedDisciplinasOrigem.length > 0 ? selectedDisciplinasOrigem.join(', ') : 'Todas'}</p>
                      <p>• <strong>Disc. Destino:</strong> {selectedDisciplinasDestino.length > 0 ? selectedDisciplinasDestino.join(', ') : 'Todas'}</p>
                      <p>• <strong>Tipo de Apontamento:</strong> {selectedTiposConflito.length > 0 ? selectedTiposConflito.join(', ') : 'Todos os Tipos'}</p>
                      <p>• <strong>Período:</strong> {dataInicio || dataFim ? (dataInicio && dataFim ? (dataInicio === dataFim ? formatDateDisplay(dataInicio) : `${formatDateDisplay(dataInicio)} até ${formatDateDisplay(dataFim)}`) : dataInicio ? `A partir de ${formatDateDisplay(dataInicio)}` : `Até ${formatDateDisplay(dataFim)}`) : 'Todas as Datas'}</p>
                    </div>
                  </div>
                </div>

                {/* Rodapé da Capa */}
                <div className="flex items-center justify-between border-t border-neutral-300 pt-2 text-[10px] text-neutral-600 font-sans shrink-0">
                  <span className="font-semibold text-neutral-600 uppercase">{projetoSelecionadoNome}</span>
                  <span className="font-bold text-brand">Pág 1 de {totalPaginasPDF}</span>
                </div>
              </div>

              {/* PAGINAS 2 A N: CADA APONTAMENTO EM UMA FOLHA A4 ADAPTÁVEL */}
              {orderedApontamentos.map((apontamento, index) => {
                const nomeProjetoItem = apontamento.projetos?.nome || projetoSelecionadoNome || 'Projeto Geral';
                const numPaginaAtual = index + 2;
                const isFirst = index === 0;
                const isLast = index === orderedApontamentos.length - 1;

                // Todas as fotos de apontamento ordenadas
                const allImagesApt = getApontamentoImages(apontamento);
                const totalAvailablePhotos = allImagesApt.length;

                // Quantidade calculada a exibir nesta prancha
                const countToShow = (() => {
                  if (imageCountByApontamento[apontamento.id] !== undefined) {
                    return Math.min(imageCountByApontamento[apontamento.id], totalAvailablePhotos);
                  }
                  if (globalDefaultImageCount === 'all') return totalAvailablePhotos;
                  if (globalDefaultImageCount === '0') return 0;
                  const num = parseInt(globalDefaultImageCount, 10) || 2;
                  return Math.min(num, totalAvailablePhotos);
                })();

                // Tamanho calculado para esta prancha
                const currentSize: ImageSizePreset =
                  imageSizeByApontamento[apontamento.id] || globalImageSize || 'M';

                const displayedImages = allImagesApt.slice(0, countToShow);
                const layoutMode = imageLayoutByApontamento[apontamento.id] || (countToShow === 4 ? 'grid2x2' : 'cols');

                const listImagensSol = apontamento.imagens_solucao && apontamento.imagens_solucao.length > 0
                  ? apontamento.imagens_solucao
                  : apontamento.url_imagem_solucao
                  ? [apontamento.url_imagem_solucao]
                  : [];

                const isLongText =
                  (apontamento.descricao?.length || 0) + (apontamento.solucao?.length || 0) > 220 ||
                  listImagensSol.length > 0;

                const currentSolucaoSize: SolucaoImageSizePreset =
                  solucaoImageSizeByApontamento[apontamento.id] || globalSolucaoImageSize || 'M';

                const solucaoHeightClass = getSolucaoContainerHeight(currentSolucaoSize);

                const imageContainerHeightClass = getImageContainerHeight(
                  currentSize,
                  displayedImages.length,
                  layoutMode,
                  isLongText,
                  listImagensSol.length > 0 ? currentSolucaoSize : undefined
                );

                return (
                  <div key={`rel-page-container-${apontamento.id}`} className="w-full flex flex-col items-center group print:block print:w-[210mm] print:m-0 print:p-0">
                    {/* Barra Superior de Controle e Customização da Prancha (no-print) */}
                    <div className="no-print w-full max-w-[210mm] flex flex-col gap-2 mb-2 px-3.5 py-2.5 bg-white/95 dark:bg-brand/95 backdrop-blur-xs rounded-xl border border-neutral-200/90 dark:border-brand-surface text-xs shadow-2xs">
                      {/* Linha 1: Identificação da Prancha & Navegação */}
                      <div className="flex items-center justify-between gap-2 border-b border-neutral-200/70 dark:border-brand-surface/70 pb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-2 py-0.5 rounded-md bg-brand text-brand-accent-light text-[10.5px] font-black font-mono shrink-0">
                            Prancha #{index + 1}
                          </span>
                          <span className="font-bold text-brand dark:text-neutral-200 text-xs truncate max-w-[240px] sm:max-w-[420px]" title={apontamento.titulo}>
                            {apontamento.titulo}
                          </span>
                        </div>

                        {/* Botões de Posição da Prancha no Relatório */}
                        <div className="flex items-center gap-0.5 shrink-0 bg-neutral-100 dark:bg-brand-bg p-0.5 rounded-lg border border-neutral-200 dark:border-brand-surface">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleMoveItemToExtreme(index, 'top')}
                            disabled={isFirst}
                            title="Mover para a primeira posição (Topo)"
                            className="h-6 w-6 p-0 text-neutral-500 hover:text-brand-accent disabled:opacity-20 cursor-pointer"
                          >
                            <ChevronsUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleMoveItem(index, 'up')}
                            disabled={isFirst}
                            title="Subir uma posição"
                            className="h-6 text-[11px] px-1.5 gap-1 font-semibold text-neutral-600 dark:text-neutral-300 hover:text-brand-accent disabled:opacity-20 cursor-pointer"
                          >
                            <ArrowUp className="h-3 w-3" /> Subir
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleMoveItem(index, 'down')}
                            disabled={isLast}
                            title="Descer uma posição"
                            className="h-6 text-[11px] px-1.5 gap-1 font-semibold text-neutral-600 dark:text-neutral-300 hover:text-brand-accent disabled:opacity-20 cursor-pointer"
                          >
                            <ArrowDown className="h-3 w-3" /> Descer
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleMoveItemToExtreme(index, 'bottom')}
                            disabled={isLast}
                            title="Mover para a última posição (Fim)"
                            className="h-6 w-6 p-0 text-neutral-500 hover:text-brand-accent disabled:opacity-20 cursor-pointer"
                          >
                            <ChevronsDown className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>

                      {/* Linha 2: Guia de Filtros de Quantidade e Tamanho das Fotos */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        {/* 1. Controle de Quantidade de Fotos */}
                        {totalAvailablePhotos > 0 && (
                          <div className="flex items-center gap-1 bg-neutral-100 dark:bg-brand-bg p-1 rounded-lg border border-neutral-200 dark:border-brand-surface">
                            <span className="text-[10px] font-bold text-neutral-600 dark:text-neutral-300 px-1 flex items-center gap-1 shrink-0">
                              <Images className="h-3.5 w-3.5 text-brand-accent" />
                              <span>{countToShow}/{totalAvailablePhotos} fotos</span>
                            </span>

                            <div className="flex items-center gap-0.5 pl-1 border-l border-neutral-200 dark:border-brand-surface">
                              {/* Botão 1 Foto */}
                              <Button
                                type="button"
                                variant={countToShow === 1 ? 'brand' : 'ghost'}
                                size="sm"
                                onClick={() => handleSetImageCount(apontamento.id, 1)}
                                title="Exibir 1 foto principal"
                                className="h-6 text-[10px] px-1.5 py-0 font-bold"
                              >
                                1
                              </Button>

                              {/* Botão 2 Fotos (Padrão) */}
                              {totalAvailablePhotos >= 2 && (
                                <Button
                                  type="button"
                                  variant={countToShow === 2 ? 'brand' : 'ghost'}
                                  size="sm"
                                  onClick={() => handleSetImageCount(apontamento.id, 2)}
                                  title="Exibir 2 fotos (Padrão lado a lado)"
                                  className="h-6 text-[10px] px-1.5 py-0 font-bold"
                                >
                                  2
                                </Button>
                              )}

                              {/* Botão 3 Fotos */}
                              {totalAvailablePhotos >= 3 && (
                                <Button
                                  type="button"
                                  variant={countToShow === 3 ? 'brand' : 'ghost'}
                                  size="sm"
                                  onClick={() => handleSetImageCount(apontamento.id, 3)}
                                  title="Exibir 3 fotos (3 Colunas)"
                                  className="h-6 text-[10px] px-1.5 py-0 font-bold"
                                >
                                  3
                                </Button>
                              )}

                              {/* Botão 4 Fotos */}
                              {totalAvailablePhotos >= 4 && (
                                <Button
                                  type="button"
                                  variant={countToShow === 4 ? 'brand' : 'ghost'}
                                  size="sm"
                                  onClick={() => handleSetImageCount(apontamento.id, 4)}
                                  title="Exibir 4 fotos"
                                  className="h-6 text-[10px] px-1.5 py-0 font-bold"
                                >
                                  4
                                </Button>
                              )}

                              {/* Botão Todas as Fotos */}
                              {totalAvailablePhotos > 2 && (
                                <Button
                                  type="button"
                                  variant={countToShow === totalAvailablePhotos ? 'brand' : 'ghost'}
                                  size="sm"
                                  onClick={() => handleSetImageCount(apontamento.id, totalAvailablePhotos)}
                                  title={`Adicionar todas as ${totalAvailablePhotos} fotos no relatório`}
                                  className="h-6 text-[10px] px-1.5 py-0 font-bold"
                                >
                                  Todas
                                </Button>
                              )}

                              {/* Botão Ocultar Fotos (0) */}
                              {countToShow > 0 && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleSetImageCount(apontamento.id, 0)}
                                  title="Ocultar fotos nesta prancha"
                                  className="h-6 text-[10px] px-1 py-0 text-neutral-400 hover:text-rose-500"
                                >
                                  0
                                </Button>
                              )}

                              {/* Toggle Grade 2x2 vs 4 Colunas quando 4 fotos */}
                              {countToShow === 4 && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleToggleImageLayout(apontamento.id)}
                                  title={layoutMode === 'grid2x2' ? 'Mudar para 4 colunas em linha' : 'Mudar para Grade 2x2'}
                                  className="h-6 text-[10px] px-1.5 py-0 gap-1 border-neutral-300 dark:border-brand-surface"
                                >
                                  {layoutMode === 'grid2x2' ? (
                                    <>
                                      <Grid2X2 className="h-3 w-3 text-brand-accent" /> 2x2
                                    </>
                                  ) : (
                                    <>
                                      <Columns className="h-3 w-3 text-brand-accent" /> 4 Col
                                    </>
                                  )}
                                </Button>
                              )}

                              {/* Restaurar Ordem Original de Fotos */}
                              {imageOrderByApontamento[apontamento.id] && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleResetImageOrder(apontamento.id)}
                                  title="Restaurar ordem original das fotos"
                                  className="h-6 text-[10px] px-1 py-0 text-neutral-500 hover:text-rose-500"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                </Button>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Controles de Tamanhos (Conflito e Solução) */}
                        <div className="flex flex-wrap items-center gap-2">
                          {/* 2. Controle de Tamanho das Fotos de Conflito na Prancha (P, M, G, XG) */}
                          {countToShow > 0 && (
                            <div className="flex items-center gap-1 bg-neutral-100 dark:bg-brand-bg p-1 rounded-lg border border-neutral-200 dark:border-brand-surface">
                              <span className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400 px-1 uppercase tracking-wider shrink-0 flex items-center gap-1">
                                <SlidersHorizontal className="h-3 w-3 text-brand-accent" /> Tam:
                              </span>
                              <div className="flex items-center gap-0.5">
                                {(['P', 'M', 'G', 'XG'] as ImageSizePreset[]).map((sizeKey) => {
                                  const isSelected = currentSize === sizeKey;
                                  return (
                                    <Button
                                      key={`size-btn-${apontamento.id}-${sizeKey}`}
                                      type="button"
                                      variant={isSelected ? 'brand' : 'ghost'}
                                      size="sm"
                                      onClick={() => handleSetImageSize(apontamento.id, sizeKey)}
                                      title={`Tamanho Conflito: ${IMAGE_SIZE_OPTIONS.find(o => o.value === sizeKey)?.label} (${IMAGE_SIZE_OPTIONS.find(o => o.value === sizeKey)?.desc})`}
                                      className="h-6 text-[10px] px-1.5 py-0 font-extrabold min-w-[20px]"
                                    >
                                      {sizeKey}
                                    </Button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 2.1 Controle de Tamanho das Fotos de Solução na Prancha (P, M, G, XG) */}
                          {listImagensSol.length > 0 && (
                            <div className="flex items-center gap-1 bg-emerald-50/90 dark:bg-emerald-950/40 p-1 rounded-lg border border-emerald-300/80 dark:border-emerald-800/60">
                              <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 px-1 uppercase tracking-wider shrink-0 flex items-center gap-0.5">
                                <Lightbulb className="h-3 w-3 text-emerald-600" /> Solução:
                              </span>
                              <div className="flex items-center gap-0.5">
                                {(['P', 'M', 'G', 'XG'] as SolucaoImageSizePreset[]).map((sizeKey) => {
                                  const isSelected = currentSolucaoSize === sizeKey;
                                  return (
                                    <Button
                                      key={`sol-size-btn-${apontamento.id}-${sizeKey}`}
                                      type="button"
                                      variant={isSelected ? 'emerald' : 'ghost'}
                                      size="sm"
                                      onClick={() => handleSetSolucaoImageSize(apontamento.id, sizeKey)}
                                      title={`Tamanho Solução: ${SOLUCAO_IMAGE_SIZE_OPTIONS.find((o) => o.value === sizeKey)?.label} (${SOLUCAO_IMAGE_SIZE_OPTIONS.find((o) => o.value === sizeKey)?.desc})`}
                                      className="h-6 text-[10px] px-1.5 py-0 font-extrabold min-w-[20px]"
                                    >
                                      {sizeKey}
                                    </Button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* PRANCHA A4 (PÁGINA DO APONTAMENTO) */}
                    <div
                      style={{ color: 'var(--color-brand)', backgroundColor: '#ffffff' }}
                      className="report-a4-page w-[210mm] min-h-[296mm] max-h-[296.8mm] h-[296.8mm] p-4 sm:p-5 bg-white text-brand mx-auto flex flex-col justify-between border border-neutral-300 shadow-xl print:shadow-none print:border-none print:m-0 box-border rounded-none dark:bg-white dark:text-brand break-after-page font-sans overflow-hidden shrink-0"
                    >
                      {/* Header Fixo do Topo da Prancha A4 */}
                      <div className="border-b border-neutral-400 pb-1.5 flex items-center justify-between text-[11px] text-neutral-700 shrink-0">
                        <span className="font-bold text-brand uppercase">RELATÓRIO DE COMPATIBILIZAÇÃO TÉCNICA</span>
                        <span className="font-black text-brand-accent uppercase truncate max-w-[200px]">
                          {nomeProjetoItem}
                        </span>
                        <span>{dataAtualFormatada}</span>
                      </div>

                      {/* Conteudo Principal do Apontamento com Fluxo Contínuo e Espaçamento Natural */}
                      <div className="space-y-2 py-1.5 flex-1 flex flex-col justify-start overflow-hidden">
                        {/* 1. Titulo do Apontamento (Quebra de Linha Natural + Status) */}
                        <div className="flex items-center justify-between gap-3 border-b border-neutral-300 pb-1.5 shrink-0">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded bg-brand text-white text-[11px] font-black shrink-0 leading-normal">
                              #{index + 1}
                            </span>
                            <h2 className="text-[13.5px] sm:text-[14.5px] font-black text-brand leading-tight break-words whitespace-normal">
                              {apontamento.titulo}
                            </h2>
                          </div>
                          <span
                            className={`text-[9.5px] font-bold px-2 py-0.5 rounded flex items-center gap-1 shrink-0 ${
                              apontamento.status === 'Resolvido'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-amber-100 text-amber-800 border border-amber-300'
                            }`}
                          >
                            {apontamento.status === 'Resolvido' ? (
                              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <AlertCircle className="h-3 w-3 text-amber-600" />
                            )}
                            {apontamento.status}
                          </span>
                        </div>

                        {/* 2. Metadados e Tags em 2 Linhas no Topo (Largura Total 100%) */}
                        <div className="bg-neutral-50 p-2 rounded-lg border border-neutral-200 space-y-1 text-xs shrink-0">
                          {/* Linha 1 de Metadados: Prioridade | Tipo de Conflito | Disciplina Origem -> Destino */}
                          <div className="grid grid-cols-12 gap-2 items-center">
                            {/* Prioridade */}
                            <div className="col-span-3 flex items-center gap-1.5">
                              <span className="text-[9px] text-neutral-500 font-bold uppercase">Prioridade:</span>
                              <span
                                className={`font-bold px-1.5 py-0.2 rounded text-[9.5px] inline-block ${
                                  apontamento.prioridade === 'Alta'
                                    ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                    : apontamento.prioridade === 'Média'
                                    ? 'bg-orange-100 text-orange-800 border border-orange-300'
                                    : 'bg-brand-accent/15 text-brand-accent-hover border border-brand-accent/30'
                                }`}
                              >
                                {apontamento.prioridade === 'Alta' ? 'Alto' : apontamento.prioridade === 'Média' ? 'Médio' : 'Baixo'}
                              </span>
                            </div>

                            {/* Tipo de Apontamento */}
                            <div className="col-span-4 flex items-center gap-1 truncate">
                              <span className="text-[9px] text-neutral-500 font-bold uppercase shrink-0">Tipo:</span>
                              <span className="font-bold text-amber-900 text-[10px] truncate flex items-center gap-1">
                                <ShieldAlert className="h-3 w-3 text-amber-600 shrink-0" />
                                <span className="truncate">{apontamento.tipo_conflito || 'Conflito Físico'}</span>
                              </span>
                            </div>

                            {/* Disciplinas Origem -> Destinos */}
                            <div className="col-span-5 flex items-center gap-1.5 justify-end truncate">
                              <span className="text-[9px] text-neutral-500 font-bold uppercase shrink-0">Disciplinas:</span>
                              <span className="font-extrabold text-brand-accent-hover text-[10px] truncate">{apontamento.disciplina_origem}</span>
                              <span className="text-neutral-400 font-bold">➔</span>
                              <span className="font-extrabold text-rose-900 text-[10px] truncate" title={getDisciplinasDestino(apontamento).join(', ')}>
                                {getDisciplinasDestino(apontamento).join(', ')}
                              </span>
                            </div>
                          </div>

                          {/* Linha 2 de Metadados: Localização / Pavimento | Data */}
                          <div className="flex items-center justify-between border-t border-neutral-200/80 pt-1 text-[10px]">
                            <div className="flex items-center gap-1.5 truncate max-w-[480px]">
                              <span className="text-[9px] text-neutral-500 font-bold uppercase shrink-0">Localização / Pavimento:</span>
                              <span className="font-extrabold text-brand truncate" title={[apontamento.pavimento, apontamento.localizacao].filter(Boolean).join(' • ')}>
                                {[apontamento.pavimento, apontamento.localizacao].filter(Boolean).join(' • ') || 'Geral / Não especificado'}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 text-neutral-500 shrink-0 text-[9.5px]">
                              <span className="font-bold uppercase text-[9px]">Data:</span>
                              <span className="font-semibold text-neutral-800">{formatDate(apontamento.created_at)}</span>
                            </div>
                          </div>
                        </div>

                        {/* 3. Galeria Padronizada com Quantidade Dinâmica de Fotos e Reordenação Interativa */}
                        {countToShow > 0 && (
                          <div className="w-full shrink-0">
                            {displayedImages.length === 0 ? (
                              <div className={`border-2 border-dashed border-neutral-300 rounded-lg overflow-hidden bg-neutral-50 flex flex-col items-center justify-center p-3 text-center ${
                                isLongText ? 'h-[40mm]' : 'h-[50mm]'
                              }`}>
                                <ImageIcon className="h-7 w-7 text-neutral-400 opacity-60" />
                                <p className="text-[9.5px] font-bold uppercase tracking-wider text-neutral-400 mt-1">
                                  Sem Imagem Anexada
                                </p>
                              </div>
                            ) : displayedImages.length === 1 ? (
                              /* 1 Imagem: Ampla com barra de reposicionamento se houver mais */
                              <div className={`border-2 border-brand-accent/40 rounded-lg overflow-hidden bg-brand-bg flex items-center justify-center p-1.5 shadow-sm relative w-full group ${imageContainerHeightClass}`}>
                                {allImagesApt.length > 1 && (
                                  <div className="no-print absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between z-20 pointer-events-auto bg-brand/90 backdrop-blur-xs rounded px-2 py-0.5 border border-white/15 opacity-80 group-hover:opacity-100 transition-opacity">
                                    <span className="text-[9px] font-black text-brand-accent-light font-mono">
                                      Foto #1 (de {allImagesApt.length} disponíveis)
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleMoveImage(apontamento.id, 0, 'right');
                                      }}
                                      title="Alternar para a próxima foto"
                                      className="px-1.5 py-0.5 rounded text-white hover:text-brand-accent-light hover:bg-white/10 text-[9px] font-bold flex items-center gap-0.5 cursor-pointer"
                                    >
                                      Próxima Foto <ChevronRight className="h-3 w-3" />
                                    </button>
                                  </div>
                                )}

                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={displayedImages[0]}
                                  alt={apontamento.titulo}
                                  crossOrigin="anonymous"
                                  className="w-full h-full object-contain mx-auto"
                                />
                              </div>
                            ) : (
                              /* 2 ou Mais Imagens: Grid Dinâmico com Reordenação e Preenchimento Completo da Largura */
                              <div
                                className={`w-full ${
                                  displayedImages.length === 2
                                    ? `grid grid-cols-2 gap-3 ${imageContainerHeightClass}`
                                    : displayedImages.length === 3
                                    ? `grid grid-cols-3 gap-2 ${imageContainerHeightClass}`
                                    : displayedImages.length === 4 && layoutMode === 'grid2x2'
                                    ? `grid grid-cols-2 grid-rows-2 gap-2 ${imageContainerHeightClass}`
                                    : displayedImages.length === 4
                                    ? `grid grid-cols-4 gap-1.5 ${imageContainerHeightClass}`
                                    : `grid grid-cols-3 gap-2 ${imageContainerHeightClass}`
                                }`}
                              >
                                {displayedImages.map((imgUrl, imgIdx) => {
                                  const isFirstImg = imgIdx === 0;
                                  const isLastImg = imgIdx === allImagesApt.length - 1;

                                  return (
                                    <div
                                      key={`pdf-apt-grid-img-${apontamento.id}-${imgIdx}`}
                                      className="border-2 border-brand-accent/40 rounded-lg overflow-hidden bg-brand-bg flex items-center justify-center p-1.5 shadow-sm relative h-full w-full group"
                                    >
                                      {/* Barra de Reordenação e Posição (no-print) */}
                                      <div className="no-print absolute top-1 left-1 right-1 flex items-center justify-between z-20 pointer-events-auto bg-brand/90 backdrop-blur-xs rounded px-1.5 py-0.5 border border-white/15 opacity-85 group-hover:opacity-100 transition-opacity">
                                        <span className="text-[8.5px] font-black text-brand-accent-light font-mono">
                                          #{imgIdx + 1}
                                        </span>
                                        <div className="flex items-center gap-0.5">
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleMoveImage(apontamento.id, imgIdx, 'left');
                                            }}
                                            disabled={isFirstImg}
                                            title="Mover foto para a esquerda"
                                            className="p-0.5 rounded text-white hover:text-brand-accent-light disabled:opacity-20 hover:bg-white/10 transition-colors cursor-pointer"
                                          >
                                            <ChevronLeft className="h-3 w-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleMoveImage(apontamento.id, imgIdx, 'right');
                                            }}
                                            disabled={isLastImg}
                                            title="Mover foto para a direita"
                                            className="p-0.5 rounded text-white hover:text-brand-accent-light disabled:opacity-20 hover:bg-white/10 transition-colors cursor-pointer"
                                          >
                                            <ChevronRight className="h-3 w-3" />
                                          </button>
                                        </div>
                                      </div>

                                      {/* Tag da Foto para Impressão */}
                                      <div className="absolute bottom-1 right-1 px-1.5 py-0.2 rounded bg-brand/80 text-brand-accent-light text-[8px] font-black font-mono print:opacity-75 z-10">
                                        Foto {imgIdx + 1}
                                      </div>

                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={imgUrl}
                                        alt={`Foto ${imgIdx + 1}`}
                                        crossOrigin="anonymous"
                                        className="w-full h-full object-contain mx-auto"
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}

                        {/* 4. Descrição Técnica do Conflito */}
                        <div className="bg-neutral-50 p-2 rounded-lg border border-neutral-300 space-y-0.5 shrink-0">
                          <span className="text-[10px] text-neutral-700 font-bold uppercase block tracking-wider">
                            Descrição Técnica do Conflito:
                          </span>
                          <p className="text-[11.5px] text-neutral-800 leading-relaxed font-normal whitespace-pre-wrap break-words">
                            {apontamento.descricao}
                          </p>
                        </div>

                        {/* 5. Guia / Diretriz de Solução Técnica com Galeria */}
                        <div className="bg-emerald-50/90 p-2 rounded-lg border border-emerald-300 space-y-1 shrink-0">
                          <div className="flex items-center justify-between border-b border-emerald-200 pb-0.5">
                            <span className="text-[10px] font-bold text-[#047857] uppercase flex items-center gap-1 tracking-wider">
                              <Lightbulb className="h-3 w-3 text-emerald-500 shrink-0" /> Guia / Solução Proposta & Diretriz Técnica:
                            </span>
                            {listImagensSol.length > 0 && (
                              <span className="text-[9px] font-bold text-emerald-800 bg-emerald-100/90 px-1.5 py-0.2 rounded border border-emerald-300">
                                💡 {listImagensSol.length} Foto(s) de Solução
                              </span>
                            )}
                          </div>

                          {/* Texto da Solução em largura completa */}
                          <p className="text-[11.5px] text-emerald-950 leading-relaxed font-normal whitespace-pre-wrap break-words">
                            {apontamento.solucao || 'Aguardando definição técnica de solução pelos projetistas envolvidos.'}
                          </p>

                          {/* Galeria de Fotos da Solução posicionada em baixo (não ao lado para otimizar espaço) */}
                          {listImagensSol.length > 0 && (
                            <div className="w-full pt-0.5">
                              {listImagensSol.length === 1 ? (
                                <div className={`border-2 border-emerald-400/60 rounded-lg overflow-hidden bg-brand-bg ${solucaoHeightClass} relative flex items-center justify-center p-0.5 shadow-sm w-full group`}>
                                  <div className="absolute bottom-1 right-1 px-1.5 py-0.2 rounded bg-brand/80 text-emerald-300 text-[8px] font-black font-mono print:opacity-75 z-10">
                                    Foto Solução
                                  </div>
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={listImagensSol[0]}
                                    alt="Foto da Solução"
                                    crossOrigin="anonymous"
                                    className="w-full h-full object-contain mx-auto"
                                  />
                                </div>
                              ) : listImagensSol.length === 2 ? (
                                <div className={`grid grid-cols-2 gap-2 w-full ${solucaoHeightClass}`}>
                                  {listImagensSol.map((solUrl, solIdx) => (
                                    <div
                                      key={`pdf-sol-grid2-${solIdx}`}
                                      className="border-2 border-emerald-400/60 rounded-lg overflow-hidden bg-brand-bg relative flex items-center justify-center p-0.5 shadow-sm h-full w-full group"
                                    >
                                      <div className="absolute bottom-1 right-1 px-1.5 py-0.2 rounded bg-brand/80 text-emerald-300 text-[8px] font-black font-mono print:opacity-75 z-10">
                                        Solução {solIdx + 1}
                                      </div>
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={solUrl}
                                        alt={`Solução ${solIdx + 1}`}
                                        crossOrigin="anonymous"
                                        className="w-full h-full object-contain mx-auto"
                                      />
                                    </div>
                                  ))}
                                </div>
                              ) : listImagensSol.length === 3 ? (
                                <div className={`grid grid-cols-3 gap-2 w-full ${solucaoHeightClass}`}>
                                  {listImagensSol.map((solUrl, solIdx) => (
                                    <div
                                      key={`pdf-sol-grid3-${solIdx}`}
                                      className="border-2 border-emerald-400/60 rounded-lg overflow-hidden bg-brand-bg relative flex items-center justify-center p-0.5 shadow-sm h-full w-full group"
                                    >
                                      <div className="absolute bottom-1 right-1 px-1.5 py-0.2 rounded bg-brand/80 text-emerald-300 text-[8px] font-black font-mono print:opacity-75 z-10">
                                        Solução {solIdx + 1}
                                      </div>
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={solUrl}
                                        alt={`Solução ${solIdx + 1}`}
                                        crossOrigin="anonymous"
                                        className="w-full h-full object-contain mx-auto"
                                      />
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className={`grid grid-cols-4 gap-1.5 w-full ${solucaoHeightClass}`}>
                                  {listImagensSol.slice(0, 4).map((solUrl, solIdx) => (
                                    <div
                                      key={`pdf-sol-grid4-${solIdx}`}
                                      className="border-2 border-emerald-400/60 rounded-lg overflow-hidden bg-brand-bg relative flex items-center justify-center p-0.5 shadow-sm h-full w-full group"
                                    >
                                      <div className="absolute bottom-1 right-1 px-1.5 py-0.2 rounded bg-brand/80 text-emerald-300 text-[8px] font-black font-mono print:opacity-75 z-10">
                                        Solução {solIdx + 1}
                                      </div>
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={solUrl}
                                        alt={`Solução ${solIdx + 1}`}
                                        crossOrigin="anonymous"
                                        className="w-full h-full object-contain mx-auto"
                                      />
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Rodape Fixo da Folha A4 */}
                      <div className="border-t border-neutral-400 pt-1.5 flex items-center justify-between text-[10px] text-neutral-600 shrink-0">
                        <span className="font-semibold text-neutral-600 uppercase">{nomeProjetoItem}</span>
                        <span className="font-bold text-brand">Pág {numPaginaAtual} de {totalPaginasPDF}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Modal de Reordenação Visual da Sequência */}
        <ReorderApontamentosModal
          isOpen={isReorderModalOpen}
          onClose={() => setIsReorderModalOpen(false)}
          apontamentos={orderedApontamentos}
          onApplyOrder={handleApplyOrderFromModal}
          currentCriteria={sortCriteria}
        />
      </div>
    </main>
  );
}
