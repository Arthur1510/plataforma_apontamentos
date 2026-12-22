"use client";

import React, { useState, useEffect, useRef } from 'react';
import {
  Contrato,
  NovoContrato,
  Obra,
  Fornecedor,
  Disciplina,
  Subdisciplina,
  CategoriaContrato,
  ItemOrcamento,
  ApropriacaoContrato,
  ReferenciaApropriacao,
} from '@/types/orcamento';
import {
  formatCurrency,
  getCanonicalObra,
  normalizeText,
  resolverLinhaApropriacao,
  chaveApropriacao,
  congelarRateioAditivos,
  getChavesReferenciadasPorAditivos,
} from '@/lib/orcamento-utils';

// Parcela em edição no formulário (nova = subdisciplina digitada, ainda fora do cadastro)
type ParcelaForm = ApropriacaoContrato & { nova?: boolean };
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { X, Briefcase, DollarSign, AlertTriangle, Split, Plus, Trash2, Wand2 } from 'lucide-react';

interface ContratoFormModalProps {
  contratoParaEditar: Contrato | null;
  contratos?: Contrato[];
  orcamentos?: ItemOrcamento[];
  obras: Obra[];
  fornecedores: Fornecedor[];
  disciplinas: Disciplina[];
  subdisciplinas: Subdisciplina[];
  onCriarSubdisciplinas?: (refs: ReferenciaApropriacao[]) => void;
  isOpen: boolean;
  onClose: () => void;
  onSalvar: (contrato: Contrato | (NovoContrato & { id?: string })) => void;
}

export function ContratoFormModal({
  contratoParaEditar,
  contratos,
  orcamentos = [],
  obras,
  fornecedores,
  disciplinas,
  subdisciplinas,
  onCriarSubdisciplinas,
  isOpen,
  onClose,
  onSalvar,
}: ContratoFormModalProps) {
  const [formData, setFormData] = useState<{
    id: string;
    num_sienge: string;
    empresa: string;
    obra: string;
    disciplina: string;
    subdisciplina: string;
    valor_contrato: number;
    categoria: CategoriaContrato;
  }>({
    id: '',
    num_sienge: '',
    empresa: '',
    obra: '',
    disciplina: '',
    subdisciplina: '',
    valor_contrato: 0,
    categoria: 'Projeto',
  });

  // Apropriação (rateio) entre subdisciplinas / linhas do orçamento
  const [usarRateio, setUsarRateio] = useState(false);
  const [parcelas, setParcelas] = useState<ParcelaForm[]>([]);

  const prevOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = isOpen && !prevOpenRef.current;
    prevOpenRef.current = isOpen;

    if (!isOpen) return;

    if (justOpened || contratoParaEditar) {
      if (contratoParaEditar) {
        setFormData({
          id: contratoParaEditar.id,
          num_sienge: contratoParaEditar.num_sienge || '',
          empresa: contratoParaEditar.empresa,
          obra: contratoParaEditar.obra,
          disciplina: contratoParaEditar.disciplina,
          subdisciplina: contratoParaEditar.subdisciplina,
          valor_contrato: contratoParaEditar.valor_contrato,
          categoria: contratoParaEditar.categoria || 'Projeto',
        });
        const aprop = (contratoParaEditar.apropriacoes || []).map((a) => ({ ...a }));
        setParcelas(aprop);
        setUsarRateio(aprop.length > 0);
      } else if (justOpened) {
        setFormData({
          id: '',
          num_sienge: '',
          empresa: fornecedores[0]?.fornecedor || '',
          obra: obras[0]?.codigo || '',
          disciplina: disciplinas[0]?.disciplina || '',
          subdisciplina: '',
          valor_contrato: 0,
          categoria: 'Projeto',
        });
        setParcelas([]);
        setUsarRateio(false);
      }
    }
  }, [contratoParaEditar, isOpen]);

  if (!isOpen) return null;

  // --- Rateio ---
  // As parcelas somam o valor ORIGINAL (sem aditivos); na edição, o campo de valor mostra o valor vigente.
  const totalAditivosEdicao = contratoParaEditar
    ? (contratoParaEditar.aditivos || []).reduce((acc, a) => acc + (Number(a.valor) || 0), 0)
    : 0;
  const valorBaseRateio =
    Number(formData.valor_contrato) - totalAditivosEdicao > 0
      ? Number(formData.valor_contrato) - totalAditivosEdicao
      : Number(formData.valor_contrato) || 0;
  const totalRateado = parcelas.reduce((acc, p) => acc + (Number(p.valor) || 0), 0);
  // Parcelas que recebem valor de aditivo (direcionado ou rateio congelado, incluindo o que será congelado
  // ao salvar): podem ter valor original zero e não podem ser removidas
  // Também protege parcelas que já receberam medição (direta, congelada, ou rateada e que será congelada ao salvar)
  const chavesComAditivo = (() => {
    if (!contratoParaEditar) return new Set<string>();
    const chaves = getChavesReferenciadasPorAditivos(congelarRateioAditivos(contratoParaEditar));
    (contratoParaEditar.chaves_com_medicao || []).forEach((ch) => chaves.add(ch));
    if ((Number(contratoParaEditar.medido_sem_apropriacao) || 0) > 0.005) {
      (contratoParaEditar.apropriacoes || [])
        .filter((a) => Number(a.valor) > 0)
        .forEach((a) => chaves.add(chaveApropriacao(a)));
    }
    return chaves;
  })();
  const parcelaTemAditivo = (p: ApropriacaoContrato) =>
    Boolean(p.disciplina) && chavesComAditivo.has(chaveApropriacao(p));
  const diferencaRateio = valorBaseRateio - totalRateado;
  const rateioFechado = Math.abs(diferencaRateio) < 0.01;

  const canonObraForm = getCanonicalObra(formData.obra, obras);
  const linhasDaObra = orcamentos.filter(
    (o) => getCanonicalObra(o.obra || o.nome_obra, obras) === canonObraForm
  );

  // Subdisciplinas disponíveis para uma disciplina: cadastro + linhas do orçamento da obra
  const opcoesSubdisciplina = (disciplina: string): string[] => {
    const disc = normalizeText(disciplina);
    const set = new Map<string, string>();
    subdisciplinas
      .filter((s) => normalizeText(s.disciplina) === disc)
      .forEach((s) => set.set(normalizeText(s.subdisciplina), s.subdisciplina));
    linhasDaObra
      .filter((o) => normalizeText(o.disciplina) === disc && o.subdisciplina)
      .forEach((o) => {
        if (!set.has(normalizeText(o.subdisciplina))) set.set(normalizeText(o.subdisciplina), o.subdisciplina);
      });
    return Array.from(set.values());
  };

  const atualizarParcela = (idx: number, patch: Partial<ParcelaForm>) => {
    setParcelas((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  };

  const adicionarParcela = () => {
    setParcelas((prev) => [...prev, { disciplina: formData.disciplina, subdisciplina: '', valor: 0 }]);
  };

  // Preenche com as linhas do orçamento da obra para a disciplina selecionada,
  // rateando o valor proporcionalmente ao orçamento base de cada linha.
  const preencherComOrcamento = () => {
    const disc = normalizeText(formData.disciplina);
    const linhas = linhasDaObra.filter((o) => normalizeText(o.disciplina) === disc && o.status !== 'Cancelado');
    if (linhas.length === 0) {
      alert(`Não há linhas de orçamento de ${formData.disciplina || 'esta disciplina'} na obra ${formData.obra}.`);
      return;
    }
    const totalBase = linhas.reduce((acc, o) => acc + (Number(o.orcamento_base) || 0), 0);
    let acumulado = 0;
    const novas = linhas.map((o, i) => {
      const peso = totalBase > 0 ? (Number(o.orcamento_base) || 0) / totalBase : 1 / linhas.length;
      const valor =
        i === linhas.length - 1
          ? Math.round((valorBaseRateio - acumulado) * 100) / 100
          : Math.round(valorBaseRateio * peso * 100) / 100;
      acumulado += valor;
      return { disciplina: o.disciplina, subdisciplina: o.subdisciplina || o.disciplina, valor };
    });
    // Mantém as parcelas que recebem aditivo direcionado e não vieram do orçamento
    const chavesNovas = new Set(novas.map((n) => chaveApropriacao(n)));
    const mantidas = parcelas.filter((p) => parcelaTemAditivo(p) && !chavesNovas.has(chaveApropriacao(p)));
    setParcelas([...novas, ...mantidas.map((p) => ({ ...p, valor: 0 }))]);
  };

  // Filtrar subdisciplinas pela disciplina selecionada
  const subdisciplinasFiltradas = subdisciplinas.filter(
    (s) => !formData.disciplina || s.disciplina.toUpperCase() === formData.disciplina.toUpperCase()
  );

  const handleFornecedorChange = (empresaNome: string) => {
    const f = fornecedores.find((forn) => forn.fornecedor === empresaNome);
    const fTipo = f?.tipo?.toUpperCase() || '';
    const empUpper = empresaNome.toUpperCase();

    let novaCategoria: CategoriaContrato | null = null;
    if (
      empUpper === 'TAXAS' ||
      fTipo.includes('LEGALIZA')
    ) {
      novaCategoria = 'Legalização';
    } else if (fTipo.includes('QUALIDADE')) {
      novaCategoria = 'Qualidade';
    } else if (fTipo.includes('ORÇAMENTO') || fTipo.includes('ORCAMENTO')) {
      novaCategoria = 'Orçamento';
    } else if (fTipo.includes('NEGÓCIO') || fTipo.includes('NEGOCIO')) {
      novaCategoria = 'Novos Negócios';
    } else if (fTipo.includes('OBRA')) {
      novaCategoria = 'Obra';
    }

    setFormData((prev) => ({
      ...prev,
      empresa: empresaNome,
      // NUNCA sobrescrever o num_sienge digitado pelo usuário com o id_sienge do fornecedor!
      disciplina: f?.tipo ? f.tipo : prev.disciplina,
      categoria: novaCategoria || prev.categoria,
    }));
  };

  // Verificação de duplicidade em tempo real
  const contratoDuplicado = (contratos || []).find((c) => {
    if (contratoParaEditar && c.id === contratoParaEditar.id) return false;
    if (!formData.empresa || !formData.obra || formData.valor_contrato <= 0) return false;
    const sameEmpresa = c.empresa.trim().toLowerCase() === formData.empresa.trim().toLowerCase();
    const sameObra = c.obra.trim().toLowerCase() === formData.obra.trim().toLowerCase();
    const sameValor = Math.abs(c.valor_contrato - Number(formData.valor_contrato)) < 0.01;
    return sameEmpresa && sameObra && sameValor;
  });

  const contratoMesmoSienge = (contratos || []).find((c) => {
    if (contratoParaEditar && c.id === contratoParaEditar.id) return false;
    if (!formData.num_sienge || formData.num_sienge.trim() === '') return false;
    return (c.num_sienge || '').trim() === formData.num_sienge.trim();
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.empresa || !formData.obra || formData.valor_contrato <= 0) {
      alert('Por favor, preencha a empresa, obra e um valor de contrato válido.');
      return;
    }

    let apropriacoes: ApropriacaoContrato[] = [];
    if (usarRateio) {
      apropriacoes = parcelas
        .filter((p) => Number(p.valor) > 0 || parcelaTemAditivo(p))
        .map((p) => ({
          disciplina: (p.disciplina || formData.disciplina).trim(),
          subdisciplina: (p.subdisciplina || p.disciplina || formData.disciplina).trim(),
          valor: Math.round(Number(p.valor) * 100) / 100,
        }));
      if (apropriacoes.length === 0) {
        alert('O rateio está ativo, mas nenhuma parcela tem valor. Preencha as parcelas ou desative o rateio.');
        return;
      }
      const chaves = apropriacoes.map((a) => `${normalizeText(a.disciplina)}__${normalizeText(a.subdisciplina)}`);
      if (new Set(chaves).size !== chaves.length) {
        alert('Há subdisciplinas repetidas no rateio. Junte os valores numa única parcela.');
        return;
      }
      if (!rateioFechado) {
        alert(
          `A soma do rateio (${formatCurrency(totalRateado)}) precisa ser igual ao valor original do contrato (${formatCurrency(valorBaseRateio)}).\n\n` +
            `Ajuste o valor das parcelas, ou clique em "Usar a soma como valor do contrato" abaixo do rateio.`
        );
        return;
      }
      if (apropriacoes.some((a) => !a.subdisciplina || !a.disciplina)) {
        alert('Há parcela sem disciplina ou subdisciplina.');
        return;
      }
      // Subdisciplinas digitadas que ainda não existem no cadastro são cadastradas
      const cadastradas = new Set(
        subdisciplinas.map((sd) => `${normalizeText(sd.disciplina)}__${normalizeText(sd.subdisciplina)}`)
      );
      const novasSubs = apropriacoes
        .filter((a) => normalizeText(a.subdisciplina) !== normalizeText(a.disciplina))
        .filter((a) => !cadastradas.has(`${normalizeText(a.disciplina)}__${normalizeText(a.subdisciplina)}`))
        .map((a) => ({ disciplina: a.disciplina, subdisciplina: a.subdisciplina }));
      if (novasSubs.length > 0) onCriarSubdisciplinas?.(novasSubs);
    }

    if (contratoMesmoSienge) {
      const confirma = confirm(
        `Atenção: Já existe o contrato ${contratoMesmoSienge.id} cadastrado com o Nº Sienge "${formData.num_sienge}" (${contratoMesmoSienge.empresa} na obra ${contratoMesmoSienge.obra}).\n\nDeseja realmente cadastrar outro contrato com este mesmo número Sienge?`
      );
      if (!confirma) return;
    }

    if (contratoDuplicado) {
      const confirma = confirm(
        `Aviso de Duplicidade:\nJá existe o contrato ${contratoDuplicado.id} cadastrado para "${contratoDuplicado.empresa}" na obra "${contratoDuplicado.obra}" com o mesmo valor de ${formatCurrency(contratoDuplicado.valor_contrato)} (${contratoDuplicado.disciplina}).\n\nDeseja realmente cadastrar um novo contrato avulso ou prefere cancelar para verificar?`
      );
      if (!confirma) return;
    }

    onSalvar({
      id: formData.id || undefined,
      num_sienge: formData.num_sienge,
      empresa: formData.empresa,
      obra: formData.obra,
      disciplina: formData.disciplina,
      subdisciplina: usarRateio ? formData.disciplina : formData.subdisciplina || formData.disciplina,
      valor_contrato: Number(formData.valor_contrato),
      categoria: formData.categoria,
      apropriacoes,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in-0">
      <div
        className={`bg-white dark:bg-brand rounded-2xl border border-slate-200 dark:border-brand-surface w-full shadow-2xl overflow-hidden max-h-[94vh] flex flex-col ${
          usarRateio ? 'max-w-3xl' : 'max-w-lg'
        }`}
      >
        {/* Header */}
        <div className="p-5 border-b border-neutral-100 dark:border-brand-surface flex items-center justify-between bg-neutral-50/50 dark:bg-brand-deep">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-brand-accent/15 text-brand-accent dark:text-brand-accent-light">
              <Briefcase className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-neutral-900 dark:text-white text-base">
                {contratoParaEditar ? 'Editar Contrato' : 'Novo Contrato'}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Preencha os dados do contrato com o fornecedor
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-8 w-8 text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            {/* ID Contrato (se novo pode ser gerado automático) */}
            <div>
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                Código Contrato (ID)
              </label>
              <Input
                value={formData.id}
                onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                placeholder="Ex: CT062 (ou automático)"
                className="text-xs h-9 rounded-xl bg-neutral-50 dark:bg-brand-surface"
              />
            </div>

            {/* Número Sienge */}
            <div>
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                Nº Contrato Sienge
              </label>
              <Input
                value={formData.num_sienge}
                onChange={(e) => setFormData({ ...formData, num_sienge: e.target.value })}
                placeholder="Ex: 593"
                className="text-xs h-9 rounded-xl bg-neutral-50 dark:bg-brand-surface"
              />
              <p className="text-[10px] text-neutral-400 dark:text-neutral-500 mt-1">
                Nº do contrato gerado no Sienge
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Obra */}
            <div>
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                Obra *
              </label>
              <select
                value={formData.obra}
                onChange={(e) => setFormData({ ...formData, obra: e.target.value })}
                className="w-full text-xs font-semibold px-3 py-2 rounded-xl bg-neutral-50 dark:bg-brand-surface border border-neutral-200 dark:border-brand-surface text-neutral-800 dark:text-neutral-100 h-9"
                required
              >
                {obras.map((o) => (
                  <option key={o.id} value={o.codigo}>
                    {o.codigo} - {o.nome}
                  </option>
                ))}
              </select>
            </div>

            {/* Fornecedor / Empresa */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Empresa / Fornecedor *
                </label>
                {fornecedores.find((f) => f.fornecedor === formData.empresa)?.id_sienge && (
                  <span className="text-[10px] font-medium text-neutral-400 dark:text-neutral-400">
                    Credor #{fornecedores.find((f) => f.fornecedor === formData.empresa)?.id_sienge}
                  </span>
                )}
              </div>
              <select
                value={formData.empresa}
                onChange={(e) => handleFornecedorChange(e.target.value)}
                className="w-full text-xs font-semibold px-3 py-2 rounded-xl bg-neutral-50 dark:bg-brand-surface border border-neutral-200 dark:border-brand-surface text-neutral-800 dark:text-neutral-100 h-9"
                required
              >
                {fornecedores.map((f) => (
                  <option key={f.id} value={f.fornecedor}>
                    {f.fornecedor} {f.tipo ? `(${f.tipo})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Disciplina */}
            <div>
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                Disciplina
              </label>
              <select
                value={formData.disciplina}
                onChange={(e) => setFormData({ ...formData, disciplina: e.target.value, subdisciplina: '' })}
                className="w-full text-xs font-semibold px-3 py-2 rounded-xl bg-neutral-50 dark:bg-brand-surface border border-neutral-200 dark:border-brand-surface text-neutral-800 dark:text-neutral-100 h-9"
              >
                {disciplinas.map((d) => (
                  <option key={d.id} value={d.disciplina}>
                    {d.disciplina}
                  </option>
                ))}
              </select>
            </div>

            {/* Subdisciplina */}
            <div>
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                Subdisciplina
              </label>
              <select
                value={usarRateio ? '' : formData.subdisciplina}
                onChange={(e) => setFormData({ ...formData, subdisciplina: e.target.value })}
                disabled={usarRateio}
                className="w-full text-xs font-semibold px-3 py-2 rounded-xl bg-slate-50 dark:bg-brand-surface border border-slate-200 dark:border-brand-surface text-slate-800 dark:text-slate-100 h-9 disabled:opacity-50"
              >
                <option value="">{usarRateio ? 'Definida pelo rateio abaixo' : 'Selecione ou igual à disciplina'}</option>
                {subdisciplinasFiltradas.map((s) => (
                  <option key={s.id} value={s.subdisciplina}>
                    {s.subdisciplina}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Categoria */}
            <div>
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                Tipo / Categoria *
              </label>
              <select
                value={formData.categoria}
                onChange={(e) => setFormData({ ...formData, categoria: e.target.value as CategoriaContrato })}
                className="w-full text-xs font-semibold px-3 py-2 rounded-xl bg-neutral-50 dark:bg-brand-surface border border-neutral-200 dark:border-brand-surface text-neutral-800 dark:text-neutral-100 h-9"
              >
                <option value="Projeto">Projeto (Projetos / Eng.)</option>
                <option value="Legalização">Legalização (Taxas / Órgãos)</option>
                <option value="Qualidade">Qualidade (Controle / Inspeção)</option>
                <option value="Orçamento">Orçamento (Planejamento / Custos)</option>
                <option value="Novos Negócios">Novos Negócios (Comercial / Novos Negócios)</option>
                <option value="Obra">Obra (Execução / Obras Civis)</option>
              </select>
            </div>

            {/* Valor do Contrato */}
            <div>
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                Valor Total (R$) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-400">
                  R$
                </span>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.valor_contrato || ''}
                  onChange={(e) => setFormData({ ...formData, valor_contrato: parseFloat(e.target.value) || 0 })}
                  placeholder="0.00"
                  className="pl-9 text-xs h-9 rounded-xl bg-neutral-50 dark:bg-brand-surface font-bold"
                  required
                />
              </div>
            </div>
          </div>

          {/* Apropriação (rateio) entre subdisciplinas */}
          <div className="rounded-xl border border-slate-200 dark:border-brand-surface p-3 space-y-3">
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={usarRateio}
                onChange={(e) => {
                  setUsarRateio(e.target.checked);
                  if (e.target.checked && parcelas.length === 0) preencherComOrcamento();
                }}
                className="mt-0.5 accent-brand-accent"
              />
              <span>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Split className="h-3.5 w-3.5 text-brand-accent" /> Ratear entre várias subdisciplinas
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                  Um único contrato distribuído entre linhas do orçamento. Medições, aditivos e distrato são
                  rateados na mesma proporção.
                </span>
              </span>
            </label>

            {usarRateio && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={preencherComOrcamento} className="text-[11px] h-7 gap-1">
                    <Wand2 className="h-3.5 w-3.5" /> Preencher com o orçamento de {formData.disciplina || 'disciplina'}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={adicionarParcela} className="text-[11px] h-7 gap-1">
                    <Plus className="h-3.5 w-3.5" /> Adicionar parcela
                  </Button>
                </div>

                {parcelas.length === 0 ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Nenhuma parcela. Adicione ou preencha com o orçamento.</p>
                ) : (
                  <div className="space-y-1.5">
                    {parcelas.map((p, idx) => {
                      const linha = p.disciplina ? resolverLinhaApropriacao(p, linhasDaObra) : null;
                      const subs = opcoesSubdisciplina(p.disciplina);
                      return (
                        <div key={idx} className="grid grid-cols-12 gap-1.5 items-start">
                          <select
                            value={p.disciplina}
                            onChange={(e) => atualizarParcela(idx, { disciplina: e.target.value, subdisciplina: '' })}
                            className="col-span-3 text-[11px] font-semibold px-2 rounded-lg bg-slate-50 dark:bg-brand-surface border border-slate-200 dark:border-brand-surface text-slate-800 dark:text-slate-100 h-8"
                          >
                            <option value="">Disciplina</option>
                            {disciplinas.map((d) => (
                              <option key={d.id} value={d.disciplina}>
                                {d.disciplina}
                              </option>
                            ))}
                            {p.disciplina && !disciplinas.some((d) => normalizeText(d.disciplina) === normalizeText(p.disciplina)) && (
                              <option value={p.disciplina}>{p.disciplina}</option>
                            )}
                          </select>
                          {p.nova ? (
                            <div className="col-span-4 relative">
                              <Input
                                value={p.subdisciplina}
                                onChange={(e) => atualizarParcela(idx, { subdisciplina: e.target.value.toUpperCase() })}
                                placeholder="Nova subdisciplina"
                                autoFocus
                                className="text-[11px] h-8 rounded-lg bg-slate-50 dark:bg-brand-surface font-semibold pr-12"
                              />
                              <button
                                type="button"
                                onClick={() => atualizarParcela(idx, { nova: false, subdisciplina: '' })}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-brand-accent hover:underline"
                              >
                                lista
                              </button>
                            </div>
                          ) : (
                            <select
                              value={p.subdisciplina}
                              onChange={(e) =>
                                e.target.value === '__nova__'
                                  ? atualizarParcela(idx, { nova: true, subdisciplina: '' })
                                  : atualizarParcela(idx, { subdisciplina: e.target.value })
                              }
                              className="col-span-4 text-[11px] font-semibold px-2 rounded-lg bg-slate-50 dark:bg-brand-surface border border-slate-200 dark:border-brand-surface text-slate-800 dark:text-slate-100 h-8"
                            >
                              <option value="">Igual à disciplina</option>
                              {subs.map((sub) => (
                                <option key={sub} value={sub}>
                                  {sub}
                                </option>
                              ))}
                              {p.subdisciplina && !subs.some((sub) => normalizeText(sub) === normalizeText(p.subdisciplina)) && (
                                <option value={p.subdisciplina}>{p.subdisciplina}</option>
                              )}
                              <option value="__nova__">+ Nova subdisciplina…</option>
                            </select>
                          )}
                          <div className="col-span-3 relative">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">R$</span>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              value={p.valor || ''}
                              onChange={(e) => atualizarParcela(idx, { valor: parseFloat(e.target.value) || 0 })}
                              className="pl-7 text-[11px] h-8 rounded-lg bg-slate-50 dark:bg-brand-surface font-bold"
                            />
                          </div>
                          <span className="col-span-1 text-[10px] text-slate-500 text-right pt-2 font-mono">
                            {valorBaseRateio > 0 ? `${Math.round(((Number(p.valor) || 0) / valorBaseRateio) * 100)}%` : '-'}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={parcelaTemAditivo(p)}
                            title={parcelaTemAditivo(p) ? 'Esta parcela já recebeu aditivo ou medição e não pode ser removida (o valor original pode ser alterado)' : 'Remover parcela'}
                            onClick={() => setParcelas((prev) => prev.filter((_, i) => i !== idx))}
                            className="col-span-1 h-8 w-8 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                          <p
                            className={`col-span-12 text-[10px] -mt-0.5 pl-1 ${
                              linha ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {linha
                              ? `→ linha do orçamento: ${linha.disciplina} › ${linha.subdisciplina} (base ${formatCurrency(linha.orcamento_base)})${
                                  linha.origem === 'nao_orcado' ? ' · NÃO ORÇADO' : ''
                                }`
                              : '→ sem linha no orçamento desta obra: ao salvar, será oferecido criar uma linha "Não orçado" (base R$ 0)'}
                            {parcelaTemAditivo(p) && ' · já tem aditivo ou medição (não pode ser removida)'}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div
                  className={`flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg text-[11px] font-semibold ${
                    rateioFechado
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                      : 'bg-amber-500/10 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  <span>
                    Rateado {formatCurrency(totalRateado)} de {formatCurrency(valorBaseRateio)}
                    {totalAditivosEdicao !== 0 && ' (valor original, sem aditivos)'}
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    {rateioFechado
                      ? 'Rateio fechado'
                      : diferencaRateio > 0
                      ? `Falta ratear ${formatCurrency(diferencaRateio)}`
                      : `Excede em ${formatCurrency(-diferencaRateio)}`}
                    {!rateioFechado && totalRateado > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            valor_contrato: Math.round((totalRateado + totalAditivosEdicao) * 100) / 100,
                          }))
                        }
                        title="Ajusta o valor do contrato para a soma das parcelas"
                        className="px-2 py-0.5 rounded-md border border-current/40 hover:bg-amber-500/20 underline-offset-2"
                      >
                        Usar a soma como valor do contrato
                      </button>
                    )}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Alertas visuais de Duplicidade em tempo real */}
          {contratoMesmoSienge && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
              <div>
                <p className="font-bold">Aviso: Nº Sienge já utilizado</p>
                <p className="text-[11px] mt-0.5 leading-tight">
                  O contrato <strong>{contratoMesmoSienge.id}</strong> ({contratoMesmoSienge.empresa} na obra {contratoMesmoSienge.obra}) já possui o Nº Sienge "{formData.num_sienge}".
                </p>
              </div>
            </div>
          )}

          {contratoDuplicado && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
              <div>
                <p className="font-bold">Aviso: Possível contrato duplicado</p>
                <p className="text-[11px] mt-0.5 leading-tight">
                  Já existe o contrato <strong>{contratoDuplicado.id}</strong> ({contratoDuplicado.empresa} na obra {contratoDuplicado.obra}) com o mesmo valor de {formatCurrency(contratoDuplicado.valor_contrato)}.
                </p>
              </div>
            </div>
          )}

          {/* Botões */}
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-neutral-100 dark:border-brand-surface">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              size="sm"
              className="bg-brand-accent hover:bg-brand-accent-hover text-white text-xs font-bold"
            >
              {contratoParaEditar ? 'Atualizar Contrato' : 'Cadastrar Contrato'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
