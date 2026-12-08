"use client";

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Loader2, Plus, Sparkles, CheckCircle2 } from 'lucide-react';
import { Apontamento, NovoApontamento, Projeto, getDisciplinasDestino } from '@/types/apontamento';
import { unwrap } from '@/lib/backend/action-result';
import {
  loadApontamentosAction,
  createApontamentoAction,
  updateApontamentoAction,
  deleteApontamentoAction,
} from '@/lib/actions/apontamentos';
import { BackendStatusBanner } from '@/components/apontamentos/BackendStatusBanner';
import { ApontamentosHeader } from '@/components/apontamentos/ApontamentosHeader';
import { ApontamentosFilters } from '@/components/apontamentos/ApontamentosFilters';
import { ApontamentoCard } from '@/components/apontamentos/ApontamentoCard';
import { ApontamentoFormModal } from '@/components/apontamentos/ApontamentoFormModal';
import { ApontamentoDetailModal } from '@/components/apontamentos/ApontamentoDetailModal';
import { ImageLightboxModal } from '@/components/apontamentos/ImageLightboxModal';
import { Button } from '@/components/ui/button';
import { SortCriteria, sortApontamentos } from '@/lib/sorting';
import { matchesDateRange } from '@/lib/utils';

export default function HomePage() {
  const [apontamentos, setApontamentos] = useState<Apontamento[]>([]);
  const [projetosList, setProjetosList] = useState<Projeto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingApontamento, setEditingApontamento] = useState<Apontamento | null>(null);
  const [selectedApontamento, setSelectedApontamento] = useState<Apontamento | null>(null);

  // Estado para Visualização Ampliada da Foto em Lightbox (Pop-up)
  const [lightboxData, setLightboxData] = useState<{
    images: string[];
    initialIndex: number;
    title: string;
    subtitle?: string;
    apontamento?: Apontamento;
  } | null>(null);

  // Mensagem Toast Interativa
  const [toastMessage, setToastMessage] = useState<string>('');

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  // Filtros com suporte a multi-seleção, período de datas e ordenação
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string[]>([]);
  const [selectedPrioridades, setSelectedPrioridades] = useState<string[]>([]);
  const [selectedDisciplinasOrigem, setSelectedDisciplinasOrigem] = useState<string[]>([]);
  const [selectedDisciplinasDestino, setSelectedDisciplinasDestino] = useState<string[]>([]);
  const [selectedTiposConflito, setSelectedTiposConflito] = useState<string[]>([]);
  const [selectedProjetos, setSelectedProjetos] = useState<string[]>([]);
  const [dataInicio, setDataInicio] = useState<string>('');
  const [dataFim, setDataFim] = useState<string>('');
  const [sortCriteria, setSortCriteria] = useState<SortCriteria>('data_desc');

  // Carregar Apontamentos e Projetos do servidor
  const fetchApontamentos = useCallback(async () => {
    setIsLoading(true);
    try {
      const { projetos, apontamentos: lista } = unwrap(await loadApontamentosAction());
      setProjetosList(projetos);
      setApontamentos(lista);
    } catch (err) {
      console.error('Erro ao buscar apontamentos:', err);
      triggerToast('Não foi possível carregar os apontamentos do banco de dados.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApontamentos();
  }, [fetchApontamentos]);

  // Handler: Abertura do Modal de Criação ou Edição
  const handleOpenNewModal = () => {
    setEditingApontamento(null);
    setIsFormOpen(true);
  };

  const handleOpenEditModal = (apontamento: Apontamento) => {
    setEditingApontamento(apontamento);
    setIsFormOpen(true);
  };

  // Handler: Inserir novo Apontamento
  const handleCreateApontamento = async (novoData: NovoApontamento) => {
    const { item, usedFallback } = unwrap(await createApontamentoAction(novoData));
    setApontamentos((prev) => [item, ...prev]);
    triggerToast(
      usedFallback
        ? 'Apontamento salvo! Atualize o schema do banco para habilitar Pavimento e Localização.'
        : 'Apontamento registrado com sucesso! ✨'
    );
  };

  // Handler: Atualizar Apontamento existente
  const handleUpdateApontamento = async (id: string, updatedData: NovoApontamento) => {
    const { item, usedFallback } = unwrap(await updateApontamentoAction(id, updatedData));
    if (!item) throw new Error('Apontamento não encontrado.');

    setApontamentos((prev) => prev.map((a) => (a.id === id ? item : a)));
    if (selectedApontamento?.id === id) {
      setSelectedApontamento(item);
    }
    triggerToast(
      usedFallback
        ? 'Apontamento atualizado! Atualize o schema do banco para persistir Pavimento e Localização.'
        : 'Apontamento atualizado com sucesso! ✏️'
    );
  };

  // Handler: Alterar Status
  const handleToggleStatus = async (apontamento: Apontamento) => {
    const novoStatus = apontamento.status === 'Aberto' ? 'Resolvido' : 'Aberto';

    setApontamentos((prev) =>
      prev.map((item) =>
        item.id === apontamento.id ? { ...item, status: novoStatus } : item
      )
    );

    triggerToast(`Status alterado para "${novoStatus}"!`);

    const result = await updateApontamentoAction(apontamento.id, { status: novoStatus });
    if (!result.ok) {
      console.error('Erro ao atualizar status:', result.error);
      fetchApontamentos();
    }
  };

  // Handler: Atualizar Solução Proposta (Texto e Imagens)
  const handleUpdateSolucao = (
    id: string,
    solucaoTexto: string,
    urlImagemSolucao?: string | null,
    imagensSolucao?: string[] | null
  ) => {
    setApontamentos((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              solucao: solucaoTexto,
              url_imagem_solucao: urlImagemSolucao !== undefined ? urlImagemSolucao : item.url_imagem_solucao,
              imagens_solucao: imagensSolucao !== undefined ? imagensSolucao : item.imagens_solucao,
            }
          : item
      )
    );
    triggerToast('Solução proposta e galeria de fotos atualizadas! 💡');
  };

  // Handler: Excluir Apontamento
  const handleDeleteApontamento = async (id: string) => {
    setApontamentos((prev) => prev.filter((item) => item.id !== id));
    triggerToast('Apontamento removido.');

    const result = await deleteApontamentoAction(id);
    if (!result.ok) {
      console.error('Erro ao excluir apontamento:', result.error);
      fetchApontamentos();
    }
  };

  // Filtragem dinâmica e reativa dos itens exibidos com suporte a multi-seleção e ordenação
  const filteredApontamentos = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    const filtered = apontamentos.filter((item) => {
      const destinos = getDisciplinasDestino(item);

      // 1. Busca textual resiliente (título, descrição, projeto, disciplinas ou tipo de conflito)
      const matchesSearch =
        !term ||
        (Boolean(item.titulo) && item.titulo.toLowerCase().includes(term)) ||
        (Boolean(item.descricao) && item.descricao.toLowerCase().includes(term)) ||
        (Boolean(item.projetos?.nome) && item.projetos!.nome.toLowerCase().includes(term)) ||
        (Boolean(item.disciplina_origem) && item.disciplina_origem.toLowerCase().includes(term)) ||
        destinos.some((d) => d.toLowerCase().includes(term)) ||
        (Boolean(item.tipo_conflito) && item.tipo_conflito!.toLowerCase().includes(term));

      // 2. Filtro de Status (multi-seleção)
      const matchesStatus =
        selectedStatus.length === 0 || selectedStatus.includes(item.status);

      // 3. Filtro de Prioridade (multi-seleção)
      const matchesPrioridade =
        selectedPrioridades.length === 0 || selectedPrioridades.includes(item.prioridade);

      // 4. Filtros de Disciplinas (Origem e Destino com suporte a multi-seleção por interseção)
      const matchesOrigem =
        selectedDisciplinasOrigem.length === 0 ||
        selectedDisciplinasOrigem.includes(item.disciplina_origem);

      const matchesDestino =
        selectedDisciplinasDestino.length === 0 ||
        destinos.some((d) => selectedDisciplinasDestino.includes(d));

      // 5. Filtro de Tipo de Conflito (multi-seleção)
      const itemTipo = item.tipo_conflito || 'Conflito Físico';
      const matchesTipoConflito =
        selectedTiposConflito.length === 0 || selectedTiposConflito.includes(itemTipo);

      // 6. Filtro de Projeto (multi-seleção)
      const matchesProjeto =
        selectedProjetos.length === 0 ||
        (Boolean(item.projeto_id) && selectedProjetos.includes(item.projeto_id!));

      // 7. Filtro de Período / Data de Criação
      const matchesData = matchesDateRange(item.created_at, dataInicio, dataFim);

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPrioridade &&
        matchesOrigem &&
        matchesDestino &&
        matchesTipoConflito &&
        matchesProjeto &&
        matchesData
      );
    });

    return sortApontamentos(filtered, sortCriteria);
  }, [
    apontamentos,
    searchTerm,
    selectedStatus,
    selectedPrioridades,
    selectedDisciplinasOrigem,
    selectedDisciplinasDestino,
    selectedTiposConflito,
    selectedProjetos,
    dataInicio,
    dataFim,
    sortCriteria,
  ]);

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedStatus([]);
    setSelectedPrioridades([]);
    setSelectedDisciplinasOrigem([]);
    setSelectedDisciplinasDestino([]);
    setSelectedTiposConflito([]);
    setSelectedProjetos([]);
    setDataInicio('');
    setDataFim('');
  };

  return (
    <main className="min-h-screen bg-neutral-50 dark:bg-brand-bg text-brand dark:text-neutral-100 py-8 px-4 sm:px-6 lg:px-8 transition-colors duration-300">
      {/* Notification Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-brand text-white dark:bg-white dark:text-brand px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 text-xs font-bold animate-in fade-in-0 slide-in-from-bottom-4 duration-300 border border-brand-accent/30 shadow-brand-accent/20">
          <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="max-w-7xl mx-auto space-y-8">
        {/* Banner de status do banco de dados */}
        <BackendStatusBanner />

        {/* Cabeçalho da Aplicação e Métricas Dinâmicas com Nome do Projeto */}
        <ApontamentosHeader
          apontamentos={filteredApontamentos}
          totalRawCount={apontamentos.length}
          selectedStatus={selectedStatus.length === 1 ? selectedStatus[0] : selectedStatus.length > 1 ? 'Multi' : 'Todos'}
          selectedPrioridade={selectedPrioridades.length === 1 ? selectedPrioridades[0] : selectedPrioridades.length > 1 ? 'Multi' : 'Todas'}
          selectedProjetos={selectedProjetos}
          projetosList={projetosList}
          onOpenNewModal={handleOpenNewModal}
          onFilterStatus={(status) => setSelectedStatus(status === 'Todos' ? [] : [status])}
          onFilterPrioridade={(prio) => setSelectedPrioridades(prio === 'Todas' ? [] : [prio])}
        />

        {/* Filtros com Suporte a Múltiplas Seleções Simultâneas, Data e Ordenação */}
        <ApontamentosFilters
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          selectedStatus={selectedStatus}
          onStatusChange={setSelectedStatus}
          selectedPrioridades={selectedPrioridades}
          onPrioridadesChange={setSelectedPrioridades}
          selectedDisciplinasOrigem={selectedDisciplinasOrigem}
          onDisciplinasOrigemChange={setSelectedDisciplinasOrigem}
          selectedDisciplinasDestino={selectedDisciplinasDestino}
          onDisciplinasDestinoChange={setSelectedDisciplinasDestino}
          selectedTiposConflito={selectedTiposConflito}
          onTiposConflitoChange={setSelectedTiposConflito}
          selectedProjetos={selectedProjetos}
          onProjetosChange={setSelectedProjetos}
          dataInicio={dataInicio}
          dataFim={dataFim}
          onDateRangeChange={(inicio, fim) => {
            setDataInicio(inicio);
            setDataFim(fim);
          }}
          projetosList={projetosList}
          onResetFilters={resetFilters}
          sortCriteria={sortCriteria}
          onSortCriteriaChange={setSortCriteria}
        />

        {/* Lista de Apontamentos em Grade de 2 Colunas */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-brand-accent" />
            <p className="text-xs text-neutral-500 font-medium">Carregando apontamentos...</p>
          </div>
        ) : filteredApontamentos.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredApontamentos.map((item) => (
              <ApontamentoCard
                key={item.id}
                apontamento={item}
                onView={(apontamento) => setSelectedApontamento(apontamento)}
                onPreviewImage={(apt, idx = 0) => {
                  const imgs =
                    apt.imagens_apontamento && apt.imagens_apontamento.length > 0
                      ? apt.imagens_apontamento
                      : apt.url_imagem
                      ? [apt.url_imagem]
                      : [];
                  if (imgs.length > 0) {
                    setLightboxData({
                      images: imgs,
                      initialIndex: idx,
                      title: apt.titulo,
                      subtitle:
                        apt.projetos?.nome ||
                        [apt.disciplina_origem, getDisciplinasDestino(apt).join(', ')].filter(Boolean).join(' → '),
                      apontamento: apt,
                    });
                  }
                }}
                onEdit={handleOpenEditModal}
                onToggleStatus={handleToggleStatus}
                onDelete={handleDeleteApontamento}
              />
            ))}
          </div>
        ) : (
          /* Estado Vazio */
          <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-brand-surface bg-white/50 dark:bg-brand/40 p-12 text-center flex flex-col items-center justify-center gap-4">
            <div className="p-4 rounded-full bg-neutral-50 dark:bg-brand-accent/20 text-brand-accent">
              <Sparkles className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-brand dark:text-white">
                Nenhum apontamento encontrado
              </h3>
              <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 max-w-md mt-1">
                {apontamentos.length === 0
                  ? 'Nenhum registro cadastrado ainda. Clique no botão abaixo para adicionar o primeiro apontamento.'
                  : 'Nenhum resultado corresponde aos filtros selecionados. Tente ajustar a busca ou limpar os filtros.'}
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              {apontamentos.length > 0 && (
                <Button variant="outline" size="sm" onClick={resetFilters} className="text-xs font-semibold">
                  Limpar Filtros
                </Button>
              )}
              <Button variant="brand" size="sm" onClick={handleOpenNewModal} className="text-xs gap-1.5 font-bold cursor-pointer">
                <Plus className="h-4 w-4" /> Cadastrar Apontamento
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Formulário de Cadastro e Edição */}
      <ApontamentoFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingApontamento(null);
        }}
        onSubmit={handleCreateApontamento}
        apontamentoToEdit={editingApontamento}
        onUpdate={handleUpdateApontamento}
      />

      {/* Modal de Detalhes do Apontamento */}
      <ApontamentoDetailModal
        apontamento={selectedApontamento}
        isOpen={Boolean(selectedApontamento)}
        onClose={() => setSelectedApontamento(null)}
        onEdit={handleOpenEditModal}
        onToggleStatus={handleToggleStatus}
        onDelete={handleDeleteApontamento}
        onUpdateSolucao={handleUpdateSolucao}
      />

      {/* Pop-up de Imagem Ampliada (Lightbox) */}
      <ImageLightboxModal
        isOpen={Boolean(lightboxData)}
        onClose={() => setLightboxData(null)}
        images={lightboxData?.images || []}
        initialIndex={lightboxData?.initialIndex || 0}
        title={lightboxData?.title || ''}
        subtitle={lightboxData?.subtitle}
        onViewDetails={
          lightboxData?.apontamento
            ? () => {
                const apt = lightboxData.apontamento!;
                setLightboxData(null);
                setSelectedApontamento(apt);
              }
            : undefined
        }
      />
    </main>
  );
}
