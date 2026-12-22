import {
  ItemOrcamento,
  Contrato,
  ApropriacaoContrato,
  ReferenciaApropriacao,
  Medicao,
  CurvaDesembolsoPonto,
  KpiOrcamento,
  Obra,
  StatusObra,
  StatusOrcamento,
  CategoriaContrato,
  CATEGORIA_CONTRATO_OPCOES,
  ResumoViabilidadeCategoria,
  normalizeCategoria,
  MesJanela306090,
  JanelaCaixa306090,
  ItemConsolidadoDisciplina,
  ItemConsolidadoContrato,
  ItemConsolidadoObra,
} from '@/types/orcamento';

export { normalizeCategoria };

/**
 * Formatação de valores monetários em Real (BRL)
 */
export function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || isNaN(value)) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/**
 * Formatação abreviada para eixos de gráficos (ex: R$ 150k, R$ 1,2M)
 */
export function formatCurrencyShort(value: number | null | undefined): string {
  if (value === null || value === undefined || isNaN(value)) return 'R$ 0';
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `R$ ${(value / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `R$ ${(value / 1_000).toFixed(0)}k`;
  }
  return `R$ ${value.toFixed(0)}`;
}

/**
 * Formatação de percentual (ex: 0.15 => "15,0%")
 */
export function formatPercent(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || isNaN(value)) return '0,0%';
  return `${(value * 100).toFixed(decimals).replace('.', ',')}%`;
}

/**
 * Converte data ISO (YYYY-MM-DD) para formato legível DD/MM/AAAA
 */
export function formatDateBR(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

/**
 * Normaliza rótulo de mês ("26/03" -> "Mar/26" e chave ordenável "2026-03")
 */
export function parseMesCompetencia(mesStr: string): { label: string; sortKey: string } {
  if (!mesStr) return { label: 'N/I', sortKey: '9999-99' };

  // Formato "AA/MM" (ex: "25/05", "26/02")
  const parts = mesStr.trim().split('/');
  if (parts.length === 2) {
    let ano = parts[0];
    let mes = parts[1];
    // Se invertido (ex: "05/25")
    if (parseInt(ano, 10) <= 12 && parseInt(mes, 10) > 12) {
      const tmp = ano;
      ano = mes;
      mes = tmp;
    }
    // Sentinela "00/01" ou ano/mês zero
    if (parseInt(ano, 10) === 0 || parseInt(mes, 10) === 0) {
      return { label: 'A Definir', sortKey: '9999-99' };
    }
    const anoCompleto = ano.length === 2 ? `20${ano}` : ano;
    const mesNum = parseInt(mes, 10);
    const mesesNomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const mesNome = mesNum >= 1 && mesNum <= 12 ? mesesNomes[mesNum - 1] : mes;

    return {
      label: `${mesNome}/${ano.slice(-2)}`,
      sortKey: `${anoCompleto}-${String(mesNum).padStart(2, '0')}`,
    };
  }

  // Formato ISO "YYYY-MM" ou "YYYY-MM-DD"
  if (mesStr.includes('-')) {
    const parts = mesStr.trim().split('-');
    if (parts.length >= 2) {
      const ano = parts[0];
      const mesNum = parseInt(parts[1], 10);
      const mesesNomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      const mesNome = mesNum >= 1 && mesNum <= 12 ? mesesNomes[mesNum - 1] : parts[1];
      return {
        label: `${mesNome}/${ano.slice(-2)}`,
        sortKey: `${ano}-${String(mesNum).padStart(2, '0')}`,
      };
    }
  }

  return { label: mesStr, sortKey: mesStr };
}

/**
 * Normaliza textos removendo acentos e espaços extras para matching seguro
 */
export function normalizeText(str?: string | null): string {
  if (!str) return '';
  return str
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * Retorna o código canônico de uma obra para comparação confiável entre tabelas
 */
export function getCanonicalObra(obraStr?: string | null, obrasList?: Obra[]): string {
  if (!obraStr) return '';
  const clean = normalizeText(obraStr);
  const allObras = obrasList || [];
  for (const o of allObras) {
    if (
      clean === normalizeText(o.codigo) ||
      clean === normalizeText(o.nome) ||
      clean === normalizeText(o.cc) ||
      clean === normalizeText(o.id)
    ) {
      return normalizeText(o.codigo);
    }
  }
  return clean;
}

/**
 * Retorna o status cadastrado de uma obra ('Ativa' | 'Paralisada' | 'Cancelada' | 'Concluída')
 */
export function getObraStatus(obraStr?: string | null, obrasList?: Obra[]): StatusObra {
  if (!obraStr || !obrasList || obrasList.length === 0) return 'Ativa';
  const clean = normalizeText(obraStr);
  for (const o of obrasList) {
    if (
      clean === normalizeText(o.codigo) ||
      clean === normalizeText(o.nome) ||
      clean === normalizeText(o.cc) ||
      clean === normalizeText(o.id)
    ) {
      return o.status || 'Ativa';
    }
  }
  return 'Ativa';
}

/**
 * Recalcula contratos com base nas medições, aditivos e distratos
 */
export function recalculateContratos(
  contratos: Contrato[],
  medicoes: Medicao[],
  orcamentos?: ItemOrcamento[],
  obras?: Obra[]
): Contrato[] {
  // Mapa de soma de medições realizadas por contrato (e por parcela de apropriação, quando informada)
  const medidoPorContrato: Record<string, number> = {};
  const medidoPorContratoParcela: Record<string, Record<string, number>> = {};

  for (const m of medicoes) {
    if (m.status === 'Pago' || m.status === 'Medido' || m.status === 'A Pagar') {
      const cid = String(m.contrato_id).trim();
      const valor = Number(m.valor_medicao) || 0;
      medidoPorContrato[cid] = (medidoPorContrato[cid] || 0) + valor;
      if (m.apropriacao && (m.apropriacao.disciplina || m.apropriacao.subdisciplina)) {
        const chave = chaveApropriacao(m.apropriacao);
        if (!medidoPorContratoParcela[cid]) medidoPorContratoParcela[cid] = {};
        medidoPorContratoParcela[cid][chave] = (medidoPorContratoParcela[cid][chave] || 0) + valor;
      } else if (m.distribuicao?.length) {
        // Rateio congelado: reparte pelas partes gravadas (escaladas, se o valor da medição mudou depois)
        const somaPartes = m.distribuicao.reduce((acc, d) => acc + (Number(d.valor) || 0), 0);
        if (somaPartes !== 0) {
          if (!medidoPorContratoParcela[cid]) medidoPorContratoParcela[cid] = {};
          for (const d of m.distribuicao) {
            const parte = ((Number(d.valor) || 0) * valor) / somaPartes;
            if (Math.abs(parte) < 0.005) continue;
            const chave = chaveApropriacao(d);
            medidoPorContratoParcela[cid][chave] = (medidoPorContratoParcela[cid][chave] || 0) + parte;
          }
        }
      }
    }
  }

  return contratos.map((c) => {
    const valorMedido = medidoPorContrato[String(c.id).trim()] || 0;

    // Medido direto por parcela: só conta parcelas que existem no rateio atual do contrato;
    // o restante (sem parcela, ou parcela removida) é rateado proporcionalmente.
    // Parcela com valor original zero continua válida se recebeu medição.
    const chavesComMedicao = Object.keys(medidoPorContratoParcela[String(c.id).trim()] || {});
    const chavesValidas = new Set(
      getApropriacoesValidas({ ...c, chaves_com_medicao: chavesComMedicao }).map((a) => chaveApropriacao(a))
    );
    const medidoPorApropriacao: Record<string, number> = {};
    let medidoDireto = 0;
    Object.entries(medidoPorContratoParcela[String(c.id).trim()] || {}).forEach(([chave, valor]) => {
      if (chavesValidas.has(chave)) {
        medidoPorApropriacao[chave] = valor;
        medidoDireto += valor;
      }
    });
    const medidoSemApropriacao = Math.max(0, valorMedido - medidoDireto);
    
    // Aditivos
    const aditivos = c.aditivos || [];
    const totalAditivos = aditivos.reduce((acc, a) => acc + (Number(a.valor) || 0), 0);
    
    // Identificação correta e robusta do valor_original
    // Se c.valor_original já existe e é > 0, mantemos ele como o valor base imutável
    // Se não existir, verificamos se o contrato já possuía aditivos registrados no objeto.
    // Se possuía aditivos gravados, o valor_original é (valor_contrato - totalAditivos).
    // Caso contrário, o valor original é o valor_contrato base atual (e os aditivos somarão a ele).
    let valorOriginal = Number(c.valor_original);
    if (!valorOriginal || isNaN(valorOriginal) || valorOriginal <= 0) {
      const vContrato = Number(c.valor_contrato) || 0;
      if (Number(c.valor_aditivos) > 0 && totalAditivos > 0) {
        valorOriginal = Math.max(0, vContrato - totalAditivos);
      } else {
        valorOriginal = vContrato;
      }
    }

    const valorContratoVigente = valorOriginal + totalAditivos;

    // Distrato
    const isDistratado = c.status === 'Distratado' || !!c.distrato;
    const congelar = c.distrato?.congelar_saldo !== false;
    const valorAcerto = Number(c.distrato?.valor_acerto) || 0;

    let valorFinalContrato = valorContratoVigente;
    let saldoAMedir = Math.max(0, valorContratoVigente - valorMedido);

    if (isDistratado) {
      if (congelar) {
        // Se congelar_saldo está ativo, o saldo restante não medido é cancelado.
        // Se o valorAcerto for preenchido com o valor distratado (ex: 83.000 em contrato de 150.000):
        // ou se valorAcerto é 0: o contrato vigente reflete apenas o que foi executado (valorMedido).
        const saldoCancelado = Math.max(0, valorContratoVigente - valorMedido);
        if (valorAcerto > 0 && Math.abs(valorAcerto - saldoCancelado) < 1) {
          // valorAcerto informado é exatamente o saldo distratado/cancelado (ex: 83.000)
          valorFinalContrato = valorMedido;
        } else if (valorAcerto > 0 && valorAcerto > valorMedido && valorAcerto <= valorContratoVigente) {
          // valorAcerto informado como montante da dedução/rescisão do contrato
          valorFinalContrato = Math.max(valorMedido, valorContratoVigente - valorAcerto);
        } else if (valorAcerto > 0 && valorAcerto < saldoCancelado) {
          // valorAcerto é um valor residual de acerto além do já medido
          valorFinalContrato = valorMedido + valorAcerto;
        } else {
          valorFinalContrato = valorMedido;
        }
        saldoAMedir = 0;
      } else {
        // Se não congelar saldo, deduz o valor do distrato se informado
        if (valorAcerto > 0) {
          valorFinalContrato = Math.max(valorMedido, valorContratoVigente - valorAcerto);
          saldoAMedir = Math.max(0, valorFinalContrato - valorMedido);
        }
      }
    }

    const percentualMedido = valorFinalContrato > 0
      ? Math.min(1, valorMedido / valorFinalContrato)
      : (valorMedido > 0 ? 1 : 0);

    let categoriaFinal = normalizeCategoria(c.categoria, c.disciplina);
    if (orcamentos && orcamentos.length > 0) {
      const canonObra = getCanonicalObra(c.obra, obras);
      const orcsDaObra = orcamentos.filter((o) => getCanonicalObra(o.obra || o.nome_obra, obras) === canonObra);
      const matchedOrc = getOrcamentoPrincipalDoContrato(c, orcsDaObra, obras);
      if (matchedOrc) {
        categoriaFinal = normalizeCategoria(matchedOrc.categoria, matchedOrc.disciplina);
      }
    }

    return {
      ...c,
      medido_por_apropriacao: medidoPorApropriacao,
      medido_sem_apropriacao: medidoSemApropriacao,
      chaves_com_medicao: chavesComMedicao,
      categoria: categoriaFinal,
      valor_original: valorOriginal,
      valor_aditivos: totalAditivos,
      valor_contrato: valorFinalContrato,
      valor_medido: valorMedido,
      saldo_a_medir: saldoAMedir,
      percentual_medido: percentualMedido,
      status: c.status || 'Ativo',
      aditivos,
    };
  });
}

/**
 * Normaliza e limpa termos comuns para correspondência robusta
 */
function cleanTerm(str?: string | null): string {
  if (!str) return '';
  return normalizeText(str)
    .replace(/\bARQUITERURA\b/g, 'ARQUITETURA')
    .trim();
}

/**
 * Verifica se um contrato pertence a uma linha de orçamento base
 */
export function isContratoMatchOrcamento(
  c: Contrato,
  o: ItemOrcamento,
  obras?: Obra[],
  allOrcamentosDaObra?: ItemOrcamento[]
): boolean {
  const cObra = getCanonicalObra(c.obra, obras);
  const oObra = getCanonicalObra(o.obra || o.nome_obra, obras);
  if (cObra !== oObra) return false;

  const cCat = normalizeCategoria(c.categoria, c.disciplina);
  const oCat = normalizeCategoria(o.categoria, o.disciplina);
  if (cCat !== oCat) {
    const cDiscText = normalizeText(c.disciplina);
    const oDiscText = normalizeText(o.disciplina);
    const itensMesmaDisc = allOrcamentosDaObra
      ? allOrcamentosDaObra.filter((item) => normalizeText(item.disciplina) === cDiscText)
      : [];
    if (!cDiscText || !oDiscText || cDiscText !== oDiscText || itensMesmaDisc.length !== 1) {
      return false;
    }
  }

  const cDisc = normalizeText(c.disciplina);
  const oDisc = normalizeText(o.disciplina);
  const cSub = cleanTerm(c.subdisciplina);
  const oSub = cleanTerm(o.subdisciplina);

  // 1. Quando as disciplinas são iguais
  if (cDisc && oDisc && cDisc === oDisc) {
    // 1.1 Se as subdisciplinas são iguais (e ambas preenchidas)
    if (cSub && oSub && cSub === oSub) {
      return true;
    }

    const cSubIsGeneric = !cSub || cSub === cDisc;
    const oSubIsGeneric = !oSub || oSub === oDisc;

    // 1.2 Se ambos são genéricos da disciplina (ex: subdisciplina vazia ou igual à disciplina)
    if (cSubIsGeneric && oSubIsGeneric) {
      return true;
    }

    // 1.3 Se o contrato é genérico na disciplina (não especificou subdisciplina):
    if (cSubIsGeneric) {
      const itensMesmaDisc = allOrcamentosDaObra
        ? allOrcamentosDaObra.filter((item) => normalizeText(item.disciplina) === cDisc)
        : [];
      // Se há apenas 1 item da disciplina na obra, vincula a ele
      if (itensMesmaDisc.length <= 1) {
        return itensMesmaDisc.length === 1 ? itensMesmaDisc[0].id === o.id : true;
      }
      // Se há um item com subdisciplina genérica, vincula a ele
      const itemGenerico = itensMesmaDisc.find((item) => {
        const sub = cleanTerm(item.subdisciplina);
        return !sub || sub === cDisc;
      });
      if (itemGenerico) {
        return itemGenerico.id === o.id;
      }
      // Se não há item genérico, vincula unicamente ao primeiro item da disciplina para não duplicar
      return itensMesmaDisc[0].id === o.id;
    }

    // 1.4 Se o orçamento tem subdisciplina genérica e o contrato tem subdisciplina específica
    if (oSubIsGeneric) {
      // Se já existe um orçamento específico nesta mesma disciplina na obra para essa subdisciplina do contrato, NÃO vincula ao genérico
      const temOrcEspecifico = allOrcamentosDaObra
        ? allOrcamentosDaObra.some((item) => {
            if (item.id === o.id) return false;
            if (normalizeText(item.disciplina) !== cDisc) return false;
            const sub = cleanTerm(item.subdisciplina);
            return Boolean(sub && sub !== cDisc && (sub === cSub || sub.includes(cSub) || cSub.includes(sub)));
          })
        : false;

      if (!temOrcEspecifico) {
        return true;
      }
      return false;
    }

    // 1.5 Correspondência textual parcial na subdisciplina (ex: "ARQUITETURA LEGAL" e "LEGAL")
    // Não vale se a obra já tem uma linha com a subdisciplina exata do contrato (evita contar em dobro,
    // ex.: "HIDRÁULICA" e "HIDRÁULICA PLUVIAL", ou uma linha "Não orçado" criada para o contrato).
    if (cSub && oSub && (cSub.includes(oSub) || oSub.includes(cSub))) {
      const temLinhaExata = allOrcamentosDaObra
        ? allOrcamentosDaObra.some(
            (item) =>
              item.id !== o.id &&
              normalizeText(item.disciplina) === cDisc &&
              cleanTerm(item.subdisciplina) === cSub
          )
        : false;
      return !temLinhaExata;
    }

    // Mesma disciplina com subdisciplinas diferentes e não correlacionadas
    return false;
  }

  // 2. Casos em que subdisciplina e disciplina se cruzam (ex: "COMPLEMENTARES" vs "HIDROSSANITÁRIO")
  if (cSub && oDisc && cSub === oDisc) return true;
  if (cDisc && oSub && cDisc === oSub) return true;

  return false;
}

// ---------------------------------------------------------------------------
// APROPRIAÇÃO (RATEIO) DE CONTRATOS ENTRE LINHAS DO ORÇAMENTO
// ---------------------------------------------------------------------------

/**
 * Chave normalizada de uma parcela (disciplina__subdisciplina), usada para ligar medições às parcelas
 */
export function chaveApropriacao(a: ReferenciaApropriacao): string {
  const disc = normalizeText(a.disciplina);
  const sub = cleanTerm(a.subdisciplina) || disc;
  return `${disc}__${sub}`;
}

/**
 * Parcelas de apropriação válidas (valor > 0) de um contrato
 */
// Chaves das parcelas que recebem valor de algum aditivo (direcionado ou com rateio congelado)
export function getChavesReferenciadasPorAditivos(c: Pick<Contrato, 'aditivos'>): Set<string> {
  const chaves = new Set<string>();
  for (const ad of c.aditivos || []) {
    if (ad.apropriacao) {
      chaves.add(chaveApropriacao(ad.apropriacao));
    } else if (ad.distribuicao?.length) {
      ad.distribuicao.forEach((d) => {
        if (Math.abs(Number(d.valor) || 0) > 0.005) chaves.add(chaveApropriacao(d));
      });
    }
  }
  return chaves;
}

export function getApropriacoesValidas(c: Contrato): ApropriacaoContrato[] {
  // Uma parcela com valor original zero continua válida se algum aditivo destina valor a ela
  const chavesComAditivo = getChavesReferenciadasPorAditivos(c);
  (c.chaves_com_medicao || []).forEach((ch) => chavesComAditivo.add(ch));
  return (c.apropriacoes || []).filter(
    (a) =>
      a &&
      Boolean((a.disciplina || '').trim() || (a.subdisciplina || '').trim()) &&
      (Number(a.valor) > 0 || (Number(a.valor) === 0 && chavesComAditivo.has(chaveApropriacao(a))))
  );
}

/**
 * Indica se o contrato usa apropriação (rateio) em vez do vínculo por nome
 */
export function hasApropriacoes(c: Contrato): boolean {
  return getApropriacoesValidas(c).length > 0;
}

/**
 * Resolve a linha do orçamento de destino de uma parcela de apropriação, dentro dos itens da obra.
 * Ordem: correspondência exata (disciplina + subdisciplina) → linha genérica da disciplina → nenhuma.
 * Não usa correspondência parcial de texto, para evitar contagem dupla.
 */
export function resolverLinhaApropriacao(
  a: ReferenciaApropriacao,
  orcsDaObra: ItemOrcamento[]
): ItemOrcamento | null {
  const aDisc = normalizeText(a.disciplina);
  const aSub = cleanTerm(a.subdisciplina) || aDisc;
  const daDisciplina = orcsDaObra.filter((o) => normalizeText(o.disciplina) === aDisc);

  const exata = daDisciplina.find((o) => (cleanTerm(o.subdisciplina) || normalizeText(o.disciplina)) === aSub);
  if (exata) return exata;

  const generica = daDisciplina.find((o) => {
    const sub = cleanTerm(o.subdisciplina);
    return !sub || sub === aDisc;
  });
  return generica || null;
}

export interface ParcelaApropriacaoResolvida {
  apropriacao: ApropriacaoContrato;
  chave: string;
  orcamento: ItemOrcamento | null; // null = fora do orçamento (sem linha correspondente)
  peso: number; // 0 a 1 (valor da parcela / soma das parcelas)
  vigente: number; // peso × valor vigente do contrato (aditivos/distrato rateados)
  medidoDireto: number;
  pesoMedicao: number; // fração das medições sem parcela que cabe a esta parcela // medições lançadas diretamente nesta parcela
  medido: number; // medidoDireto + parte das medições sem parcela (só parcelas do escopo original)
  saldo: number; // vigente - medido (mínimo 0)
}

/**
 * Resolve todas as parcelas de apropriação de um contrato contra o orçamento da sua obra
 */
export function resolverApropriacoes(
  c: Contrato,
  orcamentos: ItemOrcamento[],
  obras?: Obra[]
): ParcelaApropriacaoResolvida[] {
  const validas = getApropriacoesValidas(c);
  if (validas.length === 0) return [];
  const canon = getCanonicalObra(c.obra, obras);
  const orcsDaObra = orcamentos.filter((o) => getCanonicalObra(o.obra || o.nome_obra, obras) === canon);
  const medidoSemParcela = c.medido_sem_apropriacao ?? (Number(c.valor_medido) || 0);

  // Valor de cada parcela antes do distrato: original + aditivos direcionados a ela
  // + parte proporcional (pelo valor original) dos aditivos sem direção.
  const chaves = validas.map((a) => chaveApropriacao(a));
  const chavesSet = new Set(chaves);
  const totalOriginal = validas.reduce((acc, a) => acc + Number(a.valor), 0);
  const aditivoDirecionado: Record<string, number> = {};
  let aditivoSemDirecao = 0;
  for (const ad of c.aditivos || []) {
    const valor = Number(ad.valor) || 0;
    const chaveAd = ad.apropriacao ? chaveApropriacao(ad.apropriacao) : null;
    if (chaveAd && chavesSet.has(chaveAd)) {
      aditivoDirecionado[chaveAd] = (aditivoDirecionado[chaveAd] || 0) + valor;
    } else if (!chaveAd && ad.distribuicao?.length) {
      // Rateio congelado: cada parte vai para a sua parcela; parte sem parcela volta ao rateio proporcional
      let distribuido = 0;
      for (const d of ad.distribuicao) {
        const ch = chaveApropriacao(d);
        const v = Number(d.valor) || 0;
        if (chavesSet.has(ch)) {
          aditivoDirecionado[ch] = (aditivoDirecionado[ch] || 0) + v;
          distribuido += v;
        }
      }
      aditivoSemDirecao += valor - distribuido;
    } else {
      aditivoSemDirecao += valor;
    }
  }
  const brutos = validas.map((a, i) => {
    const pesoOriginal = totalOriginal > 0 ? Number(a.valor) / totalOriginal : 1 / validas.length;
    return Math.max(0, Number(a.valor) + (aditivoDirecionado[chaves[i]] || 0) + pesoOriginal * aditivoSemDirecao);
  });
  const totalBruto = brutos.reduce((acc, v) => acc + v, 0);
  // Medições sem parcela são rateadas só entre as parcelas do escopo original (valor original > 0):
  // uma parcela nascida de aditivo recebe apenas as medições lançadas diretamente nela.
  const brutosEscopoOriginal = validas.map((a, i) => (Number(a.valor) > 0 ? brutos[i] : 0));
  const totalEscopoOriginal = brutosEscopoOriginal.reduce((acc, v) => acc + v, 0);

  return validas.map((a, i) => {
    const chave = chaves[i];
    // Peso sobre o valor vigente; o valor vigente final do contrato (que já reflete distrato) é repartido por ele
    const peso = totalBruto > 0 ? brutos[i] / totalBruto : 1 / validas.length;
    const vigente = peso * (Number(c.valor_contrato) || 0);
    const medidoDireto = c.medido_por_apropriacao?.[chave] || 0;
    const pesoMedicao = totalEscopoOriginal > 0 ? brutosEscopoOriginal[i] / totalEscopoOriginal : peso;
    const medido = medidoDireto + pesoMedicao * medidoSemParcela;
    return {
      apropriacao: a,
      chave,
      orcamento: resolverLinhaApropriacao(a, orcsDaObra),
      peso,
      vigente,
      medidoDireto,
      pesoMedicao,
      medido,
      saldo: Math.max(0, vigente - medido),
    };
  });
}

// Referência da linha que um contrato sem rateio atende hoje (usada ao convertê-lo em contrato rateado)
export function getReferenciaPrincipalDoContrato(
  c: Contrato,
  orcamentos: ItemOrcamento[],
  obras?: Obra[]
): ReferenciaApropriacao {
  const canon = getCanonicalObra(c.obra, obras);
  const orcsDaObra = orcamentos.filter((o) => getCanonicalObra(o.obra || o.nome_obra, obras) === canon);
  const principal = getOrcamentoPrincipalDoContrato(c, orcsDaObra, obras);
  return {
    disciplina: principal?.disciplina || c.disciplina,
    subdisciplina: principal?.subdisciplina || c.subdisciplina || c.disciplina,
  };
}

/**
 * Congela o rateio dos aditivos proporcionais que ainda não têm distribuição gravada:
 * reparte o valor pelas parcelas do escopo original existentes AGORA (peso pelo valor original).
 * Contrato sem rateio: com `principal`, o aditivo inteiro fica na linha principal; sem, nada muda.
 */
export function congelarRateioAditivos(c: Contrato, principal?: ReferenciaApropriacao | null): Contrato {
  const pendentes = (c.aditivos || []).filter(
    (ad) => !ad.apropriacao && !ad.distribuicao?.length && Math.abs(Number(ad.valor) || 0) > 0.005
  );
  if (pendentes.length === 0) return c;

  const escopo = getApropriacoesValidas(c).filter((a) => Number(a.valor) > 0);
  let base: ApropriacaoContrato[];
  if (escopo.length > 0) {
    base = escopo;
  } else if (principal) {
    base = [{ ...principal, valor: 1 }];
  } else {
    return c;
  }
  const total = base.reduce((acc, a) => acc + Number(a.valor), 0);

  const aditivos = (c.aditivos || []).map((ad) => {
    if (!pendentes.includes(ad)) return ad;
    const valor = Number(ad.valor) || 0;
    let acumulado = 0;
    const distribuicao = base.map((a, i) => {
      const parte =
        i === base.length - 1
          ? Math.round((valor - acumulado) * 100) / 100
          : Math.round(((valor * Number(a.valor)) / total) * 100) / 100;
      acumulado += parte;
      return { disciplina: a.disciplina, subdisciplina: a.subdisciplina, valor: parte };
    });
    return { ...ad, distribuicao };
  });
  return { ...c, aditivos };
}

/**
 * Congela o rateio das medições REALIZADAS (Medido, A Pagar, Pago) sem parcela e ainda sem distribuição:
 * grava quanto de cada uma cabe hoje a cada parcela. Chamar ANTES de mudar o rateio do contrato
 * (com o contrato recalculado), para que parcelas incluídas depois não recebam parte do que já foi medido.
 * Contrato sem rateio: com `principal`, a medição inteira fica na linha principal.
 * Retorna só as medições alteradas.
 */
export function congelarRateioMedicoes(
  c: Contrato,
  medicoes: Medicao[],
  orcamentos: ItemOrcamento[],
  obras?: Obra[],
  principal?: ReferenciaApropriacao | null
): Medicao[] {
  const cid = String(c.id).trim();
  const pendentes = medicoes.filter(
    (m) =>
      String(m.contrato_id).trim() === cid &&
      (m.status === 'Medido' || m.status === 'A Pagar' || m.status === 'Pago') &&
      !(m.apropriacao && (m.apropriacao.disciplina || m.apropriacao.subdisciplina)) &&
      !m.distribuicao?.length &&
      Math.abs(Number(m.valor_medicao) || 0) > 0.005
  );
  if (pendentes.length === 0) return [];

  let base: { ref: ReferenciaApropriacao; peso: number }[];
  const parcelas = resolverApropriacoes(c, orcamentos, obras).filter((p) => p.pesoMedicao > 0);
  if (parcelas.length > 0) {
    base = parcelas.map((p) => ({ ref: p.apropriacao, peso: p.pesoMedicao }));
  } else if (principal) {
    base = [{ ref: principal, peso: 1 }];
  } else {
    return [];
  }
  const totalPeso = base.reduce((acc, b) => acc + b.peso, 0);

  return pendentes.map((m) => {
    const valor = Number(m.valor_medicao) || 0;
    let acumulado = 0;
    const distribuicao = base.map((b, i) => {
      const parte =
        i === base.length - 1
          ? Math.round((valor - acumulado) * 100) / 100
          : Math.round(((valor * b.peso) / totalPeso) * 100) / 100;
      acumulado += parte;
      return { disciplina: b.ref.disciplina, subdisciplina: b.ref.subdisciplina, valor: parte };
    });
    return { ...m, distribuicao };
  });
}

// Garante que toda parcela que recebeu medição (direta ou congelada) exista no rateio
export function garantirParcelasDasMedicoes(c: Contrato, medicoes: Medicao[]): Contrato {
  if (!(c.apropriacoes || []).length) return c;
  const cid = String(c.id).trim();
  const existentes = new Set((c.apropriacoes || []).map((a) => chaveApropriacao(a)));
  const faltantes: ApropriacaoContrato[] = [];
  for (const m of medicoes) {
    if (String(m.contrato_id).trim() !== cid) continue;
    if (!(m.status === 'Medido' || m.status === 'A Pagar' || m.status === 'Pago')) continue;
    const refs: ReferenciaApropriacao[] =
      m.apropriacao && (m.apropriacao.disciplina || m.apropriacao.subdisciplina)
        ? [m.apropriacao]
        : (m.distribuicao || []).filter((d) => Math.abs(Number(d.valor) || 0) > 0.005);
    for (const r of refs) {
      const ch = chaveApropriacao(r);
      if (!existentes.has(ch)) {
        existentes.add(ch);
        faltantes.push({ disciplina: r.disciplina, subdisciplina: r.subdisciplina, valor: 0 });
      }
    }
  }
  return faltantes.length ? { ...c, apropriacoes: [...(c.apropriacoes || []), ...faltantes] } : c;
}

// Garante que toda parcela que recebe valor de aditivo exista no rateio (com valor original 0, se faltar)
export function garantirParcelasDosAditivos(c: Contrato): Contrato {
  if (!(c.apropriacoes || []).length) return c;
  const existentes = new Set((c.apropriacoes || []).map((a) => chaveApropriacao(a)));
  const faltantes: ApropriacaoContrato[] = [];
  for (const ad of c.aditivos || []) {
    const refs: ReferenciaApropriacao[] = ad.apropriacao
      ? [ad.apropriacao]
      : (ad.distribuicao || []).filter((d) => Math.abs(Number(d.valor) || 0) > 0.005);
    for (const r of refs) {
      const ch = chaveApropriacao(r);
      if (!existentes.has(ch)) {
        existentes.add(ch);
        faltantes.push({ disciplina: r.disciplina, subdisciplina: r.subdisciplina, valor: 0 });
      }
    }
  }
  return faltantes.length ? { ...c, apropriacoes: [...(c.apropriacoes || []), ...faltantes] } : c;
}

/**
 * Valor medido do contrato que pertence a uma linha do orçamento.
 * Com apropriação: medições lançadas na parcela vão inteiras para a linha da parcela;
 * as sem parcela são rateadas pelo peso.
 */
export function getMedidoContratoNaLinha(
  c: Contrato,
  o: ItemOrcamento,
  obras?: Obra[],
  allOrcamentos?: ItemOrcamento[]
): number {
  if (!hasApropriacoes(c)) {
    return isContratoMatchOrcamento(c, o, obras, allOrcamentos) ? Number(c.valor_medido) || 0 : 0;
  }
  const canon = getCanonicalObra(c.obra, obras);
  if (getCanonicalObra(o.obra || o.nome_obra, obras) !== canon) return 0;
  const universo = allOrcamentos && allOrcamentos.length > 0 ? allOrcamentos : [o];
  return resolverApropriacoes(c, universo, obras)
    .filter((p) => p.orcamento?.id === o.id)
    .reduce((acc, p) => acc + p.medido, 0);
}

/**
 * Fração (0 a 1) do contrato que pertence a uma linha do orçamento base.
 * - Sem apropriação: 1 ou 0, pela regra de vínculo por nome (isContratoMatchOrcamento).
 * - Com apropriação: soma dos pesos das parcelas cuja linha de destino é a linha informada.
 */
export function getParticipacaoContrato(
  c: Contrato,
  o: ItemOrcamento,
  obras?: Obra[],
  allOrcamentos?: ItemOrcamento[]
): number {
  if (!hasApropriacoes(c)) {
    return isContratoMatchOrcamento(c, o, obras, allOrcamentos) ? 1 : 0;
  }
  const canon = getCanonicalObra(c.obra, obras);
  if (getCanonicalObra(o.obra || o.nome_obra, obras) !== canon) return 0;

  const universo = allOrcamentos && allOrcamentos.length > 0 ? allOrcamentos : [o];
  return resolverApropriacoes(c, universo, obras)
    .filter((p) => p.orcamento?.id === o.id)
    .reduce((acc, p) => acc + p.peso, 0);
}

/**
 * Linha do orçamento "principal" do contrato (maior parcela, ou a do vínculo por nome).
 * Usada para herdar a categoria do pacote orçamentário.
 */
export function getOrcamentoPrincipalDoContrato(
  c: Contrato,
  orcsDaObra: ItemOrcamento[],
  obras?: Obra[]
): ItemOrcamento | undefined {
  if (hasApropriacoes(c)) {
    const parcelas = resolverApropriacoes(c, orcsDaObra, obras)
      .filter((p) => p.orcamento)
      .sort((a, b) => b.peso - a.peso);
    return parcelas[0]?.orcamento || undefined;
  }
  return orcsDaObra.find((o) => isContratoMatchOrcamento(c, o, obras, orcsDaObra));
}

/**
 * Subdisciplinas do contrato que não têm linha correspondente no orçamento da obra.
 * - Com apropriação: parcelas sem linha (nem específica nem genérica da disciplina).
 * - Sem apropriação: o próprio contrato, se o vínculo por nome não encontrar nenhuma linha.
 */
export function getLinhasNaoOrcadasDoContrato(
  c: Contrato,
  orcamentos: ItemOrcamento[],
  obras?: Obra[]
): ReferenciaApropriacao[] {
  const canon = getCanonicalObra(c.obra, obras);
  const orcsDaObra = orcamentos.filter((o) => getCanonicalObra(o.obra || o.nome_obra, obras) === canon);
  if (hasApropriacoes(c)) {
    const vistos = new Set<string>();
    return resolverApropriacoes(c, orcsDaObra, obras)
      .filter((p) => !p.orcamento)
      .filter((p) => (vistos.has(p.chave) ? false : (vistos.add(p.chave), true)))
      .map((p) => ({ disciplina: p.apropriacao.disciplina, subdisciplina: p.apropriacao.subdisciplina }));
  }
  if (!c.disciplina) return [];
  const temLinha = orcsDaObra.some((o) => isContratoMatchOrcamento(c, o, obras, orcsDaObra));
  return temLinha ? [] : [{ disciplina: c.disciplina, subdisciplina: c.subdisciplina || c.disciplina }];
}

/**
 * Recalcula orçamentos com base nos contratos (com suporte a aditivos, distratos e normalização inteligente)
 */
export function recalculateOrcamentos(
  orcamentos: ItemOrcamento[],
  contratos: Contrato[],
  obras?: Obra[]
): ItemOrcamento[] {
  // Pré-agrupar orçamentos por obra canônica
  const orcamentosPorObra: Record<string, ItemOrcamento[]> = {};
  for (const o of orcamentos) {
    const oKey = getCanonicalObra(o.obra || o.nome_obra, obras);
    if (!orcamentosPorObra[oKey]) orcamentosPorObra[oKey] = [];
    orcamentosPorObra[oKey].push(o);
  }

  return orcamentos.map((o) => {
    const oObraKey = getCanonicalObra(o.obra || o.nome_obra, obras);
    const itensDaObra = orcamentosPorObra[oObraKey] || [];

    let valorContratado = 0;
    let valorMedido = 0;

    for (const c of contratos) {
      const participacao = getParticipacaoContrato(c, o, obras, itensDaObra);
      if (participacao > 0) {
        valorContratado += participacao * (Number(c.valor_contrato) || 0);
        valorMedido += getMedidoContratoNaLinha(c, o, obras, itensDaObra);
      }
    }

    // Preserva o status definido no item (inclusive escolhas manuais do usuário como 'Em cotação', 'Cancelado', etc.)
    // Quando já possui valor contratado (> 0) e estava como 'A contratar' ou sem status, passa para 'Contratado'
    const statusAtual: StatusOrcamento =
      o.status === 'Cancelado'
        ? 'Cancelado'
        : valorContratado > 0 && (!o.status || o.status === 'A contratar')
        ? 'Contratado'
        : o.status || (valorContratado > 0 ? 'Contratado' : 'A contratar');

    const isCancelado = statusAtual === 'Cancelado';
    const isContratado = statusAtual === 'Contratado';

    // valor_tendencia guarda apenas a tendência MANUAL. Versões anteriores gravavam ali o valor contratado
    // do momento, que depois ficava "congelado". Limpeza sem perda: numa linha contratada, uma tendência sem
    // justificativa e menor ou igual ao contratado não altera nenhum cálculo, então é descartada.
    const justificativa = (o.justificativa_tendencia || '').trim();
    const tendenciaInformada =
      o.valor_tendencia !== undefined &&
      o.valor_tendencia !== null &&
      Number(o.valor_tendencia) >= 0;
    const tendenciaLegadaCongelada =
      tendenciaInformada && isContratado && !justificativa && Number(o.valor_tendencia) <= valorContratado;
    const hasCustomTendencia = tendenciaInformada && !tendenciaLegadaCongelada;

    let valorTendencia = 0;
    let saldoAContratar = 0;

    if (isCancelado) {
      valorTendencia = valorContratado;
      saldoAContratar = 0;
    } else if (isContratado) {
      if (hasCustomTendencia && Number(o.valor_tendencia) > valorContratado) {
        valorTendencia = Number(o.valor_tendencia);
        saldoAContratar = Number(o.valor_tendencia) - valorContratado;
      } else {
        valorTendencia = valorContratado;
        saldoAContratar = 0;
      }
    } else {
      valorTendencia = hasCustomTendencia ? Number(o.valor_tendencia) : Number(o.orcamento_base);
      saldoAContratar = Math.max(0, valorTendencia - valorContratado);
    }

    const saldoMedicao = Math.max(0, valorContratado - valorMedido);

    return {
      ...o,
      valor_contratado: valorContratado,
      saldo_a_contratar: saldoAContratar,
      saldo_tendencia: saldoAContratar,
      valor_tendencia: hasCustomTendencia ? Number(o.valor_tendencia) : null,
      tendencia_efetiva: valorTendencia,
      justificativa_tendencia: o.justificativa_tendencia || null,
      valor_medido: valorMedido,
      saldo_medicao: saldoMedicao,
      categoria: normalizeCategoria(o.categoria, o.disciplina),
      status: statusAtual,
    };
  });
}

export interface ResumoAditivosOrcamento {
  totalAditivos: number;
  qtdAditivos: number;
  valorOriginalTotal: number;
  contratosCount: number;
}

/**
 * Retorna o resumo consolidado de aditivos e valor original para um item de orçamento base
 */
export function getAditivosSummaryByOrcamento(
  o: ItemOrcamento,
  contratos: Contrato[],
  obras?: Obra[],
  allOrcamentosDaObra?: ItemOrcamento[]
): ResumoAditivosOrcamento {
  let totalAditivos = 0;
  let qtdAditivos = 0;
  let valorOriginalTotal = 0;
  let contratosCount = 0;

  for (const c of contratos) {
    const participacao = getParticipacaoContrato(c, o, obras, allOrcamentosDaObra);
    if (participacao <= 0) continue;
    contratosCount += 1;
    totalAditivos += participacao * (Number(c.valor_aditivos) || 0);
    qtdAditivos += (c.aditivos || []).length;
    valorOriginalTotal += participacao * (Number(c.valor_original ?? c.valor_contrato) || 0);
  }

  return {
    totalAditivos,
    qtdAditivos,
    valorOriginalTotal,
    contratosCount,
  };
}

/**
 * Extrai o mês e ano no formato "AA/MM" a partir de uma data ISO (YYYY-MM-DD)
 */
export function extractMesAno(dataIso?: string | null): string | null {
  if (!dataIso) return null;
  const parts = dataIso.trim().split('-');
  if (parts.length >= 2) {
    const ano = parts[0].length === 4 ? parts[0].slice(-2) : parts[0];
    const mes = parts[1].padStart(2, '0');
    return `${ano}/${mes}`;
  }
  return null;
}

/**
 * Critérios de agrupamento temporal da Curva S
 */
export type CriterioCurvaS = 'competencia' | 'desembolso' | 'medicao';

/**
 * Resolve o mês de referência de uma medição com fallback inteligente:
 * - 'competencia': Prioriza o preenchimento em m.mes_competencia. Se em branco, infere pelas datas.
 * - 'desembolso': Focado em Fluxo de Caixa / Pagamento. Se a medição estiver 'Pago' e tiver data_pagamento, usa o mês do pagamento. Se 'A Medir', usa a data prevista.
 * - 'medicao': Focado no avanço físico da obra. Usa data_medicao ou data_prevista.
 */
export function resolveMesMedicao(
  m: Medicao,
  criterio: CriterioCurvaS = 'desembolso'
): string {
  // 1. Se critério for 'desembolso' (Fluxo de Caixa Real)
  if (criterio === 'desembolso') {
    // Se tiver data_pagamento (seja 'Pago' ou 'A Pagar' com quitação agendada), prioriza o mês do desembolso
    if (m.data_pagamento) {
      const extraido = extractMesAno(m.data_pagamento);
      if (extraido) return extraido;
    }
    if (m.data_prevista) {
      const extraido = extractMesAno(m.data_prevista);
      if (extraido) return extraido;
    }
    if (m.mes_competencia && m.mes_competencia.trim() !== '' && m.mes_competencia !== 'Sem data') {
      return m.mes_competencia.trim();
    }
  }

  // 2. Se critério for 'medicao' (Avanço Físico de Obra)
  if (criterio === 'medicao') {
    if (m.data_medicao) {
      const extraido = extractMesAno(m.data_medicao);
      if (extraido) return extraido;
    }
    if (m.data_prevista) {
      const extraido = extractMesAno(m.data_prevista);
      if (extraido) return extraido;
    }
    if (m.mes_competencia && m.mes_competencia.trim() !== '' && m.mes_competencia !== 'Sem data') {
      return m.mes_competencia.trim();
    }
  }

  // 3. Critério 'competencia' (Padrão) - Prioriza mes_competencia explícito
  if (m.mes_competencia && m.mes_competencia.trim() !== '' && m.mes_competencia !== 'Sem data') {
    return m.mes_competencia.trim();
  }

  // Fallbacks automáticos se mes_competencia estiver vazio:
  if (m.data_pagamento) {
    const extraido = extractMesAno(m.data_pagamento);
    if (extraido) return extraido;
  }
  if (m.data_medicao) {
    const extraido = extractMesAno(m.data_medicao);
    if (extraido) return extraido;
  }
  if (m.data_prevista) {
    const extraido = extractMesAno(m.data_prevista);
    if (extraido) return extraido;
  }
  if (m.data_referencia) {
    const extraido = extractMesAno(m.data_referencia);
    if (extraido) return extraido;
  }

  return 'Sem data';
}

/**
 * Gera pontos para o gráfico e tabela da Curva de Desembolso (Curva S)
 */
export function calculateCurvaDesembolso(
  medicoes: Medicao[],
  filtroObra?: string | null,
  filtroEmpresa?: string | null,
  contratos?: Contrato[] | null,
  filtroCategoria?: CategoriaContrato | null,
  criterio: CriterioCurvaS = 'desembolso',
  obras?: Obra[]
): CurvaDesembolsoPonto[] {
  // Mapa de categoria por contrato_id
  const catPorContrato: Record<string, string> = {};
  if (contratos) {
    contratos.forEach((c) => {
      catPorContrato[c.id] = c.categoria || 'Projeto';
    });
  }

  const canonFiltro = filtroObra ? getCanonicalObra(filtroObra, obras) : '';
  const matchObra = (val?: string | null) => !canonFiltro || getCanonicalObra(val, obras) === canonFiltro;

  const filtered = medicoes.filter((m) => {
    if (m.status === 'Cancelado' || (m.status as any) === 'Cancelada') return false;
    if (!matchObra(m.obra)) return false;
    if (filtroEmpresa && m.empresa !== filtroEmpresa) return false;
    if (filtroCategoria && catPorContrato[m.contrato_id] && catPorContrato[m.contrato_id] !== filtroCategoria) {
      return false;
    }
    // Medições futuras ('A Medir') de obras Paralisadas ou Canceladas não entram na projeção da Curva S
    if (m.status === 'A Medir' && obras && obras.length > 0) {
      const stObra = getObraStatus(m.obra, obras);
      if (stObra === 'Paralisada' || stObra === 'Cancelada') return false;
    }
    return true;
  });

  const mesMap: Record<
    string,
    { pago: number; aPagar: number; aMedir: number; previsto: number; realizado: number }
  > = {};

  for (const m of filtered) {
    const mesKey = resolveMesMedicao(m, criterio);
    if (!mesMap[mesKey]) {
      mesMap[mesKey] = { pago: 0, aPagar: 0, aMedir: 0, previsto: 0, realizado: 0 };
    }

    const valor = Number(m.valor_medicao) || 0;

    // Classificação por status
    if (m.status === 'Pago') {
      mesMap[mesKey].pago += valor;
    } else if (m.status === 'Medido' || m.status === 'A Pagar') {
      // Medido / A Pagar: serviço atestado/com nota fiscal emitida, aguardando quitação
      mesMap[mesKey].aPagar += valor;
    } else {
      // 'A Medir': serviço futuro sem nota fiscal emitida
      mesMap[mesKey].aMedir += valor;
    }

    // Alocação de previsto x realizado conforme o critério
    if (criterio === 'desembolso') {
      // Fluxo de Caixa Real: Realizado é apenas o que já foi liquidado (Pago).
      // Previsto a desembolsar no futuro é o comprometido (A Pagar com NF) + estimado (A Medir sem NF).
      if (m.status === 'Pago') {
        mesMap[mesKey].realizado += valor;
      } else {
        mesMap[mesKey].previsto += valor;
      }
    } else {
      // 'medicao' (Avanço Físico) ou 'competencia' (Despesa Incorrida):
      // Realizado é tudo o que já foi medido/atestado em campo (Pago + Medido + A Pagar).
      // Previsto é apenas o que ainda está A Medir.
      if (m.status === 'Pago' || m.status === 'Medido' || m.status === 'A Pagar') {
        mesMap[mesKey].realizado += valor;
      } else {
        mesMap[mesKey].previsto += valor;
      }
    }
  }

  // Ordenar cronologicamente
  const mesesOrdenados = Object.keys(mesMap)
    .map((mes) => {
      const { label, sortKey } = parseMesCompetencia(mes);
      return {
        mesOriginal: mes,
        mesFormatado: label,
        mesSortKey: sortKey,
        pago: mesMap[mes].pago,
        aPagar: mesMap[mes].aPagar,
        aMedir: mesMap[mes].aMedir,
        previsto: mesMap[mes].previsto,
        realizado: mesMap[mes].realizado,
      };
    })
    .sort((a, b) => a.mesSortKey.localeCompare(b.mesSortKey));

  let acumPrevisto = 0;
  let acumRealizado = 0;
  let acumTotal = 0;

  return mesesOrdenados.map((item) => {
    const totalMes = item.pago + item.aPagar + item.aMedir;
    acumPrevisto += item.previsto;
    acumRealizado += item.realizado;
    acumTotal += totalMes;

    return {
      mes: item.mesOriginal,
      mesFormatado: item.mesFormatado,
      mesSortKey: item.mesSortKey,
      pago: item.pago,
      aPagar: item.aPagar,
      aMedir: item.aMedir,
      previsto: item.previsto,
      realizado: item.realizado,
      total: totalMes,
      acumuladoPrevisto: acumPrevisto,
      acumuladoRealizado: acumRealizado,
      acumuladoTotal: acumTotal,
    };
  });
}

/**
 * Calcula os KPIs gerais para o painel de orçamentos e medições
 */
export function calculateKpis(
  orcamentos: ItemOrcamento[],
  contratos: Contrato[],
  medicoes: Medicao[],
  filtroObra?: string | null,
  filtroCategoria?: CategoriaContrato | null,
  obras?: Obra[]
): KpiOrcamento {
  const canonFiltro = filtroObra ? getCanonicalObra(filtroObra, obras) : '';
  const matchObra = (val?: string | null) => !canonFiltro || getCanonicalObra(val, obras) === canonFiltro;

  const orcsDaObra = orcamentos.filter((o) => matchObra(o.obra || o.nome_obra));
  const ctsDaObra = contratos.filter((c) => matchObra(c.obra));

  // Mapa de categoria por contrato: se o contrato estiver vinculado a um pacote orçamentário, herda sua categoria
  const catPorContrato: Record<string, CategoriaContrato> = {};
  ctsDaObra.forEach((c) => {
    const matchedOrc = getOrcamentoPrincipalDoContrato(c, orcsDaObra, obras);
    if (matchedOrc) {
      catPorContrato[c.id] = normalizeCategoria(matchedOrc.categoria, matchedOrc.disciplina);
    } else {
      catPorContrato[c.id] = normalizeCategoria(c.categoria, c.disciplina);
    }
  });

  const filteredOrc = orcsDaObra.filter((o) => {
    if (filtroCategoria && normalizeCategoria(o.categoria, o.disciplina) !== filtroCategoria) return false;
    return true;
  });

  const filteredCt = ctsDaObra.filter((c) => {
    const cat = catPorContrato[c.id] || normalizeCategoria(c.categoria, c.disciplina);
    if (filtroCategoria && cat !== filtroCategoria) return false;
    return true;
  });

  const filteredMed = medicoes.filter((m) => {
    if (!matchObra(m.obra)) return false;
    if (filtroCategoria && catPorContrato[m.contrato_id] && catPorContrato[m.contrato_id] !== filtroCategoria) {
      return false;
    }
    return true;
  });

  const totalOrcado = filteredOrc.reduce((acc, o) => acc + (o.orcamento_base || 0), 0);
  const totalContratado = filteredCt.reduce((acc, c) => acc + (c.valor_contrato || 0), 0);
  const percentualContratado = totalOrcado > 0 ? totalContratado / totalOrcado : 0;

  // Valor real que ainda falta contratar e apuração de economia / desvio
  let faltaContratar = 0;
  let qtdFaltaContratar = 0;
  let faltaContratarPausado = 0;
  let qtdFaltaContratarPausado = 0;
  let totalTendencia = 0;
  let orcadoContratados = 0;
  let contratadoNosOrcamentos = 0;
  let totalEconomiaItens = 0;
  let totalEstouroItens = 0;
  let orcadoComparavel = 0;
  // Mapa acumulador para o Resumo de Viabilidade por Categoria (todas as categorias da obra)
  const catViabMap: Record<CategoriaContrato, {
    orcamentoBase: number;
    saldoAContratar: number;
    valorTendencia: number;
    qtdItens: number;
  }> = {} as any;

  CATEGORIA_CONTRATO_OPCOES.forEach((cat) => {
    catViabMap[cat] = {
      orcamentoBase: 0,
      saldoAContratar: 0,
      valorTendencia: 0,
      qtdItens: 0,
    };
  });

  for (const o of orcsDaObra) {
    const cat = normalizeCategoria(o.categoria, o.disciplina);
    const base = Number(o.orcamento_base) || 0;
    const contratadoItem = Number(o.valor_contratado) || 0;
    const stObra = getObraStatus(o.obra || o.nome_obra, obras);
    const hasCustomTendencia =
      o.valor_tendencia !== undefined &&
      o.valor_tendencia !== null &&
      Number(o.valor_tendencia) >= 0;
    const valorReferencia = hasCustomTendencia ? Number(o.valor_tendencia) : base;

    const isCancelado = o.status === 'Cancelado';
    const isFechado = o.status === 'Contratado';

    let itemSaldo = 0;
    let itemSaldoPausado = 0;
    let itemTendencia = 0;

    if (isCancelado) {
      if (stObra === 'Cancelada') {
        itemSaldo = 0;
        itemTendencia = 0;
      } else {
        itemSaldo = 0;
        itemTendencia = contratadoItem;
      }
    } else if (!isFechado) {
      if (stObra === 'Cancelada') {
        itemSaldo = 0;
        itemTendencia = 0;
      } else {
        const saldoAberto = Math.max(0, valorReferencia - contratadoItem);
        if (saldoAberto > 0) {
          if (stObra === 'Paralisada') {
            itemSaldoPausado = saldoAberto;
          } else {
            itemSaldo = saldoAberto;
          }
        }
        itemTendencia = valorReferencia;
      }
    } else {
      // isFechado (Contratado)
      if (hasCustomTendencia && Number(o.valor_tendencia) > contratadoItem) {
        const saldoResidual = Number(o.valor_tendencia) - contratadoItem;
        if (stObra === 'Paralisada') {
          itemSaldoPausado = saldoResidual;
        } else {
          itemSaldo = saldoResidual;
        }
        itemTendencia = Number(o.valor_tendencia);
      } else {
        itemSaldo = 0;
        itemTendencia = contratadoItem;
      }
    }

    // Acumula na viabilidade por categoria
    if (catViabMap[cat]) {
      catViabMap[cat].orcamentoBase += base;
      catViabMap[cat].qtdItens += 1;
      catViabMap[cat].saldoAContratar += itemSaldo + itemSaldoPausado;
      catViabMap[cat].valorTendencia += itemTendencia;
    }

    // Se o item estiver dentro do filtro de categoria ativo, acumula nos KPIs gerais
    const matchesFilterCat = !filtroCategoria || cat === filtroCategoria;
    if (matchesFilterCat) {
      if (isCancelado) {
        if (stObra !== 'Cancelada') {
          if (contratadoItem > 0) {
            orcadoContratados += base;
            contratadoNosOrcamentos += contratadoItem;
          }
          orcadoComparavel += base;
          if (base > contratadoItem) {
            totalEconomiaItens += (base - contratadoItem);
          } else if (contratadoItem > base) {
            totalEstouroItens += (contratadoItem - base);
          }
          totalTendencia += itemTendencia;
        }
      } else if (!isFechado) {
        if (stObra !== 'Cancelada') {
          faltaContratar += itemSaldo;
          if (itemSaldo > 0) qtdFaltaContratar++;
          faltaContratarPausado += itemSaldoPausado;
          if (itemSaldoPausado > 0) qtdFaltaContratarPausado++;
          orcadoComparavel += base;
          totalTendencia += itemTendencia;
        }
      } else {
        orcadoContratados += base;
        orcadoComparavel += base;
        contratadoNosOrcamentos += contratadoItem;
        if (contratadoItem < base) {
          totalEconomiaItens += base - contratadoItem;
        } else if (contratadoItem > base) {
          totalEstouroItens += contratadoItem - base;
        }

        faltaContratar += itemSaldo;
        if (itemSaldo > 0) qtdFaltaContratar++;
        faltaContratarPausado += itemSaldoPausado;
        if (itemSaldoPausado > 0) qtdFaltaContratarPausado++;
        totalTendencia += itemTendencia;
      }
    }
  }

  // O saldo real a contratar considera apenas as linhas não canceladas (ativas + pausadas)
  const saldoAContratar = faltaContratar + faltaContratarPausado;

  // Compara o valor contratado dos itens fechados apenas contra o Orçado Base desses itens já contratados
  const diferencaContratados = contratadoNosOrcamentos - orcadoContratados; // < 0 = economia nos contratados; > 0 = desvio nos contratados
  const custoTotalPrevisto = totalContratado + faltaContratar + faltaContratarPausado;
  const diferencaOrcamento =
    orcadoComparavel > 0 ? custoTotalPrevisto - orcadoComparavel : custoTotalPrevisto - totalOrcado;

  let totalPago = 0;
  let totalMedidoPendente = 0;
  let totalPrevistoAMedir = 0;
  let totalCancelado = 0;
  let totalEmAtraso = 0;
  let qtdEmAtraso = 0;
  let totalMedidoNaoPago = 0;
  let qtdMedidoNaoPago = 0;
  let totalAMedirAtrasado = 0;
  let qtdAMedirAtrasado = 0;

  const medidoPorContrato: Record<string, number> = {};

  for (const m of filteredMed) {
    const cid = String(m.contrato_id).trim();
    const valMed = Number(m.valor_medicao) || 0;
    const stObraMed = getObraStatus(m.obra, obras);

    if (m.status === 'Pago') {
      totalPago += valMed;
      medidoPorContrato[cid] = (medidoPorContrato[cid] || 0) + valMed;
    } else if (m.status === 'Medido' || m.status === 'A Pagar') {
      totalMedidoPendente += valMed;
      medidoPorContrato[cid] = (medidoPorContrato[cid] || 0) + valMed;
      if (isMedicaoEmAtraso(m, undefined, obras)) {
        totalEmAtraso += valMed;
        qtdEmAtraso++;
        totalMedidoNaoPago += valMed;
        qtdMedidoNaoPago++;
      }
    } else if (m.status === 'Cancelado' || (m.status as any) === 'Cancelada') {
      totalCancelado += valMed;
    } else {
      // 'A Medir' — apenas soma no previsto a medir ativo se a obra não estiver Paralisada nem Cancelada
      if (stObraMed !== 'Paralisada' && stObraMed !== 'Cancelada') {
        totalPrevistoAMedir += valMed;
        if (isMedicaoEmAtraso(m, undefined, obras)) {
          totalEmAtraso += valMed;
          qtdEmAtraso++;
          totalAMedirAtrasado += valMed;
          qtdAMedirAtrasado++;
        }
      }
    }
  }

  const totalMedido = totalPago + totalMedidoPendente;

  // Separação do saldo contratual não medido conforme status da Obra:
  // - Obras Ativas/Concluídas -> saldoAMedir
  // - Obras Paralisadas -> saldoPausado (possivelmente será medido, mas não entra na tag 'A Medir')
  // - Obras Canceladas (com contrato ativo não distratado) -> saldoADistratar
  let saldoAMedir = 0;
  let saldoPausado = 0;
  let saldoADistratar = 0;

  for (const c of filteredCt) {
    const cid = String(c.id).trim();
    const medCt = medidoPorContrato[cid] ?? (Number(c.valor_medido) || 0);
    const saldoCt = Math.max(0, (Number(c.valor_contrato) || 0) - medCt);
    if (saldoCt <= 0) continue;

    const stObra = getObraStatus(c.obra, obras);
    if (stObra === 'Paralisada') {
      if (c.status !== 'Distratado') {
        saldoPausado += saldoCt;
      }
    } else if (stObra === 'Cancelada') {
      if (c.status !== 'Distratado') {
        saldoADistratar += saldoCt;
      }
    } else {
      saldoAMedir += saldoCt;
    }
  }

  const percentualMedido = totalContratado > 0 ? totalMedido / totalContratado : 0;
  const saldoSemCronograma = Math.max(0, saldoAMedir - totalPrevistoAMedir);

  const totalProjetosContratado = ctsDaObra
    .filter((c) => (catPorContrato[c.id] || normalizeCategoria(c.categoria, c.disciplina)) === 'Projeto')
    .reduce((acc, c) => acc + (Number(c.valor_contrato) || 0), 0);

  const totalLegalizacaoContratado = ctsDaObra
    .filter((c) => (catPorContrato[c.id] || normalizeCategoria(c.categoria, c.disciplina)) === 'Legalização')
    .reduce((acc, c) => acc + (Number(c.valor_contrato) || 0), 0);

  const totalQualidadeContratado = ctsDaObra
    .filter((c) => (catPorContrato[c.id] || normalizeCategoria(c.categoria, c.disciplina)) === 'Qualidade')
    .reduce((acc, c) => acc + (Number(c.valor_contrato) || 0), 0);

  const totalOrcamentoContratado = ctsDaObra
    .filter((c) => (catPorContrato[c.id] || normalizeCategoria(c.categoria, c.disciplina)) === 'Orçamento')
    .reduce((acc, c) => acc + (Number(c.valor_contrato) || 0), 0);

  const totalNovosNegociosContratado = ctsDaObra
    .filter((c) => {
      const cat = catPorContrato[c.id] || normalizeCategoria(c.categoria, c.disciplina);
      return cat === 'Novos Negócios' || cat === ('Negócios' as any);
    })
    .reduce((acc, c) => acc + (Number(c.valor_contrato) || 0), 0);
  const totalNegociosContratado = totalNovosNegociosContratado;

  const totalObraContratado = ctsDaObra
    .filter((c) => (catPorContrato[c.id] || normalizeCategoria(c.categoria, c.disciplina)) === 'Obra')
    .reduce((acc, c) => acc + (Number(c.valor_contrato) || 0), 0);

  // Resumo Executivo sintético por Categoria para atualização de Viabilidade (base da obra)
  const resumoViabilidade: ResumoViabilidadeCategoria[] = CATEGORIA_CONTRATO_OPCOES.map((cat) => {
    const item = catViabMap[cat];
    const ctsCat = ctsDaObra.filter((c) => (catPorContrato[c.id] || normalizeCategoria(c.categoria, c.disciplina)) === cat);
    const valorContratado = ctsCat.reduce((acc, c) => acc + (Number(c.valor_contrato) || 0), 0);
    const desvioValor = item.valorTendencia - item.orcamentoBase;
    const desvioPercentual = item.orcamentoBase > 0 ? (desvioValor / item.orcamentoBase) * 100 : 0;
    const percentualContratado = item.orcamentoBase > 0 ? (valorContratado / item.orcamentoBase) * 100 : 0;

    return {
      categoria: cat,
      orcamentoBase: item.orcamentoBase,
      valorContratado,
      saldoAContratar: item.saldoAContratar,
      valorTendencia: item.valorTendencia,
      desvioValor,
      desvioPercentual,
      percentualContratado,
      qtdItens: item.qtdItens,
      qtdContratos: ctsCat.length,
    };
  });

  return {
    totalOrcado,
    orcadoContratados,
    totalContratado,
    saldoAContratar,
    percentualContratado,
    totalMedido,
    saldoAMedir,
    saldoPausado,
    saldoADistratar,
    percentualMedido,
    totalPago,
    totalMedidoPendente,
    totalPrevistoAMedir,
    totalCancelado,
    totalContratosCount: filteredCt.length,
    totalMedicoesCount: filteredMed.length,
    totalProjetosContratado,
    totalLegalizacaoContratado,
    totalQualidadeContratado,
    totalOrcamentoContratado,
    totalNegociosContratado,
    totalNovosNegociosContratado,
    totalObraContratado,
    totalEmAtraso,
    qtdEmAtraso,
    totalMedidoNaoPago,
    qtdMedidoNaoPago,
    totalAMedirAtrasado,
    qtdAMedirAtrasado,
    saldoSemCronograma,
    faltaContratar,
    qtdFaltaContratar,
    faltaContratarPausado,
    qtdFaltaContratarPausado,
    custoTotalPrevisto,
    diferencaOrcamento,
    diferencaContratados,
    totalEconomiaItens,
    totalEstouroItens,
    totalTendencia,
    desvioTendencia: totalTendencia - totalOrcado,
    resumoViabilidade,
  };
}

/**
 * Calcula a relação limpa de desembolso para 30, 60 e 90 dias
 */
export function calculateJanela306090(
  medicoes: Medicao[],
  contratos?: Contrato[] | null,
  filtroObra?: string | null,
  filtroFornecedor?: string | null,
  filtroCategoria?: CategoriaContrato | null,
  dataReferencia?: string,
  obras?: Obra[]
): JanelaCaixa306090 {
  const catPorContrato: Record<string, string> = {};
  if (contratos) {
    contratos.forEach((c) => {
      catPorContrato[c.id] = c.categoria || 'Projeto';
    });
  }

  const canonFiltro = filtroObra ? getCanonicalObra(filtroObra, obras) : '';
  const matchObra = (val?: string | null) => !canonFiltro || getCanonicalObra(val, obras) === canonFiltro;

  const pendentes = medicoes.filter((m) => {
    if (m.status === 'Pago' || m.status === 'Cancelado' || (m.status as any) === 'Cancelada') return false;
    if (!matchObra(m.obra)) return false;
    if (filtroFornecedor && m.empresa !== filtroFornecedor) return false;
    if (filtroCategoria && catPorContrato[m.contrato_id] && catPorContrato[m.contrato_id] !== filtroCategoria) {
      return false;
    }
    // Medições 'A Medir' de obras Paralisadas ou Canceladas não entram na janela de desembolso 30/60/90d
    if (m.status === 'A Medir' && obras && obras.length > 0) {
      const stObra = getObraStatus(m.obra, obras);
      if (stObra === 'Paralisada' || stObra === 'Cancelada') return false;
    }
    return true;
  });

  const todayStr = dataReferencia || new Date().toISOString().split('T')[0];
  const [anoRefStr, mesRefStr] = todayStr.split('-');
  const anoBase = parseInt(anoRefStr, 10);
  const mesBase = parseInt(mesRefStr, 10);

  const buildMonth = (y: number, m: number): { sortKey: string; label: string } => {
    const dt = new Date(y, m - 1, 1);
    const yr = dt.getFullYear();
    const mo = dt.getMonth() + 1;
    const sortKey = `${yr}-${String(mo).padStart(2, '0')}`;
    const mesesNomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const label = `${mesesNomes[mo - 1]}/${String(yr).slice(-2)}`;
    return { sortKey, label };
  };

  let m30 = buildMonth(anoBase, mesBase);
  let m60 = buildMonth(anoBase, mesBase + 1);
  let m90 = buildMonth(anoBase, mesBase + 2);

  // Se o cronograma ativo estiver concentrado em outros meses, ancora nos 3 próximos meses com saldo pendente
  const mesesAtivos = new Set<string>();
  for (const m of pendentes) {
    const { sortKey } = parseMesCompetencia(resolveMesMedicao(m, 'desembolso'));
    if (sortKey !== '9999-99') mesesAtivos.add(sortKey);
  }

  if (
    !mesesAtivos.has(m30.sortKey) &&
    !mesesAtivos.has(m60.sortKey) &&
    !mesesAtivos.has(m90.sortKey) &&
    mesesAtivos.size > 0
  ) {
    const ordenados = Array.from(mesesAtivos).sort();
    const idxFuturo = ordenados.findIndex((k) => k >= m30.sortKey);
    const anchor = idxFuturo >= 0 ? ordenados[idxFuturo] : ordenados[Math.max(0, ordenados.length - 3)];
    const [yS, mS] = anchor.split('-');
    const yN = parseInt(yS, 10);
    const mN = parseInt(mS, 10);
    if (!isNaN(yN) && !isNaN(mN)) {
      m30 = buildMonth(yN, mN);
      m60 = buildMonth(yN, mN + 1);
      m90 = buildMonth(yN, mN + 2);
    }
  }

  const makeMes = (info: { sortKey: string; label: string }): MesJanela306090 => ({
    mesSortKey: info.sortKey,
    mesFormatado: info.label,
    medidoComNF: 0,
    aMedirPrevisto: 0,
    total: 0,
  });

  const mes30 = makeMes(m30);
  const mes60 = makeMes(m60);
  const mes90 = makeMes(m90);
  let atrasadoAnterior = 0;

  for (const m of pendentes) {
    const { sortKey } = parseMesCompetencia(resolveMesMedicao(m, 'desembolso'));
    const val = Number(m.valor_medicao) || 0;
    const isMedido = m.status === 'A Pagar' || m.status === 'Medido';

    if (sortKey < m30.sortKey) {
      atrasadoAnterior += val;
    } else if (sortKey === m30.sortKey) {
      if (isMedido) mes30.medidoComNF += val;
      else mes30.aMedirPrevisto += val;
      mes30.total += val;
    } else if (sortKey === m60.sortKey) {
      if (isMedido) mes60.medidoComNF += val;
      else mes60.aMedirPrevisto += val;
      mes60.total += val;
    } else if (sortKey === m90.sortKey) {
      if (isMedido) mes90.medidoComNF += val;
      else mes90.aMedirPrevisto += val;
      mes90.total += val;
    }
  }

  return {
    mes30,
    mes60,
    mes90,
    total90Dias: {
      medidoComNF: mes30.medidoComNF + mes60.medidoComNF + mes90.medidoComNF,
      aMedirPrevisto: mes30.aMedirPrevisto + mes60.aMedirPrevisto + mes90.aMedirPrevisto,
      total: mes30.total + mes60.total + mes90.total,
    },
    atrasadoAnterior,
  };
}

/**
 * Consolida os dados por Disciplina para exibição visual com barra de progresso
 */
export function calculateConsolidadoDisciplinas(
  orcamentos: ItemOrcamento[],
  filtroObra?: string | null,
  filtroCategoria?: CategoriaContrato | null,
  obras?: Obra[]
): ItemConsolidadoDisciplina[] {
  const canonFiltro = filtroObra ? getCanonicalObra(filtroObra, obras) : '';
  const matchObra = (val?: string | null) => !canonFiltro || getCanonicalObra(val, obras) === canonFiltro;

  const filtered = orcamentos.filter((o) => {
    if (!matchObra(o.obra || o.nome_obra)) return false;
    if (filtroCategoria && normalizeCategoria(o.categoria, o.disciplina) !== filtroCategoria) return false;
    return true;
  });

  const map: Record<
    string,
    {
      orcamentoBase: number;
      orcadoComparavel: number;
      orcadoContratados: number;
      valorContratado: number;
      faltaContratar: number;
      faltaContratarPausado: number;
      economiaContratados: number;
      estouroContratados: number;
      valorMedido: number;
      valorAMedir: number;
      saldoPausado: number;
      saldoADistratar: number;
      valorTendencia: number;
    }
  > = {};

  for (const o of filtered) {
    const disc = o.disciplina || 'OUTROS';
    if (!map[disc]) {
      map[disc] = {
        orcamentoBase: 0,
        orcadoComparavel: 0,
        orcadoContratados: 0,
        valorContratado: 0,
        faltaContratar: 0,
        faltaContratarPausado: 0,
        economiaContratados: 0,
        estouroContratados: 0,
        valorMedido: 0,
        valorAMedir: 0,
        saldoPausado: 0,
        saldoADistratar: 0,
        valorTendencia: 0,
      };
    }

    const base = Number(o.orcamento_base) || 0;
    const contratado = Number(o.valor_contratado) || 0;
    const medido = Number(o.valor_medido) || 0;
    const stObra = getObraStatus(o.obra || o.nome_obra, obras);

    map[disc].orcamentoBase += base;
    map[disc].valorContratado += contratado;
    map[disc].valorMedido += medido;

    const saldoMedItem = Math.max(0, contratado - medido);
    if (saldoMedItem > 0) {
      if (stObra === 'Paralisada') {
        map[disc].saldoPausado += saldoMedItem;
      } else if (stObra === 'Cancelada') {
        map[disc].saldoADistratar += saldoMedItem;
      } else {
        map[disc].valorAMedir += saldoMedItem;
      }
    }

    const hasCustomTendencia =
      o.valor_tendencia !== undefined &&
      o.valor_tendencia !== null &&
      Number(o.valor_tendencia) >= 0;
    const valorReferencia = hasCustomTendencia ? Number(o.valor_tendencia) : base;

    const isCancelado = o.status === 'Cancelado';
    const isFechado = o.status === 'Contratado';

    let itemSaldo = 0;
    let itemSaldoPausado = 0;
    let itemTendencia = 0;

    if (isCancelado) {
      if (stObra === 'Cancelada') {
        itemSaldo = 0;
        itemTendencia = 0;
      } else {
        itemSaldo = 0;
        itemTendencia = contratado;
        if (contratado > 0) {
          map[disc].orcadoContratados += base;
        }
        map[disc].orcadoComparavel += base;
        if (base > contratado) {
          map[disc].economiaContratados += base - contratado;
        } else if (contratado > base) {
          map[disc].estouroContratados += contratado - base;
        }
      }
    } else if (!isFechado) {
      if (stObra === 'Cancelada') {
        itemSaldo = 0;
        itemTendencia = 0;
      } else {
        const saldoAberto = Math.max(0, valorReferencia - contratado);
        if (saldoAberto > 0) {
          if (stObra === 'Paralisada') {
            itemSaldoPausado = saldoAberto;
          } else {
            itemSaldo = saldoAberto;
          }
        }
        itemTendencia = valorReferencia;
        map[disc].orcadoComparavel += base;
      }
    } else {
      // isFechado (Contratado)
      map[disc].orcadoContratados += base;
      map[disc].orcadoComparavel += base;
      if (contratado < base) {
        map[disc].economiaContratados += base - contratado;
      } else if (contratado > base) {
        map[disc].estouroContratados += contratado - base;
      }

      if (hasCustomTendencia && Number(o.valor_tendencia) > contratado) {
        const saldoResidual = Number(o.valor_tendencia) - contratado;
        if (stObra === 'Paralisada') {
          itemSaldoPausado = saldoResidual;
        } else {
          itemSaldo = saldoResidual;
        }
        itemTendencia = Number(o.valor_tendencia);
      } else {
        itemSaldo = 0;
        itemTendencia = contratado;
      }
    }

    map[disc].faltaContratar += itemSaldo;
    map[disc].faltaContratarPausado += itemSaldoPausado;
    map[disc].valorTendencia += itemTendencia;
  }

  return Object.entries(map)
    .map(([disciplina, d]) => {
      const totalPrevisto = d.valorContratado + d.faltaContratar + d.faltaContratarPausado;
      const baseRef = d.orcadoComparavel > 0 ? d.orcadoComparavel : d.orcamentoBase;
      const diferencaOrcamento = totalPrevisto - baseRef;
      const diferencaContratados = d.valorContratado - d.orcadoContratados;
      return {
        disciplina,
        orcamentoBase: d.orcamentoBase,
        orcadoContratados: d.orcadoContratados,
        valorContratado: d.valorContratado,
        faltaContratar: d.faltaContratar,
        faltaContratarPausado: d.faltaContratarPausado,
        totalPrevisto,
        valorTendencia: d.valorTendencia,
        diferencaOrcamento,
        diferencaContratados,
        economiaContratados: d.economiaContratados,
        estouroContratados: d.estouroContratados,
        valorMedido: d.valorMedido,
        valorAMedir: d.valorAMedir,
        saldoPausado: d.saldoPausado,
        saldoADistratar: d.saldoADistratar,
        percentualContratadoSobreBase: d.orcamentoBase > 0 ? d.valorContratado / d.orcamentoBase : 0,
        percentualMedidoSobreContratado: d.valorContratado > 0 ? d.valorMedido / d.valorContratado : 0,
      };
    })
    .sort((a, b) => b.totalPrevisto - a.totalPrevisto);
}

/**
 * Consolida os Contratos com barras de progresso (Pago, Medido a Pagar, Valor a Medir e Desvio vs. Orçado)
 */
export function calculateConsolidadoContratos(
  contratos: Contrato[],
  medicoes: Medicao[],
  filtroObra?: string | null,
  filtroFornecedor?: string | null,
  filtroCategoria?: CategoriaContrato | null,
  orcamentos?: ItemOrcamento[] | null,
  obras?: Obra[]
): ItemConsolidadoContrato[] {
  const pagoPorContrato: Record<string, number> = {};
  const aPagarPorContrato: Record<string, number> = {};

  for (const m of medicoes) {
    const cid = String(m.contrato_id).trim();
    const val = Number(m.valor_medicao) || 0;
    if (m.status === 'Pago') {
      pagoPorContrato[cid] = (pagoPorContrato[cid] || 0) + val;
    } else if (m.status === 'Medido' || m.status === 'A Pagar') {
      aPagarPorContrato[cid] = (aPagarPorContrato[cid] || 0) + val;
    }
  }

  const canonFiltro = filtroObra ? getCanonicalObra(filtroObra, obras) : '';
  const matchObra = (val?: string | null) => !canonFiltro || getCanonicalObra(val, obras) === canonFiltro;

  return contratos
    .filter((c) => {
      if (!matchObra(c.obra)) return false;
      if (filtroFornecedor && c.empresa !== filtroFornecedor) return false;
      if (filtroCategoria && normalizeCategoria(c.categoria, c.disciplina) !== filtroCategoria) return false;
      return true;
    })
    .map((c) => {
      const cid = String(c.id).trim();
      const valorContrato = Number(c.valor_contrato) || 0;
      const valorPago = pagoPorContrato[cid] || 0;
      const valorMedidoAPagar = aPagarPorContrato[cid] || 0;
      const valorMedidoTotal = valorPago + valorMedidoAPagar;
      const saldoRestante = Math.max(0, valorContrato - valorMedidoTotal);
      const statusObra = getObraStatus(c.obra, obras);

      let valorAMedir = 0;
      let saldoPausado = 0;
      let saldoADistratar = 0;

      if (statusObra === 'Paralisada' && c.status !== 'Distratado') {
        saldoPausado = saldoRestante;
      } else if (statusObra === 'Cancelada' && c.status !== 'Distratado') {
        saldoADistratar = saldoRestante;
      } else {
        valorAMedir = saldoRestante;
      }

      // Na Consolidação de Contratos, o desvio refere-se estritamente a alterações contratuais (aditivos ou distratos).
      // A comparação com o Orçamento Base da disciplina pertence exclusivamente à Consolidação por Disciplina.
      const valorAditivos = Number(c.valor_aditivos) || 0;
      const valorOriginal = Number(c.valor_original) || Math.max(0, valorContrato - valorAditivos);
      const isDistratado = c.status === 'Distratado' || !!c.distrato;

      let valorDesvio = 0;
      let tipoDesvio: 'aditivo' | 'distrato' | 'supressao' | null = null;

      if (valorAditivos > 1) {
        valorDesvio = valorAditivos;
        tipoDesvio = 'aditivo';
      } else if (valorAditivos < -1) {
        valorDesvio = Math.abs(valorAditivos);
        tipoDesvio = 'supressao';
      } else if (isDistratado) {
        tipoDesvio = 'distrato';
        const reducao = valorOriginal > valorContrato ? valorOriginal - valorContrato : 0;
        if (reducao > 1) {
          valorDesvio = reducao;
        }
      }

      const orcamentoBase = valorOriginal;

      return {
        id: c.id,
        num_sienge: c.num_sienge,
        empresa: c.empresa,
        obra: c.obra,
        disciplina: c.disciplina,
        subdisciplina: c.subdisciplina,
        categoria: c.categoria || 'Projeto',
        status: c.status || 'Ativo',
        statusObra,
        valorContrato,
        valorOriginal,
        valorAditivos,
        orcamentoBase,
        valorDesvio,
        tipoDesvio,
        valorPago,
        valorMedidoAPagar,
        valorMedidoTotal,
        valorAMedir,
        saldoPausado,
        saldoADistratar,
        percentualPago: valorContrato > 0 ? Math.min(1, valorPago / valorContrato) : 0,
        percentualMedidoAPagar: valorContrato > 0 ? Math.min(1, valorMedidoAPagar / valorContrato) : 0,
        percentualMedidoTotal: valorContrato > 0 ? Math.min(1, valorMedidoTotal / valorContrato) : 0,
      };
    })
    .sort((a, b) => b.valorContrato - a.valorContrato);
}

/**
 * Verifica se uma medição está em atraso em relação à data atual
 * (Prevista para uma data/mês no passado, mas ainda não paga).
 * Medições de obras Paralisadas ou Canceladas NÃO são consideradas em atraso,
 * a não ser que a respectiva obra volte a ter status ativo.
 */
export function isMedicaoEmAtraso(m: Medicao, dataReferencia?: string, obras?: Obra[]): boolean {
  // O atraso é considerado exclusivamente quando o status da medição for 'A Medir'
  if (m.status !== 'A Medir') {
    return false;
  }

  // Obras Paralisadas ou Canceladas não entram em atraso
  if (obras && obras.length > 0) {
    const stObra = getObraStatus(m.obra, obras);
    if (stObra === 'Paralisada' || stObra === 'Cancelada') {
      return false;
    }
  }

  const todayStr = dataReferencia || new Date().toISOString().split('T')[0];

  // Se tiver data prevista explícita
  if (m.data_prevista) {
    return m.data_prevista < todayStr;
  }

  // Se não tiver data prevista, verificar pelo mês de competência (formato "AA/MM")
  if (m.mes_competencia) {
    const { sortKey } = parseMesCompetencia(m.mes_competencia);
    const todaySortKey = todayStr.substring(0, 7); // "YYYY-MM"
    return sortKey < todaySortKey;
  }

  return false;
}

/**
 * Retorna a quantidade de dias em atraso de uma medição
 */
export function getDiasAtraso(m: Medicao, dataReferencia?: string, obras?: Obra[]): number {
  if (!isMedicaoEmAtraso(m, dataReferencia, obras)) return 0;
  const todayStr = dataReferencia || new Date().toISOString().split('T')[0];
  const refDate = new Date(todayStr);

  let targetDate: Date | null = null;
  if (m.data_prevista) {
    targetDate = new Date(m.data_prevista);
  } else if (m.mes_competencia) {
    const { sortKey } = parseMesCompetencia(m.mes_competencia);
    targetDate = new Date(`${sortKey}-28`);
  }

  if (!targetDate || isNaN(targetDate.getTime())) return 0;
  const diffMs = refDate.getTime() - targetDate.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

/**
 * Mapeia obras cadastradas com nome e código legível
 */
export function getObraLabel(codigo: string, obras: Obra[]): string {
  const found = obras.find((o) => o.codigo.toUpperCase() === codigo.toUpperCase());
  if (found) {
    return `${found.codigo} - ${found.nome}`;
  }
  return codigo;
}

/**
 * Consolida os indicadores financeiros por Obra para o Quadro Resumo Executivo do Portfólio
 * Retorna apenas obras que possuam ao menos 1 item de orçamento ou 1 contrato (respeitando filtros)
 */
export function calculateConsolidadoObras(
  orcamentos: ItemOrcamento[],
  contratos: Contrato[],
  medicoes: Medicao[],
  obras: Obra[],
  filtroFornecedor?: string | null,
  filtroCategoria?: CategoriaContrato | null
): ItemConsolidadoObra[] {
  // Mapa de chave canônica para dados representativos da obra
  const canonMap = new Map<
    string,
    { codigo: string; nome: string; status: StatusObra }
  >();

  // 1. Cadastros oficiais de obras
  for (const o of obras) {
    const canon = getCanonicalObra(o.codigo, obras);
    if (canon && !canonMap.has(canon)) {
      canonMap.set(canon, {
        codigo: o.codigo,
        nome: o.nome || o.codigo,
        status: o.status || 'Ativa',
      });
    }
  }

  // 2. Obras presentes em orçamentos
  for (const item of orcamentos) {
    const val = item.obra || item.nome_obra;
    if (val) {
      const canon = getCanonicalObra(val, obras);
      if (canon && !canonMap.has(canon)) {
        const found = obras.find((o) => getCanonicalObra(o.codigo, obras) === canon);
        canonMap.set(canon, {
          codigo: found ? found.codigo : val,
          nome: found ? found.nome : val,
          status: found?.status || 'Ativa',
        });
      }
    }
  }

  // 3. Obras presentes em contratos
  for (const c of contratos) {
    if (c.obra) {
      const canon = getCanonicalObra(c.obra, obras);
      if (canon && !canonMap.has(canon)) {
        const found = obras.find((o) => getCanonicalObra(o.codigo, obras) === canon);
        canonMap.set(canon, {
          codigo: found ? found.codigo : c.obra,
          nome: found ? found.nome : c.obra,
          status: found?.status || 'Ativa',
        });
      }
    }
  }

  const result: ItemConsolidadoObra[] = [];

  for (const [canon, info] of Array.from(canonMap.entries())) {
    // Se houver filtro de fornecedor ativo, filtramos contratos e medições daquele fornecedor
    const cts = filtroFornecedor ? contratos.filter(c => c.empresa === filtroFornecedor) : contratos;
    const meds = filtroFornecedor ? medicoes.filter(m => m.empresa === filtroFornecedor) : medicoes;

    const kpiObra = calculateKpis(
      orcamentos,
      cts,
      meds,
      info.codigo,
      filtroCategoria || null,
      obras
    );

    // Exibir apenas obras que possuam orçamento ou contrato cadastrado nos filtros ativos
    if (kpiObra.totalOrcado === 0 && kpiObra.totalContratado === 0) continue;

    result.push({
      codigo: info.codigo,
      nome: info.nome,
      label: getObraLabel(info.codigo, obras),
      status: info.status,
      orcamentoBase: kpiObra.totalOrcado,
      orcadoContratados: kpiObra.orcadoContratados,
      valorContratado: kpiObra.totalContratado,
      faltaContratar: kpiObra.faltaContratar,
      faltaContratarPausado: kpiObra.faltaContratarPausado,
      totalPrevisto: kpiObra.custoTotalPrevisto,
      diferencaOrcamento: kpiObra.diferencaOrcamento,
      diferencaContratados: kpiObra.diferencaContratados,
      economiaContratados: kpiObra.totalEconomiaItens,
      estouroContratados: kpiObra.totalEstouroItens,
      valorMedido: kpiObra.totalMedido,
      valorPago: kpiObra.totalPago,
      valorAMedir: kpiObra.saldoAMedir,
      saldoPausado: kpiObra.saldoPausado,
      saldoADistratar: kpiObra.saldoADistratar,
      percentualContratadoSobreBase: kpiObra.percentualContratado,
      percentualMedidoSobreContratado: kpiObra.percentualMedido,
      contratosCount: kpiObra.totalContratosCount,
      orcamentosCount: kpiObra.qtdFaltaContratar + kpiObra.qtdFaltaContratarPausado,
    });
  }

  return result.sort((a, b) => b.totalPrevisto - a.totalPrevisto);
}

