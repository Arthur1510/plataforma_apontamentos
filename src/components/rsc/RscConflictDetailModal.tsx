"use client";

import React, { useState, useRef, useEffect } from 'react';
import { ConflitoRsc, StatusConflitoRsc, STATUS_RSC_OPCOES } from '@/types/rsc';
import { RscStatusBadge } from '@/components/rsc/RscStatusBadge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { SelectNative } from '@/components/ui/select-native';
import { Textarea } from '@/components/ui/textarea';
import {
  Building,
  Layers,
  MapPin,
  Calendar,
  FileText,
  Save,
  Sparkles,
  FolderKanban,
  Images,
  Image as ImageIcon,
  ExternalLink,
  Upload,
  Trash2,
  ClipboardCheck,
  Maximize2,
} from 'lucide-react';
import { formatDateBR, normalizeTipoConflitoRsc, cleanDescriptionText } from '@/lib/rsc-utils';
import { uploadImage } from '@/lib/api/upload';
import { compressImage } from '@/lib/image-compression';
import { ImageLightboxModal } from '@/components/apontamentos/ImageLightboxModal';

interface RscConflictDetailModalProps {
  conflito: ConflitoRsc | null;
  projectName?: string;
  isOpen: boolean;
  onClose: () => void;
  onUpdateStatus?: (id: string, newStatus: StatusConflitoRsc, solucao?: string, url_imagem?: string | null) => Promise<void> | void;
}

export function RscConflictDetailModal({
  conflito,
  projectName,
  isOpen,
  onClose,
  onUpdateStatus,
}: RscConflictDetailModalProps) {
  const [selectedStatus, setSelectedStatus] = useState<StatusConflitoRsc>(
    conflito?.status_rsc || 'Aguardando Solução'
  );
  const [solucaoText, setSolucaoText] = useState(conflito?.solucao || '');
  const [currentImageUrl, setCurrentImageUrl] = useState<string | null>(null);
  const [newImageFile, setNewImageFile] = useState<File | null>(null);
  const [pasteSuccessMsg, setPasteSuccessMsg] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sincronizar estado local quando abrir com novo conflito
  useEffect(() => {
    if (conflito) {
      setSelectedStatus(conflito.status_rsc);
      setSolucaoText(conflito.solucao || '');
      setCurrentImageUrl(conflito.url_imagem || (conflito.imagens && conflito.imagens[0]) || null);
      setNewImageFile(null);
      setPasteSuccessMsg('');
    }
  }, [conflito, isOpen]);

  // Listener para colar foto com Ctrl+V dentro do modal
  useEffect(() => {
    if (!isOpen) return;

    const handlePaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            const optimized = await compressImage(file);
            const previewUrl = URL.createObjectURL(optimized);
            setNewImageFile(optimized);
            setCurrentImageUrl(previewUrl);
            setPasteSuccessMsg('Foto colada via Ctrl+V!');
            setTimeout(() => setPasteSuccessMsg(''), 3500);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isOpen]);

  if (!conflito) return null;

  const nomeProjeto = conflito.projetos?.nome || projectName || 'Projeto Não Vinculado';

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const optimized = await compressImage(file);
      const previewUrl = URL.createObjectURL(optimized);
      setNewImageFile(optimized);
      setCurrentImageUrl(previewUrl);
    } catch (err) {
      console.error('Erro ao processar imagem:', err);
    }
  };

  const handleRemoveImage = () => {
    setCurrentImageUrl(null);
    setNewImageFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSave = async () => {
    if (!onUpdateStatus) return;
    try {
      setIsSaving(true);
      let finalUrl = currentImageUrl;

      if (newImageFile) {
        try {
          const uploaded = await uploadImage(newImageFile);
          if (uploaded) finalUrl = uploaded;
        } catch (upErr) {
          console.warn('Upload de imagem falhou, mantendo dados:', upErr);
        }
      }

      await onUpdateStatus(conflito.id, selectedStatus, solucaoText, finalUrl);
      onClose();
    } catch (err) {
      console.error('Erro ao salvar atualização do conflito RSC:', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-6">
        <DialogHeader className="border-b border-neutral-200 dark:border-brand-surface pb-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="px-3 py-1 rounded-xl bg-brand text-white font-mono font-black text-sm border border-brand-accent/40">
                Conflito #{conflito.codigo_conflito}
              </span>
              <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-brand-accent/15 text-brand-accent-hover dark:text-brand-accent-light border border-brand-accent/30 uppercase">
                {normalizeTipoConflitoRsc(conflito.tipo_conflito)}
              </span>
            </div>

            <RscStatusBadge status={selectedStatus} />
          </div>

          <DialogTitle className="text-xl font-black text-brand dark:text-white pt-1">
            Ficha de Compatibilização Técnica RSC
          </DialogTitle>
          <DialogDescription className="text-xs text-neutral-500 dark:text-neutral-400">
            Relatório de Origem: {conflito.numero_relatorio || 'RSC Oficial'} • Empreendimento:{' '}
            <span className="font-bold text-brand-accent dark:text-brand-accent-light">{nomeProjeto}</span>
          </DialogDescription>
        </DialogHeader>

        {/* Quadro de Metadados Técnicos do PDF */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-neutral-50 dark:bg-brand-bg p-4 rounded-2xl border border-neutral-200/80 dark:border-brand-surface text-xs">
          <div>
            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">
              Empreendimento
            </span>
            <span className="font-extrabold text-brand-accent dark:text-brand-accent-light text-sm block mt-0.5 truncate flex items-center gap-1" title={nomeProjeto}>
              <FolderKanban className="h-3.5 w-3.5 shrink-0 text-brand-accent" />
              <span className="truncate">{nomeProjeto}</span>
            </span>
          </div>

          <div>
            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">
              Disciplina Principal
            </span>
            <span className="font-extrabold text-neutral-800 dark:text-neutral-100 text-sm block mt-0.5 truncate">
              {conflito.disciplina_principal}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">
              Disciplinas Envolvidas
            </span>
            <div className="flex flex-wrap gap-1 mt-0.5">
              {conflito.disciplinas_envolvidas && conflito.disciplinas_envolvidas.length > 0 ? (
                conflito.disciplinas_envolvidas.map((disc, idx) => (
                  <span
                    key={`modal-disc-${idx}`}
                    className="font-bold text-neutral-700 dark:text-neutral-200 text-xs"
                  >
                    {disc}
                  </span>
                ))
              ) : (
                <span className="text-neutral-400 text-xs">-</span>
              )}
            </div>
          </div>

          <div>
            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">
              Edificação & Local
            </span>
            <span className="font-bold text-neutral-700 dark:text-neutral-200 text-xs block mt-0.5 truncate">
              {conflito.edificacao} • {conflito.localizacao || conflito.local_edificacao || 'Geral'}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">
              Data de Criação
            </span>
            <span className="font-bold text-neutral-700 dark:text-neutral-200 text-xs block mt-0.5 flex items-center gap-1">
              <Calendar className="h-3 w-3 text-neutral-400" />
              {conflito.data_criacao_rsc ? formatDateBR(conflito.data_criacao_rsc) : new Date(conflito.created_at).toLocaleDateString('pt-BR')}
            </span>
          </div>
        </div>

        {/* Pavimentos Afetados */}
        {conflito.pavimentos && conflito.pavimentos.length > 0 && (
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-amber-500" /> Pavimentos Afetados:
            </label>
            <div className="flex flex-wrap gap-1.5">
              {conflito.pavimentos.map((pav, idx) => (
                <span
                  key={`detail-pav-${idx}`}
                  className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-900/50 text-xs font-bold"
                >
                  {pav}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Descrição Detalhada do Relatório RSC */}
        <div className="space-y-2">
          <label className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-brand-accent" /> Parecer Técnico & Descrição do Conflito:
          </label>
          <div className="p-4 rounded-2xl bg-white dark:bg-brand border border-neutral-200 dark:border-brand-surface text-xs sm:text-sm leading-relaxed text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap font-sans">
            {cleanDescriptionText(conflito.descricao)}
          </div>
        </div>

        {/* QUADRO DEDICADO DE FOTO TÉCNICA RSC */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-neutral-700 dark:text-neutral-200 uppercase tracking-wider flex items-center gap-1.5">
              <Images className="h-3.5 w-3.5 text-brand-accent dark:text-brand-accent-light" />
              Foto Técnica do Conflito RSC
            </span>
            <div className="flex items-center gap-2">
              {currentImageUrl && (
                <button
                  type="button"
                  onClick={() => setIsLightboxOpen(true)}
                  className="text-[11px] text-brand-accent dark:text-brand-accent-light hover:underline flex items-center gap-1 font-bold cursor-pointer"
                  title="Ampliar foto técnica em pop-up (Lightbox)"
                >
                  <Maximize2 className="h-3 w-3" /> Ampliar foto
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileSelect}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[11px] text-neutral-500 hover:text-brand-accent font-bold flex items-center gap-1 cursor-pointer"
              >
                <Upload className="h-3 w-3" /> {currentImageUrl ? 'Alterar foto' : 'Anexar foto'}
              </button>
            </div>
          </div>

          {pasteSuccessMsg && (
            <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5">
              <ClipboardCheck className="h-3.5 w-3.5" />
              <span>{pasteSuccessMsg}</span>
            </div>
          )}

          {currentImageUrl ? (
            <div 
              onClick={() => setIsLightboxOpen(true)}
              className="relative rounded-2xl border border-neutral-200 dark:border-brand-surface overflow-hidden bg-brand-bg flex items-center justify-center p-2 group shadow-inner cursor-zoom-in"
              title="Clique para ampliar a foto técnica"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={currentImageUrl}
                alt={`Foto técnica #${conflito.codigo_conflito}`}
                className="max-h-96 w-auto object-contain rounded-xl group-hover:scale-[1.02] transition-transform duration-300"
              />
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/25 pointer-events-none">
                <span className="px-3 py-1.5 rounded-full bg-brand/90 border border-brand-accent/60 text-brand-accent-light text-xs font-bold flex items-center gap-1.5 shadow-xl backdrop-blur-xs">
                  <Maximize2 className="h-3.5 w-3.5" /> Clique para ampliar
                </span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemoveImage();
                }}
                className="absolute top-3 right-3 p-2 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white shadow-md transition-all cursor-pointer opacity-0 group-hover:opacity-100 z-10"
                title="Remover foto técnica"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="p-6 rounded-2xl border-2 border-dashed border-neutral-200 dark:border-brand-surface hover:border-brand-accent bg-neutral-50/50 dark:bg-brand-bg/60 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2 group"
            >
              <div className="p-3 rounded-2xl bg-white dark:bg-brand text-neutral-400 group-hover:text-brand-accent group-hover:scale-110 transition-all shadow-xs border border-neutral-200/60 dark:border-brand-surface">
                <ImageIcon className="h-6 w-6" />
              </div>
              <p className="text-xs font-bold text-neutral-700 dark:text-neutral-200">
                Nenhuma foto técnica anexada
              </p>
              <p className="text-[11px] text-neutral-400">
                Clique para selecionar um arquivo ou cole diretamente usando <strong className="text-brand-accent">Ctrl + V</strong>
              </p>
            </div>
          )}
        </div>

        {/* Gestão de Solução & Alteração de Status */}
        <div className="p-4 rounded-2xl bg-brand-accent/5 dark:bg-brand-accent/10 border border-brand-accent/20 space-y-4">
          <div className="flex items-center gap-2 text-xs font-black text-brand dark:text-white uppercase tracking-wider">
            <Sparkles className="h-4 w-4 text-brand-accent" /> Encaminhamento & Resolução
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="modal-status-select" className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-300 mb-1 uppercase tracking-wider">
                Atualizar Status RSC:
              </label>
              <SelectNative
                id="modal-status-select"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as StatusConflitoRsc)}
                className="h-10 text-xs font-bold rounded-xl bg-white dark:bg-brand border-brand-accent/40"
              >
                {STATUS_RSC_OPCOES.map((st) => (
                  <option key={`opt-st-${st}`} value={st}>
                    {st}
                  </option>
                ))}
              </SelectNative>
            </div>

            <div>
              <label htmlFor="modal-solucao-textarea" className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-300 mb-1 uppercase tracking-wider">
                Diretriz de Solução / Resposta:
              </label>
              <Textarea
                id="modal-solucao-textarea"
                placeholder="Insira a diretriz da construtora ou resposta técnica para este conflito..."
                value={solucaoText}
                onChange={(e) => setSolucaoText(e.target.value)}
                className="text-xs h-20 bg-white dark:bg-brand"
              />
            </div>
          </div>
        </div>

        <DialogFooter className="flex items-center justify-between border-t border-neutral-200 dark:border-brand-surface pt-4">
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
            Fechar
          </Button>

          {onUpdateStatus && (
            <Button
              variant="brand-gradient"
              size="sm"
              onClick={handleSave}
              disabled={isSaving}
              className="text-xs font-bold gap-2"
            >
              <Save className="h-3.5 w-3.5" /> {isSaving ? 'Salvando...' : 'Salvar Alterações'}
            </Button>
          )}
        </DialogFooter>

        {currentImageUrl && (
          <ImageLightboxModal
            isOpen={isLightboxOpen}
            onClose={() => setIsLightboxOpen(false)}
            images={[currentImageUrl]}
            title={`Conflito #${conflito?.codigo_conflito}`}
            subtitle={projectName}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
