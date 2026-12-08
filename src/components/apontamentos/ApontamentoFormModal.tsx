"use client";

import React, { useState, useRef, useEffect } from 'react';
import { Plus, Image as ImageIcon, Loader2, Sparkles, AlertCircle, Upload, X, Link as LinkIcon, ClipboardCheck, FolderKanban, ShieldAlert, Lightbulb, Images, Check, Pencil, Save, Layers, MapPin, RotateCw } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { SelectNative } from '@/components/ui/select-native';
import { DISCIPLINAS_OPCOES, NovoApontamento, PrioridadeApontamento, StatusApontamento, Projeto, TipoConflito, TIPOS_CONFLITO_OPCOES, Apontamento, SUGESTOES_PAVIMENTOS, getDisciplinasDestino } from '@/types/apontamento';
import { uploadImage } from '@/lib/api/upload';
import { unwrap } from '@/lib/backend/action-result';
import { listProjetosAction } from '@/lib/actions/apontamentos';
import { compressImage, formatFileSize, rotateImageFile, rotateImageUrl } from '@/lib/image-compression';
import { brand } from '@/config/brand';

interface ApontamentoFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (apontamento: NovoApontamento) => Promise<void>;
  apontamentoToEdit?: Apontamento | null;
  onUpdate?: (id: string, apontamento: NovoApontamento) => Promise<void>;
}

interface ImageItem {
  id: string;
  file?: File;
  previewUrl: string;
  isUrl: boolean;
}

const SAMPLE_IMAGES = [
  { label: 'Obra / Estrutura', url: 'https://images.unsplash.com/photo-1541888946425-d0fbb186a5b3?auto=format&fit=crop&w=800&q=80' },
  { label: 'Instalações', url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80' },
  { label: 'Quadro Elétrico', url: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80' },
  { label: 'Planta BIM / Projeto', url: 'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=800&q=80' },
];

export function ApontamentoFormModal({
  isOpen,
  onClose,
  onSubmit,
  apontamentoToEdit,
  onUpdate,
}: ApontamentoFormModalProps) {
  const isEditing = Boolean(apontamentoToEdit);

  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [solucao, setSolucao] = useState('');
  const [disciplinaOrigem, setDisciplinaOrigem] = useState<string>(DISCIPLINAS_OPCOES[0]);
  const [disciplinasDestino, setDisciplinasDestino] = useState<string[]>([DISCIPLINAS_OPCOES[1]]);
  const [status, setStatus] = useState<StatusApontamento>('Aberto');
  const [prioridade, setPrioridade] = useState<PrioridadeApontamento>('Média');
  const [tipoConflito, setTipoConflito] = useState<TipoConflito>('Conflito Físico');
  
  // Localização & Pavimento
  const [pavimento, setPavimento] = useState<string>('');
  const [localizacao, setLocalizacao] = useState<string>('');
  const [customPavimentoMode, setCustomPavimentoMode] = useState(false);
  
  // Relacionamento com Projeto (Dropdown)
  const [projetoId, setProjetoId] = useState<string>('');
  const [projetosOpcoes, setProjetosOpcoes] = useState<Projeto[]>([]);
  const [isLoadingProjetos, setIsLoadingProjetos] = useState(false);

  // 1. Galeria de Imagens do Apontamento (Múltiplas)
  const [apontamentoImages, setApontamentoImages] = useState<ImageItem[]>([]);
  const [urlInputApontamento, setUrlInputApontamento] = useState('');

  // 2. Galeria de Imagens da Solução (Múltiplas)
  const [solucaoImages, setSolucaoImages] = useState<ImageItem[]>([]);
  const [urlInputSolucao, setUrlInputSolucao] = useState('');

  // Alvo do Paste (usamos useRef para evitar stale closure no listener global)
  const [activePasteTarget, setActivePasteTarget] = useState<'apontamento' | 'solucao'>('apontamento');
  const activePasteTargetRef = useRef<'apontamento' | 'solucao'>('apontamento');

  const setPasteTarget = (target: 'apontamento' | 'solucao') => {
    setActivePasteTarget(target);
    activePasteTargetRef.current = target;
  };

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [pasteSuccessMsg, setPasteSuccessMsg] = useState('');

  const apontamentoFileInputRef = useRef<HTMLInputElement>(null);
  const solucaoFileInputRef = useRef<HTMLInputElement>(null);

  // Carregar dados no formulário (Edição ou Novo)
  useEffect(() => {
    if (!isOpen) return;

    if (apontamentoToEdit) {
      setTitulo(apontamentoToEdit.titulo || '');
      setDescricao(apontamentoToEdit.descricao || '');
      setSolucao(apontamentoToEdit.solucao || '');
      setDisciplinaOrigem(apontamentoToEdit.disciplina_origem || DISCIPLINAS_OPCOES[0]);
      const initialDestinos = getDisciplinasDestino(apontamentoToEdit);
      setDisciplinasDestino(initialDestinos.length > 0 ? initialDestinos : [DISCIPLINAS_OPCOES[1]]);
      setStatus(apontamentoToEdit.status || 'Aberto');
      setPrioridade(apontamentoToEdit.prioridade || 'Média');
      setTipoConflito(apontamentoToEdit.tipo_conflito || 'Conflito Físico');
      setProjetoId(apontamentoToEdit.projeto_id || '');
      setPavimento(apontamentoToEdit.pavimento || '');
      setLocalizacao(apontamentoToEdit.localizacao || '');
      setCustomPavimentoMode(false);

      const initialAptImages: ImageItem[] = [];
      if (apontamentoToEdit.imagens_apontamento && apontamentoToEdit.imagens_apontamento.length > 0) {
        apontamentoToEdit.imagens_apontamento.forEach((url, i) => {
          initialAptImages.push({
            id: `edit-apt-${i}-${Date.now()}`,
            previewUrl: url,
            isUrl: true,
          });
        });
      } else if (apontamentoToEdit.url_imagem) {
        initialAptImages.push({
          id: `edit-apt-0-${Date.now()}`,
          previewUrl: apontamentoToEdit.url_imagem,
          isUrl: true,
        });
      }
      setApontamentoImages(initialAptImages);

      const initialSolImages: ImageItem[] = [];
      if (apontamentoToEdit.imagens_solucao && apontamentoToEdit.imagens_solucao.length > 0) {
        apontamentoToEdit.imagens_solucao.forEach((url, i) => {
          initialSolImages.push({
            id: `edit-sol-${i}-${Date.now()}`,
            previewUrl: url,
            isUrl: true,
          });
        });
      } else if (apontamentoToEdit.url_imagem_solucao) {
        initialSolImages.push({
          id: `edit-sol-0-${Date.now()}`,
          previewUrl: apontamentoToEdit.url_imagem_solucao,
          isUrl: true,
        });
      }
      setSolucaoImages(initialSolImages);
      setErrorMsg('');
      setPasteSuccessMsg('');
    } else {
      setTitulo('');
      setDescricao('');
      setSolucao('');
      setDisciplinaOrigem(DISCIPLINAS_OPCOES[0]);
      setDisciplinasDestino([DISCIPLINAS_OPCOES[1]]);
      setStatus('Aberto');
      setPrioridade('Média');
      setTipoConflito('Conflito Físico');
      setProjetoId('');
      setPavimento('');
      setLocalizacao('');
      setCustomPavimentoMode(false);
      setApontamentoImages([]);
      setSolucaoImages([]);
      setErrorMsg('');
      setPasteSuccessMsg('');
    }
  }, [isOpen, apontamentoToEdit]);

  // Carregar lista de Projetos ao abrir o Modal
  useEffect(() => {
    if (!isOpen) return;

    const loadProjetos = async () => {
      setIsLoadingProjetos(true);
      try {
        setProjetosOpcoes(unwrap(await listProjetosAction({ somenteAtivos: true })));
      } catch (err) {
        console.error('Erro ao carregar projetos:', err);
        setProjetosOpcoes([]);
      }
      setIsLoadingProjetos(false);
    };

    loadProjetos();
  }, [isOpen]);

  // Escuta evento de Colar (Ctrl + V) usando useRef para gararantir alvo correto
  useEffect(() => {
    if (!isOpen) return;

    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.indexOf('image') !== -1) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            const ext = file.type.split('/')[1] || 'png';
            const pastedFile = new File([file], `print_colado_${Date.now()}.${ext}`, { type: file.type });
            
            // Otimiza imagem instantaneamente no navegador para formato WebP leve
            compressImage(pastedFile).then((optimizedFile) => {
              const previewUrl = URL.createObjectURL(optimizedFile);
              const newItem: ImageItem = {
                id: `paste-${Date.now()}-${Math.random()}`,
                file: optimizedFile,
                previewUrl,
                isUrl: false,
              };

              const target = activePasteTargetRef.current;
              if (target === 'solucao') {
                setSolucaoImages((prev) => {
                  const updated = [...prev, newItem];
                  setPasteSuccessMsg(`Foto #${updated.length} da Solução colada e otimizada (${formatFileSize(optimizedFile.size)}) via Ctrl + V! 💡`);
                  return updated;
                });
              } else {
                setApontamentoImages((prev) => {
                  const updated = [...prev, newItem];
                  setPasteSuccessMsg(`Foto #${updated.length} do Apontamento colada e otimizada (${formatFileSize(optimizedFile.size)}) via Ctrl + V! 📸`);
                  return updated;
                });
              }

              setErrorMsg('');
              setTimeout(() => setPasteSuccessMsg(''), 4000);
            });
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('paste', handlePaste);
    };
  }, [isOpen]);

  const handleFilesSelect = async (e: React.ChangeEvent<HTMLInputElement>, target: 'apontamento' | 'solucao') => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newItems: ImageItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.type.startsWith('image/')) {
        setErrorMsg('Apenas arquivos de imagem são permitidos (PNG, JPG, WEBP).');
        continue;
      }
      
      // Converte e comprime para WebP
      const optimizedFile = await compressImage(file);
      newItems.push({
        id: `file-${Date.now()}-${i}`,
        file: optimizedFile,
        previewUrl: URL.createObjectURL(optimizedFile),
        isUrl: false,
      });
    }

    if (newItems.length > 0) {
      if (target === 'solucao') {
        setSolucaoImages((prev) => [...prev, ...newItems]);
      } else {
        setApontamentoImages((prev) => [...prev, ...newItems]);
      }
      setErrorMsg('');
    }
  };

  const handleAddUrlImage = (target: 'apontamento' | 'solucao', url: string) => {
    if (!url.trim()) return;
    const newItem: ImageItem = {
      id: `url-${Date.now()}`,
      previewUrl: url.trim(),
      isUrl: true,
    };

    if (target === 'solucao') {
      setSolucaoImages((prev) => [...prev, newItem]);
      setUrlInputSolucao('');
    } else {
      setApontamentoImages((prev) => [...prev, newItem]);
      setUrlInputApontamento('');
    }
  };

  const handleRemoveImage = (target: 'apontamento' | 'solucao', id: string) => {
    if (target === 'solucao') {
      setSolucaoImages((prev) => {
        const item = prev.find((i) => i.id === id);
        if (item && !item.isUrl) URL.revokeObjectURL(item.previewUrl);
        return prev.filter((i) => i.id !== id);
      });
    } else {
      setApontamentoImages((prev) => {
        const item = prev.find((i) => i.id === id);
        if (item && !item.isUrl) URL.revokeObjectURL(item.previewUrl);
        return prev.filter((i) => i.id !== id);
      });
    }
  };

  const handleRotateImage = async (target: 'apontamento' | 'solucao', id: string) => {
    try {
      if (target === 'solucao') {
        const list = [...solucaoImages];
        const idx = list.findIndex((i) => i.id === id);
        if (idx === -1) return;
        const item = list[idx];
        if (item.file) {
          const rotated = await rotateImageFile(item.file, 90);
          list[idx] = { ...item, file: rotated, previewUrl: URL.createObjectURL(rotated) };
        } else {
          const rotatedUrl = await rotateImageUrl(item.previewUrl, 90);
          list[idx] = { ...item, previewUrl: rotatedUrl };
        }
        setSolucaoImages(list);
      } else {
        const list = [...apontamentoImages];
        const idx = list.findIndex((i) => i.id === id);
        if (idx === -1) return;
        const item = list[idx];
        if (item.file) {
          const rotated = await rotateImageFile(item.file, 90);
          list[idx] = { ...item, file: rotated, previewUrl: URL.createObjectURL(rotated) };
        } else {
          const rotatedUrl = await rotateImageUrl(item.previewUrl, 90);
          list[idx] = { ...item, previewUrl: rotatedUrl };
        }
        setApontamentoImages(list);
      }
    } catch (err) {
      console.error('Erro ao girar imagem:', err);
    }
  };

  const handleToggleDestino = (disc: string) => {
    if (disciplinasDestino.includes(disc)) {
      if (disciplinasDestino.length <= 1) {
        setErrorMsg('O apontamento deve possuir pelo menos uma disciplina de destino.');
        return;
      }
      setDisciplinasDestino((prev) => prev.filter((d) => d !== disc));
      setErrorMsg('');
    } else {
      setDisciplinasDestino((prev) => [...prev, disc]);
      setErrorMsg('');
    }
  };

  const handleSelectAllDestinos = () => {
    setDisciplinasDestino([...DISCIPLINAS_OPCOES]);
    setErrorMsg('');
  };

  const handleClearDestinos = () => {
    const fallback = DISCIPLINAS_OPCOES.find((d) => d !== disciplinaOrigem) || DISCIPLINAS_OPCOES[0];
    setDisciplinasDestino([fallback]);
    setErrorMsg('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) {
      setErrorMsg('Por favor, informe o título do apontamento.');
      return;
    }
    if (!descricao.trim()) {
      setErrorMsg('Por favor, informe a descrição detalhada.');
      return;
    }
    if (disciplinasDestino.length === 0) {
      setErrorMsg('Por favor, selecione ao menos uma disciplina de destino.');
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMsg('');

      // 1. Upload de todas as imagens do Apontamento
      const finalApontamentoUrls: string[] = [];
      if (apontamentoImages.length > 0) {
        const filesToUpload = apontamentoImages.filter((i) => !i.isUrl && i.file);
        if (filesToUpload.length > 0) {
          setUploadStatusText(`Enviando ${filesToUpload.length} foto(s) do apontamento...`);
        }
        for (const item of apontamentoImages) {
          if (item.isUrl) {
            finalApontamentoUrls.push(item.previewUrl);
          } else if (item.file) {
            const uploadedUrl = await uploadImage(item.file);
            if (uploadedUrl) finalApontamentoUrls.push(uploadedUrl);
          }
        }
      }

      // 2. Upload de todas as imagens da Solução
      const finalSolucaoUrls: string[] = [];
      if (solucaoImages.length > 0) {
        const filesToUpload = solucaoImages.filter((i) => !i.isUrl && i.file);
        if (filesToUpload.length > 0) {
          setUploadStatusText(`Enviando ${filesToUpload.length} foto(s) da solução...`);
        }
        for (const item of solucaoImages) {
          if (item.isUrl) {
            finalSolucaoUrls.push(item.previewUrl);
          } else if (item.file) {
            const uploadedUrl = await uploadImage(item.file);
            if (uploadedUrl) finalSolucaoUrls.push(uploadedUrl);
          }
        }
      }

      // 3. Gravando apontamento com listas completas
      setUploadStatusText(isEditing ? 'Atualizando apontamento...' : 'Gravando apontamento no banco de dados...');
      const payload: NovoApontamento = {
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        solucao: solucao.trim() || null,
        disciplina_origem: disciplinaOrigem,
        disciplina_destino: disciplinasDestino[0] || DISCIPLINAS_OPCOES[1],
        disciplinas_destino: disciplinasDestino,
        status,
        prioridade,
        tipo_conflito: tipoConflito,
        pavimento: pavimento.trim() || null,
        localizacao: localizacao.trim() || null,
        url_imagem: finalApontamentoUrls[0] || null,
        url_imagem_solucao: finalSolucaoUrls[0] || null,
        imagens_apontamento: finalApontamentoUrls,
        imagens_solucao: finalSolucaoUrls,
        projeto_id: projetoId || null,
      };

      if (isEditing && apontamentoToEdit) {
        if (onUpdate) {
          await onUpdate(apontamentoToEdit.id, payload);
        } else {
          await onSubmit(payload);
        }
      } else {
        await onSubmit(payload);
      }

      // Reset total
      setTitulo('');
      setDescricao('');
      setSolucao('');
      setProjetoId('');
      setPavimento('');
      setLocalizacao('');
      setCustomPavimentoMode(false);
      setApontamentoImages([]);
      setSolucaoImages([]);
      setStatus('Aberto');
      setPrioridade('Média');
      setTipoConflito('Conflito Físico');
      onClose();
    } catch (err: unknown) {
      const error = err as Error;
      console.error('Falha ao salvar apontamento:', error);
      setErrorMsg(error.message || 'Erro inesperado ao salvar apontamento.');
    } finally {
      setIsSubmitting(false);
      setUploadStatusText('');
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[92vh] overflow-y-auto dark:bg-brand dark:border-brand-surface">
        <DialogHeader>
          <div className="flex items-center gap-2 text-brand-accent dark:text-brand-accent-light text-xs font-bold uppercase tracking-wider">
            {isEditing ? (
              <>
                <Pencil className="h-4 w-4" /> {brand.shortName} • Edição de Apontamento BIM
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" /> {brand.shortName} • Múltiplas Fotos & Solução Técnica (Ctrl + V)
              </>
            )}
          </div>
          <DialogTitle className="text-xl font-black text-brand dark:text-white">
            {isEditing ? 'Editar Apontamento' : 'Cadastrar Novo Apontamento'}
          </DialogTitle>
          <DialogDescription className="text-neutral-500 dark:text-neutral-400">
            {isEditing
              ? 'Altere as informações técnicas, disciplinas, prioridade, status e fotos deste apontamento.'
              : 'Registre uma interferência e anexe múltiplos prints do problema e da solução proposta.'}
          </DialogDescription>
        </DialogHeader>

        {errorMsg && (
          <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 flex items-start gap-2 border border-rose-200 dark:border-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed font-semibold">{errorMsg}</span>
          </div>
        )}

        {pasteSuccessMsg && (
          <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 flex items-center gap-2 border border-emerald-200 dark:border-emerald-800 animate-in fade-in-0 duration-200">
            <ClipboardCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="font-semibold">{pasteSuccessMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 py-1">
          {/* Seleção do Projeto */}
          <div className="space-y-1.5">
            <Label htmlFor="projeto_id" className="flex items-center gap-1.5 font-bold text-brand-accent-hover dark:text-brand-accent-light">
              <FolderKanban className="h-4 w-4 text-brand-accent" /> Projeto Associado
            </Label>
            <SelectNative
              id="projeto_id"
              variant="brand"
              value={projetoId}
              onChange={(e) => setProjetoId(e.target.value)}
            >
              <option value="">-- Sem projeto específico (Geral) --</option>
              {projetosOpcoes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome} ({p.status})
                </option>
              ))}
            </SelectNative>
            {isLoadingProjetos && (
              <span className="text-[11px] text-neutral-400">Carregando projetos...</span>
            )}
          </div>

          {/* Localização e Pavimento */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-neutral-50/80 dark:bg-brand-bg/60 p-3 rounded-xl border border-neutral-200/80 dark:border-brand-surface">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="pavimento" className="flex items-center gap-1 font-semibold text-xs text-brand dark:text-neutral-200">
                  <Layers className="h-3.5 w-3.5 text-brand-accent" /> Pavimento / Nível
                </Label>
                <button
                  type="button"
                  onClick={() => setCustomPavimentoMode(!customPavimentoMode)}
                  className="text-[10px] text-brand-accent hover:underline font-bold cursor-pointer"
                >
                  {customPavimentoMode ? 'Escolher da lista' : '+ Digitar outro'}
                </button>
              </div>

              {customPavimentoMode ? (
                <Input
                  id="pavimento"
                  placeholder="Ex: 5º Pavimento Tipo, Cobertura..."
                  value={pavimento}
                  onChange={(e) => setPavimento(e.target.value)}
                  className="h-9 text-xs rounded-xl"
                />
              ) : (
                <SelectNative
                  id="pavimento"
                  value={pavimento}
                  onChange={(e) => {
                    if (e.target.value === '__OUTRO__') {
                      setCustomPavimentoMode(true);
                      setPavimento('');
                    } else {
                      setPavimento(e.target.value);
                    }
                  }}
                  className="h-9 text-xs"
                >
                  <option value="">-- Selecione o Pavimento / Nível --</option>
                  {/* Pavimentos do Projeto selecionado ou Sugestões Padrão */}
                  {(() => {
                    const proj = projetosOpcoes.find((p) => p.id === projetoId);
                    const lista = proj?.pavimentos && proj.pavimentos.length > 0 ? proj.pavimentos : SUGESTOES_PAVIMENTOS;
                    return lista.map((pav) => (
                      <option key={`pav-${pav}`} value={pav}>
                        {pav}
                      </option>
                    ));
                  })()}
                  <option value="__OUTRO__">+ Digitar outro pavimento...</option>
                </SelectNative>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="localizacao" className="flex items-center gap-1 font-semibold text-xs text-brand dark:text-neutral-200">
                <MapPin className="h-3.5 w-3.5 text-brand-accent" /> Localização / Eixo / Ambiente
              </Label>
              <Input
                id="localizacao"
                placeholder="Ex: Eixo 4-C / Shaft Cozinha / Vaga 12"
                value={localizacao}
                onChange={(e) => setLocalizacao(e.target.value)}
                className="h-9 text-xs rounded-xl"
              />
            </div>
          </div>

          {/* Título */}
          <div className="space-y-1.5">
            <Label htmlFor="titulo">Título do Apontamento *</Label>
            <Input
              id="titulo"
              placeholder="Ex: Interferência entre Duto de HVAC e Viga Metálica"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              required
              className="h-10 rounded-xl"
            />
          </div>

          {/* Tipo do Conflito / Apontamento & Prioridade */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="tipo_conflito" className="flex items-center gap-1 font-medium text-neutral-700 dark:text-neutral-300">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-500" /> Tipo de Apontamento *
              </Label>
              <SelectNative
                id="tipo_conflito"
                variant="amber"
                value={tipoConflito}
                onChange={(e) => setTipoConflito(e.target.value as TipoConflito)}
              >
                {TIPOS_CONFLITO_OPCOES.map((tc) => (
                  <option key={`tc-${tc}`} value={tc}>
                    {tc}
                  </option>
                ))}
              </SelectNative>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prioridade">Prioridade *</Label>
              <SelectNative
                id="prioridade"
                value={prioridade}
                onChange={(e) => setPrioridade(e.target.value as PrioridadeApontamento)}
              >
                <option value="Baixa">Baixo</option>
                <option value="Média">Médio</option>
                <option value="Alta">Alto</option>
              </SelectNative>
            </div>
          </div>

          {/* Seção de Disciplinas e Status */}
          <div className="space-y-3 p-3.5 rounded-xl bg-neutral-50/80 dark:bg-brand-bg/70 border border-neutral-200/80 dark:border-brand-surface">
            {/* Disciplina de Origem e Status Inicial */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="disciplina_origem" className="text-xs font-bold text-brand dark:text-neutral-200">
                  Disciplina de Origem * <span className="text-[11px] font-normal text-neutral-500">(quem detectou)</span>
                </Label>
                <SelectNative
                  id="disciplina_origem"
                  value={disciplinaOrigem}
                  onChange={(e) => setDisciplinaOrigem(e.target.value)}
                >
                  {DISCIPLINAS_OPCOES.map((d) => (
                    <option key={`origem-${d}`} value={d}>
                      {d}
                    </option>
                  ))}
                </SelectNative>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="status" className="text-xs font-bold text-brand dark:text-neutral-200">
                  Status Inicial *
                </Label>
                <SelectNative
                  id="status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as StatusApontamento)}
                >
                  <option value="Aberto">Aberto</option>
                  <option value="Resolvido">Resolvido</option>
                </SelectNative>
              </div>
            </div>

            {/* Disciplinas de Destino (Multi-Seleção com Toggle Chips) */}
            <div className="space-y-2 pt-2 border-t border-neutral-200/70 dark:border-brand-surface/70">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Label className="text-xs font-bold text-brand dark:text-neutral-200">
                    Disciplinas de Destino * <span className="text-[11px] font-normal text-neutral-500">(interferências / impactadas)</span>
                  </Label>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300 dark:border-rose-900/60">
                    {disciplinasDestino.length} selecionada{disciplinasDestino.length !== 1 ? 's' : ''}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={handleSelectAllDestinos}
                    className="font-semibold text-brand-accent-hover hover:underline cursor-pointer"
                  >
                    Marcar todas
                  </button>
                  <span className="text-neutral-300 dark:text-neutral-700">•</span>
                  <button
                    type="button"
                    onClick={handleClearDestinos}
                    className="font-semibold text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300 hover:underline cursor-pointer"
                  >
                    Limpar
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Clique nas disciplinas impactadas para marcar ou desmarcar (seleção múltipla):
              </p>

              {/* Grid de Chips / Botões de Alternância */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {DISCIPLINAS_OPCOES.map((d) => {
                  const isSelected = disciplinasDestino.includes(d);
                  const isOrigem = d === disciplinaOrigem;

                  return (
                    <button
                      key={`btn-dest-${d}`}
                      type="button"
                      onClick={() => handleToggleDestino(d)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-all border ${
                        isSelected
                          ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-700 shadow-xs font-bold'
                          : 'bg-white hover:bg-neutral-100 dark:bg-brand dark:hover:bg-brand-surface text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-brand-surface hover:border-rose-300 font-medium'
                      }`}
                      title={isSelected ? `Desmarcar ${d}` : `Marcar ${d}`}
                    >
                      {isSelected ? (
                        <Check className="h-3.5 w-3.5 stroke-[3] shrink-0" />
                      ) : (
                        <Plus className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                      )}
                      <span>{d}</span>
                      {isOrigem && (
                        <span
                          className={`text-[10px] px-1 py-0.2 rounded font-normal ${
                            isSelected
                              ? 'bg-rose-800 text-rose-100'
                              : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                          }`}
                        >
                          origem
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Descrição */}
          <div className="space-y-1.5">
            <Label htmlFor="descricao">Descrição Detalhada *</Label>
            <Textarea
              id="descricao"
              placeholder="Descreva o problema, localização no projeto/obra e recomendações..."
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              rows={3}
              required
              className="rounded-xl"
            />
          </div>

          {/* GALERIA 1: IMAGENS DO APONTAMENTO */}
          <div
            onClick={() => setPasteTarget('apontamento')}
            className={`space-y-3 pt-2 border rounded-2xl p-4 transition-all cursor-pointer ${
              activePasteTarget === 'apontamento'
                ? 'border-brand-accent dark:border-brand-accent bg-neutral-50/20 dark:bg-brand-accent/10 ring-2 ring-brand-accent/20'
                : 'border-neutral-200 dark:border-brand-surface hover:border-brand-accent/50'
            }`}
          >
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2 text-xs font-bold text-brand dark:text-neutral-200 uppercase tracking-wider">
                <Images className="h-4 w-4 text-brand-accent dark:text-brand-accent-light" />
                1. Fotos do Apontamento ({apontamentoImages.length})
              </Label>
              <button
                type="button"
                onClick={() => setPasteTarget('apontamento')}
                className={`text-[11px] px-2 py-0.5 rounded-full font-bold transition-colors flex items-center gap-1 ${
                  activePasteTarget === 'apontamento'
                    ? 'bg-brand-accent text-white shadow-2xs'
                    : 'bg-neutral-100 text-neutral-600 dark:bg-brand-surface dark:text-neutral-300'
                }`}
              >
                {activePasteTarget === 'apontamento' && <Check className="h-3 w-3" />} Alvo ativo do Ctrl + V
              </button>
            </div>

            {/* Inputs de Upload / URL */}
            <div className="flex items-center gap-2">
              <input
                type="file"
                ref={apontamentoFileInputRef}
                onChange={(e) => handleFilesSelect(e, 'apontamento')}
                accept="image/*"
                multiple
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  setPasteTarget('apontamento');
                  apontamentoFileInputRef.current?.click();
                }}
                className="text-xs h-9 gap-1.5 border-dashed border-brand-accent/40 dark:border-brand-accent/40 hover:border-brand-accent"
              >
                <Upload className="h-3.5 w-3.5 text-brand-accent" /> Anexar Fotos
              </Button>

              <div className="flex items-center gap-1.5 flex-1" onClick={(e) => e.stopPropagation()}>
                <Input
                  placeholder="Ou cole URL da foto..."
                  value={urlInputApontamento}
                  onChange={(e) => setUrlInputApontamento(e.target.value)}
                  onFocus={() => setPasteTarget('apontamento')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddUrlImage('apontamento', urlInputApontamento);
                    }
                  }}
                  className="h-9 text-xs rounded-xl"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleAddUrlImage('apontamento', urlInputApontamento)}
                  className="h-9 text-xs font-semibold"
                >
                  + Add URL
                </Button>
              </div>
            </div>

            {/* Grid/Galeria de Imagens Selecionadas do Apontamento */}
            {apontamentoImages.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 pt-2">
                {apontamentoImages.map((img, idx) => (
                  <div key={img.id} className="relative group rounded-lg overflow-hidden border border-brand-accent/30 bg-brand-bg aspect-square">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.previewUrl} alt={`Foto ${idx + 1}`} className="w-full h-full object-contain" />
                    <span className="absolute top-1 left-1 bg-brand/90 text-white text-[9px] font-mono px-1 rounded border border-brand-surface">
                      #{idx + 1}
                    </span>

                    {/* Botão de Rotação 90° */}
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        await handleRotateImage('apontamento', img.id);
                      }}
                      className="absolute bottom-1 right-1 bg-brand/90 text-white rounded p-1 hover:bg-brand-accent opacity-90 group-hover:opacity-100 transition-all shadow-md cursor-pointer"
                      title="Girar imagem 90° (Vertical ⟷ Horizontal)"
                    >
                      <RotateCw className="h-3 w-3" />
                    </button>

                    {/* Botão de Remover Foto */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveImage('apontamento', img.id);
                      }}
                      className="absolute top-1 right-1 bg-red-600 text-white rounded-full p-0.5 hover:bg-red-700 opacity-90 group-hover:opacity-100 transition-opacity cursor-pointer"
                      title="Remover foto"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 italic">
                Clique neste bloco e pressione <kbd className="font-mono bg-neutral-200 dark:bg-brand-surface px-1 rounded">Ctrl + V</kbd> para colar prints do problema.
              </p>
            )}
          </div>

          {/* GALERIA 2: GUIA SOLUÇÃO & IMAGENS DA SOLUÇÃO */}
          <div
            onClick={() => setPasteTarget('solucao')}
            className={`space-y-3 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 rounded-2xl border transition-all cursor-pointer ${
              activePasteTarget === 'solucao'
                ? 'border-emerald-500 dark:border-emerald-600 ring-2 ring-emerald-500/30'
                : 'border-emerald-200 dark:border-emerald-800/40 hover:border-emerald-400'
            }`}
          >
            <div className="flex items-center justify-between">
              <Label htmlFor="solucao" className="flex items-center gap-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-300 uppercase tracking-wider">
                <Lightbulb className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> 2. Guia de Solução & Fotos da Solução ({solucaoImages.length})
              </Label>
              <button
                type="button"
                onClick={() => setPasteTarget('solucao')}
                className={`text-[11px] px-2 py-0.5 rounded-full font-bold transition-colors flex items-center gap-1 ${
                  activePasteTarget === 'solucao'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200'
                }`}
              >
                {activePasteTarget === 'solucao' && <Check className="h-3 w-3" />} Alvo ativo do Ctrl + V
              </button>
            </div>

            <Textarea
              id="solucao"
              placeholder="Descreva a solução técnica recomendada, alteração de traçado ou diretriz de engenharia..."
              value={solucao}
              onChange={(e) => setSolucao(e.target.value)}
              onFocus={() => setPasteTarget('solucao')}
              rows={2}
              className="border-emerald-200 dark:border-emerald-800/60 bg-white dark:bg-neutral-950 rounded-xl text-xs"
            />

            {/* Area de Dropzone/Upload para Imagens da Solucao */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={solucaoFileInputRef}
                  onChange={(e) => handleFilesSelect(e, 'solucao')}
                  accept="image/*"
                  multiple
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPasteTarget('solucao');
                    solucaoFileInputRef.current?.click();
                  }}
                  className="text-xs h-8 gap-1 border-dashed border-emerald-300 dark:border-emerald-800 hover:border-emerald-500 bg-white dark:bg-neutral-950 text-emerald-800 dark:text-emerald-200"
                >
                  <Upload className="h-3 w-3 text-emerald-600" /> Anexar Fotos da Solução
                </Button>

                <div className="flex items-center gap-1 flex-1" onClick={(e) => e.stopPropagation()}>
                  <Input
                    placeholder="URL da foto da solução..."
                    value={urlInputSolucao}
                    onChange={(e) => setUrlInputSolucao(e.target.value)}
                    onFocus={() => setPasteTarget('solucao')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddUrlImage('solucao', urlInputSolucao);
                      }
                    }}
                    className="h-8 text-xs rounded-xl bg-white dark:bg-neutral-950"
                  />
                  <Button
                    type="button"
                    variant="emerald"
                    size="sm"
                    onClick={() => handleAddUrlImage('solucao', urlInputSolucao)}
                    className="h-8 text-xs font-semibold"
                  >
                    + Add
                  </Button>
                </div>
              </div>

              {/* Grid de Fotos da Solução */}
              {solucaoImages.length > 0 ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 pt-1">
                  {solucaoImages.map((img, idx) => (
                    <div key={img.id} className="relative group rounded-lg overflow-hidden border border-emerald-300 dark:border-emerald-800 bg-brand-bg aspect-square">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.previewUrl} alt={`Foto Solução ${idx + 1}`} className="w-full h-full object-contain" />
                      <span className="absolute top-1 left-1 bg-brand/90 text-white text-[9px] font-mono px-1 rounded border border-brand-surface">
                        Solução #{idx + 1}
                      </span>

                      {/* Botão de Rotação 90° */}
                      <button
                        type="button"
                        onClick={async (e) => {
                          e.stopPropagation();
                          await handleRotateImage('solucao', img.id);
                        }}
                        className="absolute bottom-1 right-1 bg-brand/90 text-white rounded p-1 hover:bg-emerald-600 opacity-90 group-hover:opacity-100 transition-all shadow-md cursor-pointer"
                        title="Girar imagem 90° (Vertical ⟷ Horizontal)"
                      >
                        <RotateCw className="h-3 w-3" />
                      </button>

                      {/* Botão de Remover Foto */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveImage('solucao', img.id);
                        }}
                        className="absolute top-1 right-1 bg-red-600 text-white rounded-full p-0.5 hover:bg-red-700 opacity-90 group-hover:opacity-100 transition-opacity cursor-pointer"
                        title="Remover foto"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 italic">
                  Clique neste bloco verde e pressione <kbd className="font-mono bg-emerald-100 dark:bg-emerald-900 px-1 rounded">Ctrl + V</kbd> para colar prints da Solução.
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="mt-6 flex flex-col sm:flex-row gap-2 justify-between items-center">
            {uploadStatusText ? (
              <div className="flex items-center gap-2 text-xs text-brand-accent dark:text-brand-accent-light font-bold">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{uploadStatusText}</span>
              </div>
            ) : (
              <span className="text-[11px] text-neutral-400 hidden sm:inline font-medium">
                * Campos obrigatórios
              </span>
            )}

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
                Cancelar
              </Button>
              <Button type="submit" variant="brand" disabled={isSubmitting} className="font-bold cursor-pointer">
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
                  </>
                ) : isEditing ? (
                  <>
                    <Save className="h-4 w-4" /> Salvar Alterações
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" /> Cadastrar Apontamento
                  </>
                )}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
