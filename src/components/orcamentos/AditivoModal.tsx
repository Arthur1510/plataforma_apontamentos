"use client";

import React, { useState, useEffect } from 'react';
import {
  Contrato,
  AditivoContrato,
  TipoAditivo,
  ItemOrcamento,
  Obra,
  Disciplina,
  Subdisciplina,
  ReferenciaApropriacao,
} from '@/types/orcamento';
import {
  formatCurrency,
  getCanonicalObra,
  normalizeText,
  resolverApropriacoes,
  resolverLinhaApropriacao,
  getOrcamentoPrincipalDoContrato,
} from '@/lib/orcamento-utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  X,
  FilePlus2,
  DollarSign,
  Calendar,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  Split,
} from 'lucide-react';

interface AditivoModalProps {
  contrato: Contrato | null;
  orcamentos?: ItemOrcamento[];
  obras?: Obra[];
  disciplinas?: Disciplina[];
  subdisciplinas?: Subdisciplina[];
  onCriarSubdisciplinas?: (refs: ReferenciaApropriacao[]) => void;
  isOpen: boolean;
  onClose: () => void;
  onSalvarAditivo: (contratoId: string, aditivo: Omit<AditivoContrato, 'id' | 'contrato_id'>) => void;
}

export function AditivoModal({
  contrato,
  orcamentos = [],
  obras = [],
  disciplinas = [],
  subdisciplinas = [],
  onCriarSubdisciplinas,
  isOpen,
  onClose,
  onSalvarAditivo,
}: AditivoModalProps) {
  const [tipo, setTipo] = useState<TipoAditivo>('Valor');
  const [isAcrescimo, setIsAcrescimo] = useState(true);
  const [valorInput, setValorInput] = useState<string>('');
  const [dataInput, setDataInput] = useState<string>(new Date().toISOString().split('T')[0]);
  const [novoPrazoInput, setNovoPrazoInput] = useState<string>('');
  const [descricaoInput, setDescricaoInput] = useState<string>('');
  // Destino do valor: '' = proporcional / linha atual; 'p:<chave>' parcela; 'o:<id>' outra linha; '__nova__'
  const [destino, setDestino] = useState<string>('');
  const [novaDisciplina, setNovaDisciplina] = useState<string>('');
  const [novaSubdisciplina, setNovaSubdisciplina] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      setTipo('Valor');
      setIsAcrescimo(true);
      setValorInput('');
      setDataInput(new Date().toISOString().split('T')[0]);
      setNovoPrazoInput('');
      setDescricaoInput('');
      setDestino('');
      setNovaDisciplina(contrato?.disciplina || '');
      setNovaSubdisciplina('');
    }
  }, [isOpen, contrato?.disciplina]);

  if (!isOpen || !contrato) return null;

  const proximoNumero = (contrato.aditivos?.length || 0) + 1;
  const valorNumerico = parseFloat(valorInput) || 0;
  const valorFinalAditivo = (tipo === 'Valor' || tipo === 'Misto')
    ? (isAcrescimo ? Math.abs(valorNumerico) : -Math.abs(valorNumerico))
    : 0;

  const valorOriginal = contrato.valor_original ?? contrato.valor_contrato;
  const somaAditivosAtuais = (contrato.aditivos || []).reduce((acc, a) => acc + (a.valor || 0), 0);
  const novoValorContrato = valorOriginal + somaAditivosAtuais + valorFinalAditivo;
  const novoSaldoAMedir = Math.max(0, novoValorContrato - (contrato.valor_medido || 0));

  // --- Destino do valor (aditivo direcionado) ---
  const canonObra = getCanonicalObra(contrato.obra, obras);
  const linhasDaObra = orcamentos.filter((o) => getCanonicalObra(o.obra || o.nome_obra, obras) === canonObra);
  const parcelas = resolverApropriacoes(contrato, linhasDaObra, obras);
  const isRateado = parcelas.length > 0;
  const linhaPrincipal = isRateado ? undefined : getOrcamentoPrincipalDoContrato(contrato, linhasDaObra, obras);
  const idsJaAtendidos = new Set(
    isRateado ? parcelas.map((p) => p.orcamento?.id).filter(Boolean) : linhaPrincipal ? [linhaPrincipal.id] : []
  );
  const outrasLinhas = linhasDaObra.filter((o) => !idsJaAtendidos.has(o.id) && o.status !== 'Cancelado');

  const destinoRef: ReferenciaApropriacao | null = (() => {
    if (destino.startsWith('p:')) {
      const p = parcelas.find((item) => `p:${item.chave}` === destino);
      return p ? { disciplina: p.apropriacao.disciplina, subdisciplina: p.apropriacao.subdisciplina } : null;
    }
    if (destino.startsWith('o:')) {
      const o = linhasDaObra.find((item) => `o:${item.id}` === destino);
      return o ? { disciplina: o.disciplina, subdisciplina: o.subdisciplina || o.disciplina } : null;
    }
    if (destino === '__nova__' && novaDisciplina.trim() && novaSubdisciplina.trim()) {
      return { disciplina: novaDisciplina.trim(), subdisciplina: novaSubdisciplina.trim().toUpperCase() };
    }
    return null;
  })();
  const linhaDestino = destinoRef ? resolverLinhaApropriacao(destinoRef, linhasDaObra) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!descricaoInput.trim()) {
      alert('Por favor, informe a justificativa ou escopo do aditivo.');
      return;
    }

    if ((tipo === 'Valor' || tipo === 'Misto') && valorNumerico <= 0) {
      alert('Por favor, informe um valor maior que zero para o aditivo.');
      return;
    }

    const temValor = tipo === 'Valor' || tipo === 'Misto';
    if (temValor && destino === '__nova__' && !destinoRef) {
      alert('Informe a disciplina e o nome da nova subdisciplina que recebe o aditivo.');
      return;
    }

    if (novoValorContrato < (contrato.valor_medido || 0)) {
      if (!confirm(`Atenção: A supressão faz o novo valor do contrato (${formatCurrency(novoValorContrato)}) ficar menor que o já medido (${formatCurrency(contrato.valor_medido)}). Deseja continuar?`)) {
        return;
      }
    }

    const apropriacao = temValor ? destinoRef : null;
    if (apropriacao && destino === '__nova__') {
      const existe = subdisciplinas.some(
        (sd) =>
          normalizeText(sd.disciplina) === normalizeText(apropriacao.disciplina) &&
          normalizeText(sd.subdisciplina) === normalizeText(apropriacao.subdisciplina)
      );
      if (!existe) onCriarSubdisciplinas?.([apropriacao]);
    }

    onSalvarAditivo(contrato.id, {
      apropriacao,
      numero: proximoNumero,
      data: dataInput,
      tipo,
      valor: valorFinalAditivo,
      descricao: descricaoInput.trim(),
      novo_prazo: novoPrazoInput || null,
      criado_em: new Date().toISOString(),
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-neutral-900/60 backdrop-blur-xs animate-in fade-in-0">
      <div className="bg-white dark:bg-brand rounded-2xl border border-neutral-200 dark:border-brand-surface max-w-lg w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-neutral-100 dark:border-brand-surface flex items-center justify-between bg-neutral-50/70 dark:bg-brand-deep">
          <div className="flex items-center gap-3">
            <div className="p-2 sm:p-2.5 rounded-xl bg-brand-accent/15 text-brand-accent dark:text-brand-accent-light">
              <FilePlus2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-neutral-200 dark:bg-brand-surface font-bold">
                  {contrato.id}
                </span>
                <span className="text-xs font-bold text-brand-accent">
                  Termo Aditivo nº {proximoNumero}
                </span>
              </div>
              <h3 className="font-extrabold text-neutral-900 dark:text-white text-sm sm:text-base leading-tight mt-0.5 break-words">
                {contrato.empresa}
              </h3>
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
          {/* Tipo de Aditivo */}
          <div>
            <label className="text-[11px] font-bold text-neutral-700 dark:text-neutral-300 block mb-1.5 uppercase tracking-wider">
              Tipo de Aditivo *
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(['Valor', 'Prazo', 'Escopo', 'Misto'] as TipoAditivo[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTipo(t)}
                  className={`py-2 px-2 rounded-xl font-bold text-center border transition-all ${
                    tipo === t
                      ? 'bg-brand-accent text-white border-brand-accent shadow-xs'
                      : 'border-neutral-200 dark:border-brand-surface text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-brand-surface'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Se for Valor ou Misto */}
          {(tipo === 'Valor' || tipo === 'Misto') && (
            <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-brand-surface bg-neutral-50/60 dark:bg-brand-surface/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-neutral-700 dark:text-neutral-300">Natureza do Valor</span>
                <div className="flex items-center gap-1.5 bg-neutral-200 dark:bg-brand p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setIsAcrescimo(true)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all ${
                      isAcrescimo
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    <TrendingUp className="h-3 w-3" /> Acréscimo (+)
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAcrescimo(false)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all ${
                      !isAcrescimo
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    <TrendingDown className="h-3 w-3" /> Supressão (-)
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 block mb-1">
                  Valor do Aditivo (R$) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-neutral-400">
                    R$
                  </span>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0,00"
                    value={valorInput}
                    onChange={(e) => setValorInput(e.target.value)}
                    className="pl-9 font-bold text-sm h-10 rounded-xl bg-white dark:bg-brand"
                    required
                  />
                </div>
              </div>

              {/* Destino do valor */}
              <div>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                  <Split className="h-3.5 w-3.5 text-brand-accent" /> Destino do valor
                </label>
                <select
                  value={destino}
                  onChange={(e) => setDestino(e.target.value)}
                  className="w-full text-xs font-semibold px-3 py-2 rounded-xl bg-white dark:bg-brand border border-slate-200 dark:border-brand-surface text-slate-800 dark:text-slate-100 h-9"
                >
                  <option value="">
                    {isRateado
                      ? 'Rateio proporcional entre as parcelas do contrato'
                      : `Mesma linha do contrato${linhaPrincipal ? ` (${linhaPrincipal.subdisciplina})` : ''}`}
                  </option>
                  {isRateado && (
                    <optgroup label="Parcela do contrato">
                      {parcelas.map((p) => (
                        <option key={p.chave} value={`p:${p.chave}`}>
                          {p.apropriacao.disciplina} › {p.apropriacao.subdisciplina}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {outrasLinhas.length > 0 && (
                    <optgroup label="Outra linha do orçamento da obra">
                      {outrasLinhas.map((o) => (
                        <option key={o.id} value={`o:${o.id}`}>
                          {o.disciplina} › {o.subdisciplina}
                          {o.origem === 'nao_orcado' ? ' (não orçado)' : ''}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <option value="__nova__">+ Nova subdisciplina (fora do orçamento)…</option>
                </select>

                {destino === '__nova__' && (
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <select
                      value={novaDisciplina}
                      onChange={(e) => setNovaDisciplina(e.target.value)}
                      className="text-xs font-semibold px-2 rounded-lg bg-white dark:bg-brand border border-slate-200 dark:border-brand-surface text-slate-800 dark:text-slate-100 h-9"
                    >
                      <option value="">Disciplina</option>
                      {disciplinas.map((d) => (
                        <option key={d.id} value={d.disciplina}>
                          {d.disciplina}
                        </option>
                      ))}
                      {novaDisciplina && !disciplinas.some((d) => normalizeText(d.disciplina) === normalizeText(novaDisciplina)) && (
                        <option value={novaDisciplina}>{novaDisciplina}</option>
                      )}
                    </select>
                    <Input
                      value={novaSubdisciplina}
                      onChange={(e) => setNovaSubdisciplina(e.target.value.toUpperCase())}
                      placeholder="Nome da subdisciplina"
                      className="text-xs h-9 rounded-lg bg-white dark:bg-brand font-semibold"
                    />
                  </div>
                )}

                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-tight">
                  {!destinoRef
                    ? isRateado
                      ? 'O valor é distribuído entre as parcelas na proporção do valor original de cada uma.'
                      : 'O valor soma na linha que o contrato já atende.'
                    : linhaDestino
                    ? `O valor soma só na linha ${linhaDestino.disciplina} › ${linhaDestino.subdisciplina}${
                        linhaDestino.origem === 'nao_orcado' ? ' (não orçado)' : ''
                      }. ${isRateado ? '' : 'O contrato passa a ser rateado entre a linha atual e esta.'}`
                    : 'Esta subdisciplina não tem linha no orçamento: ao salvar, será oferecido criar uma linha "Não orçado" (base R$ 0), onde o valor aparece como estouro.'}
                </p>
              </div>
            </div>
          )}

          {/* Prazo e Data */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 block mb-1">
                Data do Aditivo *
              </label>
              <Input
                type="date"
                value={dataInput}
                onChange={(e) => setDataInput(e.target.value)}
                className="h-9 rounded-xl bg-white dark:bg-brand"
                required
              />
            </div>

            {(tipo === 'Prazo' || tipo === 'Misto') && (
              <div>
                <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 block mb-1">
                  Novo Prazo / Conclusão
                </label>
                <Input
                  type="date"
                  value={novoPrazoInput}
                  onChange={(e) => setNovoPrazoInput(e.target.value)}
                  className="h-9 rounded-xl bg-white dark:bg-brand"
                />
              </div>
            )}
          </div>

          {/* Descrição e Justificativa */}
          <div>
            <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 block mb-1">
              Justificativa / Escopo do Aditivo *
            </label>
            <textarea
              value={descricaoInput}
              onChange={(e) => setDescricaoInput(e.target.value)}
              placeholder="Ex: Acréscimo de escopo referente a novos projetos complementares do bloco B..."
              rows={3}
              className="w-full text-xs p-2.5 rounded-xl border border-neutral-200 dark:border-brand-surface bg-white dark:bg-brand text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-accent"
              required
            />
          </div>

          {/* Resumo Financeiro Projetado */}
          <div className="p-3.5 rounded-xl border border-brand-accent/30 bg-brand-accent/5 dark:bg-brand-accent/10 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-brand-accent-hover dark:text-brand-accent-light block">
              Impacto Financeiro no Contrato
            </span>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-neutral-500 dark:text-neutral-400 block text-[11px]">Valor Vigente Atual:</span>
                <span className="font-bold text-neutral-800 dark:text-neutral-200 font-mono">
                  {formatCurrency(contrato.valor_contrato)}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 dark:text-neutral-400 block text-[11px]">Variação Aditivo:</span>
                <span className={`font-bold font-mono ${valorFinalAditivo >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                  {valorFinalAditivo >= 0 ? `+${formatCurrency(valorFinalAditivo)}` : formatCurrency(valorFinalAditivo)}
                </span>
              </div>
              <div className="border-t border-brand-accent/20 pt-1.5">
                <span className="text-neutral-500 dark:text-neutral-400 block text-[11px]">Novo Valor Contrato:</span>
                <span className="font-extrabold text-brand-accent-hover dark:text-brand-accent-light font-mono text-sm">
                  {formatCurrency(novoValorContrato)}
                </span>
              </div>
              <div className="border-t border-brand-accent/20 pt-1.5">
                <span className="text-neutral-500 dark:text-neutral-400 block text-[11px]">Novo Saldo a Medir:</span>
                <span className="font-bold text-neutral-600 dark:text-neutral-400 font-mono text-sm">
                  {formatCurrency(novoSaldoAMedir)}
                </span>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100 dark:border-brand-surface">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-xs h-9 rounded-xl"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              size="sm"
              className="bg-brand-accent hover:bg-brand-accent-hover text-white font-bold text-xs h-9 rounded-xl shadow-xs"
            >
              Salvar Termo Aditivo
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
