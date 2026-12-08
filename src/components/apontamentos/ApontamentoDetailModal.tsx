"use client";

import React, { useState, useEffect, useRef } from 'react';
import { Calendar, ArrowRight, CheckCircle2, AlertCircle, Trash2, ExternalLink, ShieldAlert, Lightbulb, Save, Upload, X, Images, ClipboardCheck, Pencil, Layers, MapPin, FolderKanban, RotateCw, Maximize2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Apontamento, getDisciplinasDestino } from '@/types/apontamento';
import { formatDate } from '@/lib/utils';
import { uploadImage } from '@/lib/api/upload';
import { unwrap } from '@/lib/backend/action-result';
import { updateApontamentoAction } from '@/lib/actions/apontamentos';
import { compressImage, formatFileSize, rotateImageUrl, rotateImageFile } from '@/lib/image-compression';
import { ImageLightboxModal } from './ImageLightboxModal';

interface ApontamentoDetailModalProps {
  apontamento: Apontamento | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit?: (apontamento: Apontamento) => void;
  onToggleStatus: (apontamento: Apontamento) => void;
  onDelete: (id: string) => void;
  onUpdateSolucao?: (id: string, solucao: string, urlImagemSolucao?: string | null, imagensSolucao?: string[] | null) => void;
}

export function ApontamentoDetailModal({
  apontamento,
  isOpen,
  onClose,
  onEdit,
  onToggleStatus,
  onDelete,
  onUpdateSolucao,
}: ApontamentoDetailModalProps) {
  const [solucaoTexto, setSolucaoTexto] = useState('');
  const [solucaoImagesList, setSolucaoImagesList] = useState<string[]>([]);
  const [newSolucaoFiles, setNewSolucaoFiles] = useState<{ file?: File; previewUrl: string }[]>([]);
  const [urlInputSolucao, setUrlInputSolucao] = useState('');
  const [pasteNotice, setPasteNotice] = useState('');

  const [selectedApontamentoImageIdx, setSelectedApontamentoImageIdx] = useState(0);
  const [selectedSolucaoImageIdx, setSelectedSolucaoImageIdx] = useState(0);

  // Estados do Pop-up Lightbox Ampliado
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [lightboxImages, setLightboxImages] = useState<string[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [lightboxTitle, setLightboxTitle] = useState('');
  const [lightboxSubtitle, setLightboxSubtitle] = useState<string | undefined>(undefined);

  const [isSavingSolucao, setIsSavingSolucao] = useState(false);
  const [isEditingSolucao, setIsEditingSolucao] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const solucaoFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (apontamento) {
      setSolucaoTexto(apontamento.solucao || '');
      
      const solImages = apontamento.imagens_solucao && apontamento.imagens_solucao.length > 0
        ? apontamento.imagens_solucao
        : apontamento.url_imagem_solucao
        ? [apontamento.url_imagem_solucao]
        : [];

      setSolucaoImagesList(solImages);
      setNewSolucaoFiles([]);
      setSelectedApontamentoImageIdx(0);
      setSelectedSolucaoImageIdx(0);
      setIsEditingSolucao(!apontamento.solucao && solImages.length === 0);
      setPasteNotice('');
    }
  }, [apontamento]);

  // Suporte a Ctrl + V ao editar solução no modal de detalhes
  useEffect(() => {
    if (!isOpen || !isEditingSolucao) return;

    const handlePaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.indexOf('image') !== -1) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            const ext = file.type.split('/')[1] || 'png';
            const pastedFile = new File([file], `solucao_colada_${Date.now()}.${ext}`, { type: file.type });
            
            compressImage(pastedFile).then((optimizedFile) => {
              const previewUrl = URL.createObjectURL(optimizedFile);
              setNewSolucaoFiles((prev) => [...prev, { file: optimizedFile, previewUrl }]);
              setPasteNotice(`Nova foto da solução colada e otimizada (${formatFileSize(optimizedFile.size)}) via Ctrl + V! 💡`);
              setTimeout(() => setPasteNotice(''), 4000);
            });
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isOpen, isEditingSolucao]);

  if (!apontamento) return null;

  // Lista combinada de todas as imagens do Apontamento
  const allApontamentoImages = apontamento.imagens_apontamento && apontamento.imagens_apontamento.length > 0
    ? apontamento.imagens_apontamento
    : apontamento.url_imagem
    ? [apontamento.url_imagem]
    : [];

  const handleSaveSolucao = async () => {
    if (!apontamento) return;
    try {
      setIsSavingSolucao(true);
      const uploadedUrls: string[] = [];

      for (const item of newSolucaoFiles) {
        if (item.file) {
          const url = await uploadImage(item.file);
          if (url) uploadedUrls.push(url);
        } else if (item.previewUrl) {
          uploadedUrls.push(item.previewUrl);
        }
      }

      const finalSolucaoList = [...solucaoImagesList, ...uploadedUrls];
      const primarySolucaoUrl = finalSolucaoList[0] || null;

      unwrap(
        await updateApontamentoAction(apontamento.id, {
          solucao: solucaoTexto.trim() || null,
          url_imagem_solucao: primarySolucaoUrl,
          imagens_solucao: finalSolucaoList,
        })
      );

      apontamento.solucao = solucaoTexto.trim();
      apontamento.url_imagem_solucao = primarySolucaoUrl;
      apontamento.imagens_solucao = finalSolucaoList;

      if (onUpdateSolucao) {
        onUpdateSolucao(apontamento.id, solucaoTexto.trim(), primarySolucaoUrl, finalSolucaoList);
      }
      setIsEditingSolucao(false);
    } catch (err) {
      console.error('Erro ao salvar solução:', err);
    } finally {
      setIsSavingSolucao(false);
    }
  };

  const handleRotateActiveApontamentoImage = async () => {
    if (!apontamento || allApontamentoImages.length === 0) return;
    try {
      setIsRotating(true);
      const targetUrl = allApontamentoImages[selectedApontamentoImageIdx];
      const rotatedDataUrl = await rotateImageUrl(targetUrl, 90);
      // Envia a imagem girada ao storage em vez de gravar o base64 no banco.
      const rotatedUrl = await uploadImage(rotatedDataUrl, 'rotacionada');

      const updatedList = [...allApontamentoImages];
      updatedList[selectedApontamentoImageIdx] = rotatedUrl;

      unwrap(
        await updateApontamentoAction(apontamento.id, {
          imagens_apontamento: updatedList,
          url_imagem: updatedList[0] || null,
        })
      );

      apontamento.imagens_apontamento = updatedList;
      apontamento.url_imagem = updatedList[0] || null;
      setPasteNotice('Imagem girada 90° com sucesso! 🔄');
      setTimeout(() => setPasteNotice(''), 3000);
    } catch (err) {
      console.error('Erro ao girar imagem:', err);
    } finally {
      setIsRotating(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 pr-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={apontamento.status === 'Resolvido' ? 'resolvido' : 'aberto'}>
                {apontamento.status}
              </Badge>
              <Badge
                variant={
                  apontamento.prioridade === 'Alta'
                    ? 'alta'
                    : apontamento.prioridade === 'Média'
                    ? 'media'
                    : 'baixa'
                }
              >
                {apontamento.prioridade === 'Alta' ? 'Alto' : apontamento.prioridade === 'Média' ? 'Médio' : 'Baixo'}
              </Badge>

              {/* Badge Tipo de Apontamento */}
              <Badge variant="outline" className="bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800 flex items-center gap-1">
                <ShieldAlert className="h-3 w-3" />
                {apontamento.tipo_conflito || 'Conflito Físico'}
              </Badge>

              {/* Badge Projeto */}
              {apontamento.projetos?.nome && (
                <Badge variant="outline" className="bg-brand-accent/10 text-brand-accent-hover dark:text-brand-accent-light border-brand-accent/30 flex items-center gap-1 font-semibold">
                  <FolderKanban className="h-3 w-3" />
                  {apontamento.projetos.nome}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-neutral-500">
              <Calendar className="h-3.5 w-3.5" />
              {formatDate(apontamento.created_at)}
            </div>
          </div>
          <DialogTitle className="text-xl mt-2">{apontamento.titulo}</DialogTitle>
          <DialogDescription>
            Detalhes do apontamento e acompanhamento da solução entre disciplinas.
          </DialogDescription>
        </DialogHeader>

        {/* Informações da Rota de Disciplina e Localização */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3 bg-neutral-50 dark:bg-brand-bg p-3 rounded-xl border border-neutral-200/80 dark:border-brand-surface text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300">
            <span className="text-neutral-500 uppercase text-[11px] font-bold tracking-wider shrink-0">Origem:</span>
            <span className="px-2.5 py-1 rounded bg-white dark:bg-brand border border-neutral-200 dark:border-brand-surface shadow-2xs font-extrabold text-brand-accent dark:text-brand-accent-light">
              {apontamento.disciplina_origem}
            </span>
            <ArrowRight className="h-4 w-4 text-neutral-400 shrink-0" />
            <span className="text-neutral-500 uppercase text-[11px] font-bold tracking-wider shrink-0">
              {getDisciplinasDestino(apontamento).length > 1 ? 'Destinos:' : 'Destino:'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {getDisciplinasDestino(apontamento).map((dest) => (
                <span
                  key={dest}
                  className="px-2.5 py-1 rounded bg-white dark:bg-brand border border-rose-200 dark:border-rose-900/60 shadow-2xs font-extrabold text-rose-600 dark:text-rose-400"
                >
                  {dest}
                </span>
              ))}
            </div>
          </div>

          {/* Pavimento e Localização */}
          {(apontamento.pavimento || apontamento.localizacao) && (
            <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-neutral-100/70 dark:bg-brand border border-neutral-200/70 dark:border-brand-surface text-xs">
              {apontamento.pavimento && (
                <span className="inline-flex items-center gap-1 font-semibold text-brand dark:text-neutral-200">
                  <Layers className="h-3.5 w-3.5 text-brand-accent" />
                  <span className="text-neutral-500 font-normal">Pavimento:</span> {apontamento.pavimento}
                </span>
              )}
              {apontamento.pavimento && apontamento.localizacao && (
                <span className="text-neutral-300 dark:text-neutral-600">•</span>
              )}
              {apontamento.localizacao && (
                <span className="inline-flex items-center gap-1 font-semibold text-brand dark:text-neutral-200">
                  <MapPin className="h-3.5 w-3.5 text-brand-accent" />
                  <span className="text-neutral-500 font-normal">Local:</span> {apontamento.localizacao}
                </span>
              )}
            </div>
          )}
        </div>

        {/* GALERIA DE IMAGENS DO APONTAMENTO */}
        {allApontamentoImages.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider flex items-center gap-1.5">
                <Images className="h-3.5 w-3.5 text-brand-accent dark:text-brand-accent-light" />
                Galeria de Fotos do Apontamento ({allApontamentoImages.length})
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleRotateActiveApontamentoImage}
                  disabled={isRotating}
                  className="h-7 px-2 text-xs gap-1.5 font-bold hover:border-brand-accent cursor-pointer"
                  title="Girar foto ativa em 90°"
                >
                  <RotateCw className={`h-3 w-3 text-brand-accent ${isRotating ? 'animate-spin' : ''}`} />
                  Girar 90°
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setLightboxImages(allApontamentoImages);
                    setLightboxIndex(selectedApontamentoImageIdx);
                    setLightboxTitle(apontamento.titulo);
                    setLightboxSubtitle(
                      apontamento.projetos?.nome ||
                        [apontamento.disciplina_origem, getDisciplinasDestino(apontamento).join(', ')].filter(Boolean).join(' → ')
                    );
                    setIsLightboxOpen(true);
                  }}
                  className="h-7 px-2 text-xs gap-1.5 font-bold hover:border-brand-accent cursor-pointer text-brand-accent dark:text-brand-accent-light"
                  title="Ampliar foto em pop-up (Lightbox)"
                >
                  <Maximize2 className="h-3 w-3" /> Ampliar foto
                </Button>
              </div>
            </div>

            {/* Imagem Principal Ativa */}
            <div 
              onClick={() => {
                setLightboxImages(allApontamentoImages);
                setLightboxIndex(selectedApontamentoImageIdx);
                setLightboxTitle(apontamento.titulo);
                setLightboxSubtitle(
                  apontamento.projetos?.nome ||
                    [apontamento.disciplina_origem, getDisciplinasDestino(apontamento).join(', ')].filter(Boolean).join(' → ')
                );
                setIsLightboxOpen(true);
              }}
              className="relative rounded-2xl border border-neutral-200 dark:border-brand-surface overflow-hidden bg-brand-bg group cursor-zoom-in"
              title="Clique para ampliar a foto"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={allApontamentoImages[selectedApontamentoImageIdx]}
                alt={apontamento.titulo}
                className="w-full h-72 object-contain object-center max-h-96 group-hover:scale-[1.02] transition-transform duration-300"
              />
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/25 pointer-events-none">
                <span className="px-3 py-1.5 rounded-full bg-brand/90 border border-brand-accent/60 text-brand-accent-light text-xs font-bold flex items-center gap-1.5 shadow-xl backdrop-blur-xs">
                  <Maximize2 className="h-3.5 w-3.5" /> Clique para ampliar
                </span>
              </div>
              <div className="absolute top-2 left-2 bg-brand/90 text-white text-[10px] font-mono px-2 py-0.5 rounded border border-brand-surface z-10">
                Foto #{selectedApontamentoImageIdx + 1} de {allApontamentoImages.length}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRotateActiveApontamentoImage();
                }}
                disabled={isRotating}
                className="absolute bottom-2 right-2 bg-brand/90 text-white text-[10px] font-bold px-2 py-1 rounded-lg border border-brand-accent/40 flex items-center gap-1 hover:bg-brand-accent transition-colors shadow-md cursor-pointer z-10"
                title="Girar imagem 90° (Vertical ⟷ Horizontal)"
              >
                <RotateCw className={`h-3.5 w-3.5 ${isRotating ? 'animate-spin' : ''}`} />
                Girar 90°
              </button>
            </div>

            {/* Carrossel de Miniaturas se houver mais de 1 foto */}
            {allApontamentoImages.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1">
                {allApontamentoImages.map((imgUrl, idx) => (
                  <button
                    key={`thumb-apt-${idx}`}
                    type="button"
                    onClick={() => setSelectedApontamentoImageIdx(idx)}
                    className={`relative rounded-lg overflow-hidden border-2 shrink-0 w-16 h-16 transition-all ${
                      selectedApontamentoImageIdx === idx
                        ? 'border-brand-accent ring-2 ring-brand-accent/30 scale-105'
                        : 'border-neutral-300 dark:border-brand-surface opacity-60 hover:opacity-100'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imgUrl} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Descrição Técnica */}
        <div className="space-y-1.5 py-1">
          <h4 className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">Descrição Técnica</h4>
          <p className="text-neutral-700 dark:text-neutral-300 text-sm whitespace-pre-wrap leading-relaxed bg-neutral-50/50 dark:bg-neutral-900/50 p-3.5 rounded-xl border border-neutral-200/60 dark:border-neutral-800">
            {apontamento.descricao}
          </p>
        </div>

        {/* GUIA / BLOCO DE SOLUÇÃO PROPOSTA & GALERIA */}
        <div className="space-y-3 py-1 bg-emerald-50/60 dark:bg-emerald-950/20 p-4 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/40">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
              <Lightbulb className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> Guia de Solução Técnica / Diretriz & Fotos
            </h4>
            {!isEditingSolucao && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEditingSolucao(true)}
                className="text-xs text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 h-7 px-2"
              >
                Editar Solução
              </Button>
            )}
          </div>

          {pasteNotice && (
            <div className="rounded-lg bg-emerald-100 dark:bg-emerald-900/80 text-emerald-900 dark:text-emerald-100 p-2 text-xs flex items-center gap-2 border border-emerald-300 font-semibold animate-in fade-in-0">
              <ClipboardCheck className="h-4 w-4 shrink-0" />
              <span>{pasteNotice}</span>
            </div>
          )}

          {isEditingSolucao ? (
            <div className="space-y-3">
              <Textarea
                placeholder="Descreva a solução proposta, alteração de traçado ou diretriz de engenharia..."
                value={solucaoTexto}
                onChange={(e) => setSolucaoTexto(e.target.value)}
                rows={3}
                className="text-xs bg-white dark:bg-neutral-950 border-emerald-300 dark:border-emerald-800 rounded-xl"
              />

              {/* Upload ou Ctrl + V de Múltiplas Fotos da Solução */}
              <div className="space-y-2">
                <span className="text-[11px] font-semibold text-emerald-900 dark:text-emerald-300 block">
                  Anexar Fotos da Solução (Pressione <kbd className="bg-emerald-200 dark:bg-emerald-900 px-1 py-0.5 rounded font-mono text-[10px]">Ctrl + V</kbd> para colar):
                </span>
                <input
                  type="file"
                  ref={solucaoFileInputRef}
                  onChange={async (e) => {
                    const files = e.target.files;
                    if (files) {
                      const newArr: { file?: File; previewUrl: string }[] = [];
                      for (let i = 0; i < files.length; i++) {
                        const optimized = await compressImage(files[i]);
                        newArr.push({ file: optimized, previewUrl: URL.createObjectURL(optimized) });
                      }
                      setNewSolucaoFiles((prev) => [...prev, ...newArr]);
                    }
                  }}
                  accept="image/*"
                  multiple
                  className="hidden"
                />

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => solucaoFileInputRef.current?.click()}
                    className="text-xs h-8 border-emerald-300 dark:border-emerald-800 bg-white dark:bg-neutral-950 text-emerald-800 dark:text-emerald-200"
                  >
                    <Upload className="h-3 w-3 mr-1" /> Selecionar Imagens
                  </Button>

                  <div className="flex items-center gap-1 flex-1">
                    <Input
                      placeholder="URL da imagem da solução..."
                      value={urlInputSolucao}
                      onChange={(e) => setUrlInputSolucao(e.target.value)}
                      className="h-8 text-xs rounded-xl bg-white dark:bg-neutral-950"
                    />
                    <Button
                      type="button"
                      variant="emerald"
                      size="sm"
                      onClick={() => {
                        if (urlInputSolucao.trim()) {
                          setSolucaoImagesList((prev) => [...prev, urlInputSolucao.trim()]);
                          setUrlInputSolucao('');
                        }
                      }}
                      className="h-8 text-xs"
                    >
                      + Add URL
                    </Button>
                  </div>
                </div>

                {/* Dropzone para colar com Ctrl + V */}
                <div
                  onClick={() => solucaoFileInputRef.current?.click()}
                  className="border-2 border-dashed border-emerald-300 dark:border-emerald-800 hover:border-emerald-500 rounded-xl p-3 text-center cursor-pointer bg-white dark:bg-neutral-950 transition-colors"
                >
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-1.5 font-medium">
                    <Upload className="h-3.5 w-3.5" /> Clique para selecionar ou cole prints da Solução com <kbd className="font-mono bg-emerald-100 dark:bg-emerald-900 px-1 rounded">Ctrl + V</kbd>
                  </p>
                </div>

                {/* Lista Combinada de Fotos da Solução no Modo Edição */}
                {(solucaoImagesList.length > 0 || newSolucaoFiles.length > 0) && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {solucaoImagesList.map((url, idx) => (
                      <div key={`existing-sol-${idx}`} className="relative rounded-lg overflow-hidden border border-emerald-300 w-14 h-14 bg-neutral-950">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt="Solução" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setSolucaoImagesList((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute top-0.5 right-0.5 bg-red-600 text-white rounded-full p-0.5"
                          title="Remover foto"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                    {newSolucaoFiles.map((item, idx) => (
                      <div key={`new-sol-${idx}`} className="relative rounded-lg overflow-hidden border border-emerald-400 w-14 h-14 bg-neutral-950">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={item.previewUrl} alt="Nova Solução" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setNewSolucaoFiles((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute top-0.5 right-0.5 bg-red-600 text-white rounded-full p-0.5"
                          title="Remover foto"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditingSolucao(false)}
                  className="text-xs h-7"
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  variant="emerald"
                  size="sm"
                  onClick={handleSaveSolucao}
                  disabled={isSavingSolucao}
                  className="text-xs h-7 gap-1"
                >
                  <Save className="h-3 w-3" /> Salvando...
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-neutral-800 dark:text-neutral-200 text-xs leading-relaxed font-normal whitespace-pre-wrap">
                {solucaoTexto || 'Nenhuma solução técnica por texto registrada ainda.'}
              </p>

              {/* Exibição da Galeria da Solução em Modo Leitura */}
              {solucaoImagesList.length > 0 && (
                <div className="space-y-2 pt-1 border-t border-emerald-200 dark:border-emerald-800/60">
                  <span className="text-[10px] font-bold text-emerald-900 dark:text-emerald-300 uppercase block">
                    Fotos da Solução Proposta ({solucaoImagesList.length})
                  </span>

                  <div 
                    onClick={() => {
                      setLightboxImages(solucaoImagesList);
                      setLightboxIndex(selectedSolucaoImageIdx);
                      setLightboxTitle(`Solução: ${apontamento.titulo}`);
                      setLightboxSubtitle(apontamento.projetos?.nome || 'Foto da Solução Proposta');
                      setIsLightboxOpen(true);
                    }}
                    className="relative rounded-xl border border-emerald-300 dark:border-emerald-800 overflow-hidden bg-neutral-950 group cursor-zoom-in"
                    title="Clique para ampliar a foto da solução"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={solucaoImagesList[selectedSolucaoImageIdx]}
                      alt="Foto da Solução"
                      className="w-full h-56 object-contain object-center max-h-72 group-hover:scale-[1.02] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/25 pointer-events-none">
                      <span className="px-3 py-1.5 rounded-full bg-neutral-900/90 border border-emerald-500/60 text-emerald-300 text-xs font-bold flex items-center gap-1.5 shadow-xl backdrop-blur-xs">
                        <Maximize2 className="h-3.5 w-3.5" /> Clique para ampliar
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLightboxImages(solucaoImagesList);
                        setLightboxIndex(selectedSolucaoImageIdx);
                        setLightboxTitle(`Solução: ${apontamento.titulo}`);
                        setLightboxSubtitle(apontamento.projetos?.nome || 'Foto da Solução Proposta');
                        setIsLightboxOpen(true);
                      }}
                      className="absolute bottom-2 right-2 bg-neutral-900/90 hover:bg-brand-accent text-white text-[11px] font-bold px-2 py-1 rounded backdrop-blur-sm flex items-center gap-1 z-10 transition-colors cursor-pointer"
                      title="Ampliar foto da solução"
                    >
                      <Maximize2 className="h-3 w-3" /> Ampliar
                    </button>
                  </div>

                  {solucaoImagesList.length > 1 && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {solucaoImagesList.map((url, idx) => (
                        <button
                          key={`thumb-sol-${idx}`}
                          type="button"
                          onClick={() => setSelectedSolucaoImageIdx(idx)}
                          className={`relative rounded-lg overflow-hidden border-2 shrink-0 w-14 h-14 transition-all ${
                            selectedSolucaoImageIdx === idx
                              ? 'border-emerald-500 ring-2 ring-emerald-500/30 scale-105'
                              : 'border-emerald-200 dark:border-emerald-900 opacity-60 hover:opacity-100'
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt={`Solução ${idx + 1}`} className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-col sm:flex-row justify-between sm:justify-between items-center gap-2">
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                if (confirm('Tem certeza de que deseja excluir este apontamento?')) {
                  onDelete(apontamento.id);
                  onClose();
                }
              }}
              className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs gap-1.5"
            >
              <Trash2 className="h-4 w-4" /> Excluir
            </Button>

            {onEdit && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onClose();
                  onEdit(apontamento);
                }}
                className="text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 border-amber-300 dark:border-amber-700/60 text-xs gap-1.5"
              >
                <Pencil className="h-4 w-4 text-amber-600 dark:text-amber-400" /> Editar Apontamento
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button
              type="button"
              variant={apontamento.status === 'Aberto' ? 'emerald' : 'outline'}
              size="sm"
              onClick={() => {
                onToggleStatus(apontamento);
                onClose();
              }}
              className="gap-1.5 text-xs"
            >
              {apontamento.status === 'Aberto' ? (
                <>
                  <CheckCircle2 className="h-4 w-4" /> Marcar como Resolvido
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 text-amber-500" /> Reabrir Apontamento
                </>
              )}
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={onClose} className="text-xs">
              Fechar
            </Button>
          </div>
        </DialogFooter>

        {/* Pop-up Lightbox para Visualização Ampliada das Fotos deste Apontamento */}
        <ImageLightboxModal
          isOpen={isLightboxOpen}
          onClose={() => setIsLightboxOpen(false)}
          images={lightboxImages}
          initialIndex={lightboxIndex}
          title={lightboxTitle}
          subtitle={lightboxSubtitle}
        />
      </DialogContent>
    </Dialog>
  );
}
