"use client";

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ConflitoRsc,
  NovoConflitoRsc,
  StatusConflitoRsc,
  STATUS_RSC_OPCOES,
  TIPOS_CONFLITO_RSC_OPCOES,
  RelatorioRscMetadata,
} from '@/types/rsc';
import { Projeto } from '@/types/apontamento';
import { unwrap } from '@/lib/backend/action-result';
import { loadConflitosAction, saveConflitoAction, deleteConflitoAction, importConflitosAction } from '@/lib/actions/rsc';
import { uploadImage } from '@/lib/api/upload';
import { BackendStatusBanner } from '@/components/apontamentos/BackendStatusBanner';
import { MultiSelectFilter } from '@/components/ui/multi-select-filter';
import { parseDateToISO, normalizeTipoConflitoRsc, cleanDescriptionText, cleanFieldText } from '@/lib/rsc-utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RscConflictCard } from '@/components/rsc/RscConflictCard';
import { RscConflictDetailModal } from '@/components/rsc/RscConflictDetailModal';
import { RscConflictFormModal } from '@/components/rsc/RscConflictFormModal';
import { RscImportModal } from '@/components/rsc/RscImportModal';
import { RscDashboardCharts } from '@/components/rsc/RscDashboardCharts';
import {
  ShieldAlert,
  UploadCloud,
  Plus,
  RefreshCw,
  Search,
  Layers,
  LayoutDashboard,
  ListFilter,
  Loader2,
  Building,
  CheckCircle2,
  Clock,
  Sparkles,
  Filter,
  FileSpreadsheet,
  FolderKanban,
  X,
} from 'lucide-react';
import { brand } from '@/config/brand';

export default function RscPage() {
  const [conflitos, setConflitos] = useState<ConflitoRsc[]>([]);
  const [projetosList, setProjetosList] = useState<Projeto[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Tabs: 'dashboard' | 'lista' | 'importar'
  const [activeTab, setActiveTab] = useState<'dashboard' | 'lista' | 'importar'>('dashboard');

  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProjetos, setSelectedProjetos] = useState<string[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string[]>([]);
  const [selectedTipos, setSelectedTipos] = useState<string[]>([]);
  const [selectedDisciplinas, setSelectedDisciplinas] = useState<string[]>([]);

  // Modais
  const [selectedConflitoDetail, setSelectedConflitoDetail] = useState<ConflitoRsc | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [conflitoParaEditar, setConflitoParaEditar] = useState<ConflitoRsc | null>(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  // Carregar Dados do servidor
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const { projetos, conflitos: lista } = unwrap(await loadConflitosAction());
      setProjetosList(projetos);
      setConflitos(
        lista.map((c) => ({
          ...c,
          tipo_conflito: normalizeTipoConflitoRsc(c.tipo_conflito),
          descricao: cleanDescriptionText(c.descricao),
        }))
      );
    } catch (err) {
      console.error('Erro ao carregar conflitos RSC:', err);
      setConflitos([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Lista de Disciplinas Únicas detectadas nos conflitos
  const disciplinasOpcoes = useMemo(() => {
    const set = new Set<string>();
    conflitos.forEach((c) => {
      if (c.disciplina_principal) set.add(c.disciplina_principal);
      if (c.disciplinas_envolvidas) {
        c.disciplinas_envolvidas.forEach((d) => set.add(d));
      }
    });
    return Array.from(set).map((d) => ({ value: d, label: d }));
  }, [conflitos]);

  // Filtros aplicados
  const filteredConflitos = useMemo(() => {
    return conflitos.filter((item) => {
      const matchesSearch =
        !searchQuery.trim() ||
        item.descricao.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.disciplina_principal.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.localizacao && item.localizacao.toLowerCase().includes(searchQuery.toLowerCase())) ||
        String(item.codigo_conflito).includes(searchQuery);

      const matchesProjeto =
        selectedProjetos.length === 0 ||
        (Boolean(item.projeto_id) && selectedProjetos.includes(item.projeto_id!));

      const matchesStatus =
        selectedStatus.length === 0 || selectedStatus.includes(item.status_rsc);

      const matchesTipo =
        selectedTipos.length === 0 || selectedTipos.includes(item.tipo_conflito);

      const matchesDisciplina =
        selectedDisciplinas.length === 0 ||
        selectedDisciplinas.includes(item.disciplina_principal) ||
        (item.disciplinas_envolvidas &&
          item.disciplinas_envolvidas.some((d) => selectedDisciplinas.includes(d)));

      return matchesSearch && matchesProjeto && matchesStatus && matchesTipo && matchesDisciplina;
    });
  }, [conflitos, searchQuery, selectedProjetos, selectedStatus, selectedTipos, selectedDisciplinas]);

  // Título e Subtítulo dinâmicos do projeto (Segmentação por Empreendimento)
  const textoProjetoDinamico = useMemo(() => {
    if (selectedProjetos.length === 0) return 'Todos os Projetos';
    if (selectedProjetos.length === 1) {
      const proj = projetosList.find((p) => p.id === selectedProjetos[0]);
      return proj ? proj.nome : 'Empreendimento Selecionado';
    }
    const nomes = projetosList
      .filter((p) => selectedProjetos.includes(p.id))
      .map((p) => p.nome);
    return nomes.length <= 2 ? nomes.join(' • ') : `${nomes.length} Projetos Selecionados`;
  }, [selectedProjetos, projetosList]);

  const subtituloProjeto = useMemo(() => {
    if (selectedProjetos.length === 0) {
      return 'Compatibilização Externa & Conflitos Normativos • Todos os Empreendimentos';
    }
    return `Compatibilização Externa & Conflitos Normativos • ${textoProjetoDinamico}`;
  }, [selectedProjetos, textoProjetoDinamico]);

  // KPIs
  const totalConflitos = filteredConflitos.length;
  const totalRawCount = conflitos.length;
  const aguardandoSolucao = filteredConflitos.filter((c) => c.status_rsc === 'Aguardando Solução').length;
  const emAndamento = filteredConflitos.filter(
    (c) =>
      c.status_rsc.includes('Proposta') ||
      c.status_rsc === 'Solução Aguardando Aprovação' ||
      c.status_rsc === 'Solução Aprovada'
  ).length;
  const conflitosNormativos = filteredConflitos.filter((c) =>
    c.tipo_conflito.toLowerCase().includes('normativ')
  ).length;

  // Handler rápido para filtrar pelos cards de KPI
  const handleFilterStatusKpi = (group: 'all' | 'aguardando' | 'em_andamento' | 'normativos') => {
    if (group === 'all') {
      setSelectedStatus([]);
      setSelectedTipos([]);
    } else if (group === 'aguardando') {
      if (selectedStatus.length === 1 && selectedStatus[0] === 'Aguardando Solução') {
        setSelectedStatus([]);
      } else {
        setSelectedStatus(['Aguardando Solução']);
      }
    } else if (group === 'em_andamento') {
      const isCurrentlyActive = selectedStatus.some((s) => s.includes('Proposta') || s.includes('Aprova'));
      if (isCurrentlyActive) {
        setSelectedStatus([]);
      } else {
        setSelectedStatus([
          'Solução Proposta por Construtora',
          'Solução Proposta por Projetista',
          'Solução Proposta por Cliente',
          'Solução Aguardando Aprovação',
          'Solução Aprovada',
        ]);
      }
    } else if (group === 'normativos') {
      if (selectedTipos.includes('Conflito Normativo')) {
        setSelectedTipos([]);
      } else {
        setSelectedTipos(['Conflito Normativo']);
      }
    }
  };

  const isTotalKpiActive = selectedStatus.length === 0 && selectedTipos.length === 0;
  const isAguardandoKpiActive = selectedStatus.length === 1 && selectedStatus[0] === 'Aguardando Solução';
  const isEmAndamentoKpiActive = selectedStatus.some((s) => s.includes('Proposta') || s.includes('Aprova'));
  const isNormativosKpiActive = selectedTipos.includes('Conflito Normativo');

  // Handlers
  const handleOpenDetail = (conflito: ConflitoRsc) => {
    setSelectedConflitoDetail(conflito);
    setIsDetailModalOpen(true);
  };

  const handleOpenNew = () => {
    setConflitoParaEditar(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (conflito: ConflitoRsc) => {
    setConflitoParaEditar(conflito);
    setIsFormModalOpen(true);
  };

  const handleSaveConflito = async (payload: NovoConflitoRsc, id?: string) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { tempImageFile, ...rest } = payload;
    const payloadToSave: NovoConflitoRsc = {
      ...rest,
      projeto_id: payload.projeto_id && payload.projeto_id.trim() !== '' ? payload.projeto_id.trim() : null,
      data_criacao_rsc: parseDateToISO(payload.data_criacao_rsc),
      data_ultima_alteracao: parseDateToISO(payload.data_ultima_alteracao) || new Date().toISOString().slice(0, 10),
      url_imagem: payload.url_imagem || null,
      imagens: payload.imagens || [],
    };

    const saved = unwrap(await saveConflitoAction(payloadToSave, id));
    if (!saved) throw new Error('Conflito não encontrado.');
    setConflitos((prev) => (id ? prev.map((c) => (c.id === id ? saved : c)) : [...prev, saved]));
  };

  const handleUpdateStatus = async (
    id: string,
    newStatus: StatusConflitoRsc,
    solucao?: string,
    url_imagem?: string | null
  ) => {
    const hoje = new Date().toISOString().slice(0, 10);
    const updatePayload: Partial<NovoConflitoRsc> = {
      status_rsc: newStatus,
      solucao: solucao !== undefined ? (solucao || null) : undefined,
      data_ultima_alteracao: hoje,
    };
    if (url_imagem !== undefined) {
      updatePayload.url_imagem = url_imagem;
      updatePayload.imagens = url_imagem ? [url_imagem] : [];
    }

    const result = await saveConflitoAction(updatePayload, id);
    if (!result.ok) {
      console.error('Erro ao atualizar conflito:', result.error);
      throw new Error(result.error);
    }

    setConflitos((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              status_rsc: newStatus,
              solucao: solucao !== undefined ? solucao : c.solucao,
              url_imagem: url_imagem !== undefined ? url_imagem : c.url_imagem,
              imagens: url_imagem !== undefined ? (url_imagem ? [url_imagem] : []) : c.imagens,
              data_ultima_alteracao: hoje,
            }
          : c
      )
    );
  };

  const handleDelete = async (id: string) => {
    const result = await deleteConflitoAction(id);
    if (!result.ok) {
      console.error('Erro ao excluir conflito:', result.error);
      alert(`Não foi possível excluir o conflito: ${result.error}`);
      return;
    }
    setConflitos((prev) => prev.filter((c) => c.id !== id));
  };

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const handleImportSuccess = async (importedConflicts: ConflitoRsc[], metadata: RelatorioRscMetadata) => {
    // 1. Envia para o storage as imagens técnicas que ainda estão apenas no navegador
    const conflictsWithUploadedImages = await Promise.all(
      importedConflicts.map(async (c) => {
        let finalUrl = c.url_imagem || null;
        let finalImagens = c.imagens && c.imagens.length > 0 ? c.imagens : (c.url_imagem ? [c.url_imagem] : []);

        // Imagens já hospedadas (enviadas durante a leitura do PDF) não são reenviadas.
        const alreadyHosted = Boolean(c.url_imagem && !c.url_imagem.startsWith('data:'));
        const pendingImage = alreadyHosted
          ? null
          : c.tempImageFile || (c.url_imagem?.startsWith('data:image/') ? c.url_imagem : null);
        if (pendingImage) {
          try {
            finalUrl = await uploadImage(pendingImage, `conflito_rsc_c${c.codigo_conflito}`);
            finalImagens = [finalUrl];
          } catch (upErr) {
            console.warn(`Upload da imagem do conflito #${c.codigo_conflito} falhou, mantendo dados:`, upErr);
          }
        }

        return { ...c, url_imagem: finalUrl, imagens: finalImagens };
      })
    );

    const cleanStr = (val: string | null | undefined, maxLen: number, fallback = ''): string => {
      if (!val) return fallback;
      return cleanFieldText(val).slice(0, maxLen);
    };

    const rows: NovoConflitoRsc[] = conflictsWithUploadedImages.map((c) => ({
      projeto_id: c.projeto_id && c.projeto_id.trim() !== '' ? c.projeto_id.trim() : null,
      codigo_conflito: c.codigo_conflito,
      status_rsc: cleanStr(c.status_rsc, 80, 'Aguardando Solução') as StatusConflitoRsc,
      prioridade: cleanStr(c.prioridade, 30, 'Normal') as NovoConflitoRsc['prioridade'],
      tipo_conflito: normalizeTipoConflitoRsc(c.tipo_conflito),
      disciplina_principal: cleanStr(c.disciplina_principal, 100, 'ARQUITETURA').toUpperCase(),
      disciplinas_envolvidas: (c.disciplinas_envolvidas || []).map((d) => cleanStr(d, 100).toUpperCase()).filter(Boolean),
      edificacao: cleanStr(c.edificacao, 100, 'TORRE').toUpperCase(),
      pavimentos: (c.pavimentos || []).map((p) => cleanFieldText(p)).filter(Boolean),
      local_edificacao: c.local_edificacao ? cleanFieldText(c.local_edificacao) : null,
      localizacao: c.localizacao ? cleanFieldText(c.localizacao) : null,
      descricao: cleanDescriptionText(c.descricao),
      solucao: c.solucao ? cleanDescriptionText(c.solucao) : null,
      url_imagem: c.url_imagem || null,
      imagens: c.imagens || [],
      data_criacao_rsc: parseDateToISO(c.data_criacao_rsc),
      data_ultima_alteracao:
        parseDateToISO(c.data_ultima_alteracao) || parseDateToISO(c.data_criacao_rsc) || new Date().toISOString().slice(0, 10),
      numero_relatorio: cleanStr(c.numero_relatorio, 50, 'RSC'),
    }));

    // 2. Grava no banco atualizando conflitos existentes (mesmo projeto + código) e inserindo os novos
    const saved = unwrap(await importConflitosAction(rows));

    setConflitos((prev) => {
      const map = new Map<string, ConflitoRsc>();
      prev.forEach((c) => map.set(`${c.projeto_id || 'null'}-${c.codigo_conflito}`, c));
      saved.forEach((c) => map.set(`${c.projeto_id || 'null'}-${c.codigo_conflito}`, c));
      return Array.from(map.values()).sort((a, b) => a.codigo_conflito - b.codigo_conflito);
    });

    setActiveTab('dashboard');
  };

  const proximoCodigo =
    conflitos.length > 0 ? Math.max(...conflitos.map((c) => c.codigo_conflito)) + 1 : 1;

  return (
    <main className="min-h-screen bg-neutral-50 dark:bg-brand-bg text-brand dark:text-neutral-100 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Banner de status do banco de dados */}
        <BackendStatusBanner />

        {/* Cabeçalho Principal do Módulo RSC Dinâmico por Projeto */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-neutral-200/80 dark:border-brand-surface">
          <div>
            <div className="flex items-center gap-2 text-brand-accent dark:text-brand-accent-light font-black text-xs uppercase tracking-widest">
              <ShieldAlert className="h-4 w-4" /> Módulo RSC • {brand.name}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-brand dark:text-white mt-1">
              {textoProjetoDinamico}
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              {subtituloProjeto}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsImportModalOpen(true)}
              className="text-xs font-bold gap-1.5 border-brand-accent/40 hover:bg-brand-accent/10 text-brand-accent-hover dark:text-brand-accent-light cursor-pointer"
            >
              <UploadCloud className="h-4 w-4 text-brand-accent" /> Importar PDF RSC
            </Button>

            <Button
              variant="brand-gradient"
              size="sm"
              onClick={handleOpenNew}
              className="text-xs font-bold gap-1.5 shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Novo Conflito RSC
            </Button>
          </div>
        </div>

        {/* BARRA DE SEGMENTAÇÃO DIRETA POR EMPREENDIMENTO (Pills / Seletor Rápido) */}
        <div className="bg-white dark:bg-brand/90 border border-neutral-200/80 dark:border-brand-surface rounded-2xl p-3 sm:p-4 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-extrabold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
              <FolderKanban className="h-3.5 w-3.5 text-brand-accent" /> Segmentação por Empreendimento ({projetosList.length} Projetos Cadastrados)
            </span>
            {selectedProjetos.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedProjetos([])}
                className="text-[11px] font-bold text-brand-accent hover:underline cursor-pointer flex items-center gap-1"
              >
                <span>Mostrar Todos</span>
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {/* Pílula Geral: Todos os Projetos */}
            <button
              type="button"
              onClick={() => setSelectedProjetos([])}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                selectedProjetos.length === 0
                  ? 'bg-brand-accent text-white shadow-md ring-2 ring-brand-accent/30'
                  : 'bg-neutral-100 dark:bg-brand-surface text-neutral-700 dark:text-neutral-300 hover:bg-brand-accent/15 hover:text-brand-accent-hover dark:hover:text-brand-accent-light'
              }`}
            >
              <FolderKanban className="h-3.5 w-3.5 shrink-0" />
              <span>Todos os Projetos</span>
              <span
                className={`px-1.5 py-0.2 rounded-md text-[10.5px] font-black ${
                  selectedProjetos.length === 0
                    ? 'bg-white/20 text-white'
                    : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {conflitos.length}
              </span>
            </button>

            {/* Pílula Individual para cada projeto cadastrado */}
            {projetosList.map((projeto) => {
              const isSelected = selectedProjetos.includes(projeto.id);
              const countForProj = conflitos.filter((c) => c.projeto_id === projeto.id).length;

              return (
                <button
                  key={`proj-pill-${projeto.id}`}
                  type="button"
                  onClick={() => {
                    if (isSelected && selectedProjetos.length === 1) {
                      setSelectedProjetos([]);
                    } else {
                      setSelectedProjetos([projeto.id]);
                    }
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-brand-accent text-white shadow-md ring-2 ring-brand-accent/30'
                      : 'bg-neutral-100 dark:bg-brand-surface text-neutral-700 dark:text-neutral-300 hover:bg-brand-accent/15 hover:text-brand-accent-hover dark:hover:text-brand-accent-light'
                  }`}
                >
                  <Building className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate max-w-[200px]">{projeto.nome}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-md text-[10.5px] font-black ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {countForProj}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Cards de KPIs Principais (Interativos e Clicáveis com Filtro Rápido) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total Conflitos */}
          <div
            onClick={() => handleFilterStatusKpi('all')}
            className={`rounded-2xl border p-5 shadow-2xs cursor-pointer transition-all duration-200 ${
              isTotalKpiActive
                ? 'border-brand-accent bg-white dark:bg-brand ring-2 ring-brand-accent/30 scale-[1.01]'
                : 'border-neutral-200/80 bg-white dark:border-brand-surface dark:bg-brand hover:border-brand-accent/60'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                Total Conflitos RSC
              </span>
              <div className="p-2 rounded-xl bg-neutral-100 dark:bg-brand-surface text-brand-accent">
                <Layers className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-brand dark:text-white">{totalConflitos}</span>
              <span className="text-xs text-neutral-500 dark:text-neutral-400">
                {totalRawCount !== totalConflitos ? `de ${totalRawCount} total` : 'fichas registradas'}
              </span>
            </div>
          </div>

          {/* Aguardando Solução */}
          <div
            onClick={() => handleFilterStatusKpi('aguardando')}
            className={`rounded-2xl border p-5 shadow-2xs cursor-pointer transition-all duration-200 ${
              isAguardandoKpiActive
                ? 'border-amber-500 bg-amber-50/80 dark:bg-amber-950/40 ring-2 ring-amber-500/40 scale-[1.01]'
                : 'border-amber-500/20 bg-amber-50/40 dark:border-amber-900/30 dark:bg-amber-950/20 hover:border-amber-400'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
                Aguardando Solução
              </span>
              <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <Clock className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-amber-900 dark:text-amber-200">{aguardandoSolucao}</span>
              <span className="text-xs text-amber-700/70 dark:text-amber-400/70">pendências abertas</span>
            </div>
          </div>

          {/* Soluções Propostas / Em Análise */}
          <div
            onClick={() => handleFilterStatusKpi('em_andamento')}
            className={`rounded-2xl border p-5 shadow-2xs cursor-pointer transition-all duration-200 ${
              isEmAndamentoKpiActive
                ? 'border-neutral-500 bg-neutral-50/80 dark:bg-neutral-950/40 ring-2 ring-neutral-500/40 scale-[1.01]'
                : 'border-neutral-500/20 bg-neutral-50/40 dark:border-neutral-900/30 dark:bg-neutral-950/20 hover:border-neutral-400'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-800 dark:text-neutral-300 uppercase tracking-wider">
                Soluções / Em Tratativa
              </span>
              <div className="p-2 rounded-xl bg-neutral-500/15 text-neutral-600 dark:text-neutral-400">
                <Sparkles className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-neutral-900 dark:text-neutral-200">{emAndamento}</span>
              <span className="text-xs text-neutral-700/70 dark:text-neutral-400/70">em aprovação</span>
            </div>
          </div>

          {/* Conflitos Normativos (CBMMG / Bombeiros) */}
          <div
            onClick={() => handleFilterStatusKpi('normativos')}
            className={`rounded-2xl border p-5 shadow-2xs cursor-pointer transition-all duration-200 ${
              isNormativosKpiActive
                ? 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/40 ring-2 ring-rose-500/40 scale-[1.01]'
                : 'border-rose-500/20 bg-rose-50/40 dark:border-rose-900/30 dark:bg-rose-950/20 hover:border-rose-400'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-rose-800 dark:text-rose-300 uppercase tracking-wider">
                Conflitos Normativos
              </span>
              <div className="p-2 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <ShieldAlert className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-rose-900 dark:text-rose-200">{conflitosNormativos}</span>
              <span className="text-xs text-rose-700/70 dark:text-rose-400/70">normas / bombeiros</span>
            </div>
          </div>
        </div>

        {/* Abas de Navegação do Módulo RSC */}
        <div className="flex items-center justify-between border-b border-neutral-200 dark:border-brand-surface gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'border-brand-accent text-brand-accent-hover dark:text-brand-accent-light'
                  : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              <LayoutDashboard className="h-4 w-4" /> 1. Dashboard & Gráficos
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('lista')}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                activeTab === 'lista'
                  ? 'border-brand-accent text-brand-accent-hover dark:text-brand-accent-light'
                  : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              <ListFilter className="h-4 w-4" /> 2. Fichas de Conflitos ({filteredConflitos.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('importar')}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                activeTab === 'importar'
                  ? 'border-brand-accent text-brand-accent-hover dark:text-brand-accent-light'
                  : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              <UploadCloud className="h-4 w-4" /> 3. Importador PDF RSC
            </button>
          </div>

          <div className="flex items-center gap-2 pb-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={fetchData}
              disabled={isLoading}
              className="text-xs text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white gap-1.5 h-8 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Atualizar
            </Button>
          </div>
        </div>

        {/* Filtros Globais para o Módulo */}
        <div className="bg-white dark:bg-brand/90 border border-neutral-200/80 dark:border-brand-surface rounded-2xl p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-brand-accent" /> Filtros de Análise RSC
            </span>

            {(selectedProjetos.length > 0 ||
              selectedStatus.length > 0 ||
              selectedTipos.length > 0 ||
              selectedDisciplinas.length > 0 ||
              searchQuery) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedProjetos([]);
                  setSelectedStatus([]);
                  setSelectedTipos([]);
                  setSelectedDisciplinas([]);
                  setSearchQuery('');
                }}
                className="text-xs text-neutral-500 hover:text-rose-600 h-7 cursor-pointer"
              >
                Limpar Filtros
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {/* Busca textual */}
            <div>
              <label className="block text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1 uppercase">
                Busca:
              </label>
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-neutral-400" />
                <Input
                  placeholder="Código, texto ou local..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 h-9 text-xs"
                />
              </div>
            </div>

            {/* Projetos */}
            <div>
              <label className="block text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1 uppercase">
                Projetos:
              </label>
              <MultiSelectFilter
                label="Projetos"
                placeholder="Todos"
                options={projetosList.map((p) => ({ value: p.id, label: p.nome }))}
                selectedValues={selectedProjetos}
                onChange={setSelectedProjetos}
                variant="brand"
                searchable
              />
            </div>

            {/* Status RSC */}
            <div>
              <label className="block text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1 uppercase">
                Status RSC:
              </label>
              <MultiSelectFilter
                label="Status"
                placeholder="Todos"
                options={STATUS_RSC_OPCOES.map((s) => ({ value: s, label: s }))}
                selectedValues={selectedStatus}
                onChange={setSelectedStatus}
                variant="amber"
                searchable
              />
            </div>

            {/* Disciplinas */}
            <div>
              <label className="block text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1 uppercase">
                Disciplinas:
              </label>
              <MultiSelectFilter
                label="Disciplina"
                placeholder="Todas"
                options={disciplinasOpcoes}
                selectedValues={selectedDisciplinas}
                onChange={setSelectedDisciplinas}
                variant="default"
                searchable
              />
            </div>

            {/* Tipo de Conflito */}
            <div>
              <label className="block text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1 uppercase">
                Tipo Conflito:
              </label>
              <MultiSelectFilter
                label="Tipo"
                placeholder="Todos"
                options={TIPOS_CONFLITO_RSC_OPCOES.map((t) => ({ value: t, label: t }))}
                selectedValues={selectedTipos}
                onChange={setSelectedTipos}
                variant="emerald"
                searchable
              />
            </div>
          </div>

          {/* Chips de Filtros Ativos (Removíveis com 1 clique) */}
          {(selectedProjetos.length > 0 ||
            selectedStatus.length > 0 ||
            selectedTipos.length > 0 ||
            selectedDisciplinas.length > 0 ||
            searchQuery) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-neutral-100 dark:border-brand-surface text-xs">
              <span className="text-[11px] font-bold text-neutral-400 mr-1">Filtros ativos:</span>

              {searchQuery && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-brand-surface text-brand dark:text-neutral-200 text-[11px] font-medium border border-neutral-200 dark:border-neutral-700">
                  Busca: &quot;{searchQuery}&quot;
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="hover:text-rose-500 cursor-pointer ml-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {selectedProjetos.map((projId) => {
                const name = projetosList.find((p) => p.id === projId)?.nome || projId;
                return (
                  <span
                    key={`chip-rsc-proj-${projId}`}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-brand-accent/15 text-brand-accent-hover dark:text-brand-accent-light text-[11px] font-bold border border-brand-accent/30"
                  >
                    <FolderKanban className="h-3 w-3" />
                    Proj: {name}
                    <button
                      type="button"
                      onClick={() => setSelectedProjetos(selectedProjetos.filter((id) => id !== projId))}
                      className="hover:text-rose-500 cursor-pointer ml-0.5"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}

              {selectedStatus.map((st) => (
                <span
                  key={`chip-rsc-st-${st}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-[11px] font-bold border border-amber-300 dark:border-amber-800"
                >
                  Status: {st}
                  <button
                    type="button"
                    onClick={() => setSelectedStatus(selectedStatus.filter((s) => s !== st))}
                    className="hover:text-rose-500 cursor-pointer ml-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}

              {selectedTipos.map((tp) => (
                <span
                  key={`chip-rsc-tp-${tp}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 text-[11px] font-bold border border-rose-300 dark:border-rose-800"
                >
                  Tipo: {tp}
                  <button
                    type="button"
                    onClick={() => setSelectedTipos(selectedTipos.filter((t) => t !== tp))}
                    className="hover:text-rose-500 cursor-pointer ml-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}

              {selectedDisciplinas.map((disc) => (
                <span
                  key={`chip-rsc-disc-${disc}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-neutral-50 dark:bg-brand-accent/15 text-brand-accent-hover dark:text-brand-accent-light text-[11px] font-bold border border-brand-accent/30"
                >
                  Disc: {disc}
                  <button
                    type="button"
                    onClick={() => setSelectedDisciplinas(selectedDisciplinas.filter((d) => d !== disc))}
                    className="hover:text-rose-500 cursor-pointer ml-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* CONTEÚDO DAS ABAS */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-brand-accent" />
            <p className="text-xs text-neutral-500 font-medium">Carregando dados do RSC...</p>
          </div>
        ) : (
          <>
            {/* ABA 1: DASHBOARD & GRÁFICOS */}
            {activeTab === 'dashboard' && (
              <RscDashboardCharts conflitos={filteredConflitos} />
            )}

            {/* ABA 2: LISTA / CARDS DE CONFLITOS */}
            {activeTab === 'lista' && (
              <div className="space-y-4">
                {filteredConflitos.length === 0 ? (
                  <div className="p-12 text-center bg-white dark:bg-brand/80 rounded-2xl border border-dashed border-neutral-300 dark:border-brand-surface space-y-4">
                    <div className="p-4 rounded-full bg-neutral-50 dark:bg-brand-accent/20 text-brand-accent w-14 h-14 mx-auto flex items-center justify-center">
                      <Sparkles className="h-7 w-7" />
                    </div>
                    <div>
                      <p className="text-base font-bold text-brand dark:text-white">
                        Nenhum conflito encontrado para &ldquo;{textoProjetoDinamico}&rdquo;.
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-md mx-auto">
                        Tente limpar os filtros, selecionar outro empreendimento ou importe um novo relatório PDF RSC.
                      </p>
                    </div>
                    <div className="flex items-center justify-center gap-3 pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedProjetos([]);
                          setSelectedStatus([]);
                          setSelectedTipos([]);
                          setSelectedDisciplinas([]);
                          setSearchQuery('');
                        }}
                        className="text-xs font-semibold cursor-pointer"
                      >
                        Limpar Filtros
                      </Button>
                      <Button
                        variant="brand-gradient"
                        size="sm"
                        onClick={handleOpenNew}
                        className="text-xs font-bold gap-1.5 cursor-pointer shadow-sm"
                      >
                        <Plus className="h-4 w-4" /> Cadastrar Conflito
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredConflitos.map((conflito) => (
                      <RscConflictCard
                        key={conflito.id}
                        conflito={conflito}
                        projectName={projetosList.find((p) => p.id === conflito.projeto_id)?.nome}
                        onViewDetails={handleOpenDetail}
                        onEdit={handleOpenEdit}
                        onDelete={handleDelete}
                        onQuickStatusChange={(id, st) =>
                          handleUpdateStatus(id, st).catch((err) => alert(`Não foi possível alterar o status: ${err.message}`))
                        }
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ABA 3: ÁREA DEDICADA DE IMPORTAÇÃO */}
            {activeTab === 'importar' && (
              <div className="max-w-2xl mx-auto p-8 rounded-3xl bg-white dark:bg-brand border border-neutral-200/90 dark:border-brand-surface shadow-sm text-center space-y-6">
                <div className="p-4 rounded-2xl bg-brand-accent/10 text-brand-accent w-16 h-16 mx-auto flex items-center justify-center shadow-xs">
                  <UploadCloud className="h-8 w-8" />
                </div>

                <div className="space-y-2">
                  <h3 className="text-xl font-black text-brand dark:text-white">
                    Importação de Relatórios de Compatibilização (PDF RSC)
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mx-auto leading-relaxed">
                    Você pode importar arquivos como <code className="font-mono text-brand-accent font-bold">RSC_CLIENTE_EMPREENDIMENTO_20260101.pdf</code>. O sistema realiza a leitura automatizada de todas as pranchas, vincula ao projeto correspondente cadastrado na plataforma, identifica os conflitos normativos, pavimentos, disciplinas e armazena neste módulo dedicado.
                  </p>
                </div>

                <Button
                  variant="brand-gradient"
                  size="lg"
                  onClick={() => setIsImportModalOpen(true)}
                  className="font-bold gap-2 text-sm shadow-md cursor-pointer"
                >
                  <UploadCloud className="h-4 w-4" /> Abrir Importador de PDF
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modais do Módulo */}
      <RscConflictDetailModal
        conflito={selectedConflitoDetail}
        projectName={selectedConflitoDetail?.projeto_id ? projetosList.find((p) => p.id === selectedConflitoDetail.projeto_id)?.nome : undefined}
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setSelectedConflitoDetail(null);
        }}
        onUpdateStatus={handleUpdateStatus}
      />

      <RscConflictFormModal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setConflitoParaEditar(null);
        }}
        conflitoParaEditar={conflitoParaEditar}
        projetos={projetosList}
        defaultProjetoId={selectedProjetos.length === 1 ? selectedProjetos[0] : undefined}
        proximoCodigo={proximoCodigo}
        onSave={handleSaveConflito}
      />

      <RscImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        projetos={projetosList}
        defaultProjetoId={selectedProjetos.length === 1 ? selectedProjetos[0] : undefined}
        conflitosExistentes={conflitos}
        onImportSuccess={handleImportSuccess}
      />
    </main>
  );
}
