import 'server-only';
import type {
  Contrato,
  Disciplina,
  Fornecedor,
  ItemOrcamento,
  Medicao,
  Obra,
  StatusObra,
  Subdisciplina,
} from '@/types/orcamento';
import { DataError, getStore, type Row, type TableStore } from '../data';
import type { TableName } from '../data/types';

export interface OrcamentoData {
  obras: Obra[];
  fornecedores: Fornecedor[];
  orcamentos: ItemOrcamento[];
  contratos: Contrato[];
  medicoes: Medicao[];
  disciplinas: Disciplina[];
  subdisciplinas: Subdisciplina[];
}

const isMissingColumn = (err: unknown) => err instanceof DataError && err.code === 'undefined_column';

/**
 * Grava o payload completo e, se o banco ainda não tiver as colunas estendidas,
 * repete com o payload base. O resultado da detecção fica em cache por processo.
 */
const extendedCols: Partial<Record<TableName, boolean>> = {};

async function upsertWithFallback(store: TableStore, table: TableName, full: Row, base: Row): Promise<void> {
  if (extendedCols[table] !== false) {
    try {
      await store.upsert(table, [full]);
      extendedCols[table] = true;
      return;
    } catch (err) {
      if (!isMissingColumn(err)) throw err;
      extendedCols[table] = false;
    }
  }
  await store.upsert(table, [base]);
}

/**
 * Colunas do rateio (apropriação) gravadas numa atualização à parte: se o banco ainda não tiver
 * a coluna, o resto do registro (aditivos, distrato etc.) continua sendo salvo normalmente.
 */
const optionalCols: Record<string, boolean> = {};

async function updateOptionalColumn(
  store: TableStore,
  table: TableName,
  id: string,
  col: string,
  value: unknown,
  hasValue: boolean
): Promise<void> {
  const key = `${table}.${col}`;
  if (optionalCols[key] === false) {
    if (hasValue) {
      console.warn(`Coluna "${col}" ausente em ${table}. Rode a migração do schema.sql para persistir esse dado (registro ${id}).`);
    }
    return;
  }
  try {
    await store.update(table, { [col]: value }, [{ col: 'id', op: 'eq', value: id }]);
    optionalCols[key] = true;
  } catch (err) {
    if (!isMissingColumn(err)) throw err;
    optionalCols[key] = false;
    if (hasValue) {
      console.warn(`Coluna "${col}" ausente em ${table}. Rode a migração do schema.sql para persistir esse dado (registro ${id}).`);
    }
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function fetchOrcamentoData(): Promise<OrcamentoData> {
  const store = await getStore();
  const safeSelect = (table: TableName, col: string, ascending = true) =>
    store.select<any>(table, { orderBy: [{ col, ascending }] }).catch((err) => {
      console.warn(`Aviso ao carregar ${table}:`, err instanceof Error ? err.message : err);
      return [] as any[];
    });

  const [obrasRaw, fornRaw, orcRaw, ctRaw, medRaw, discRaw, subdiscRaw] = await Promise.all([
    safeSelect('obras_cad', 'codigo'),
    safeSelect('fornecedores_cad', 'fornecedor'),
    safeSelect('orcamentos_base', 'id'),
    safeSelect('contratos_obras', 'id'),
    safeSelect('medicoes_contratos', 'data_prevista'),
    safeSelect('disciplinas_cad', 'disciplina'),
    safeSelect('subdisciplinas_cad', 'subdisciplina'),
  ]);

  const obras: Obra[] = obrasRaw.map((o: any) => ({
    id: o.id,
    codigo: o.codigo,
    nome: o.nome,
    cc: o.cc || '',
    endereco: o.endereco || null,
    status: (o.status as StatusObra) || 'Ativa',
  }));

  const fornecedores: Fornecedor[] = fornRaw.map((f: any) => ({
    id: f.id,
    id_sienge: f.id_sienge || '',
    fornecedor: f.fornecedor,
    tipo: f.tipo || '',
  }));

  const orcamentos: ItemOrcamento[] = orcRaw.map((orc: any) => ({
    id: orc.id,
    obra: orc.obra,
    nome_obra: orc.nome_obra || orc.obra,
    disciplina: orc.disciplina,
    subdisciplina: orc.subdisciplina,
    orcamento_base: Number(orc.orcamento_base) || 0,
    valor_contratado: Number(orc.valor_contratado) || 0,
    saldo_a_contratar:
      orc.saldo_a_contratar !== undefined && orc.saldo_a_contratar !== null
        ? Number(orc.saldo_a_contratar)
        : Number(orc.orcamento_base) || 0,
    valor_tendencia:
      orc.valor_tendencia !== undefined && orc.valor_tendencia !== null ? Number(orc.valor_tendencia) : null,
    justificativa_tendencia: orc.justificativa_tendencia || null,
    valor_medido: Number(orc.valor_medido) || 0,
    saldo_medicao: Number(orc.saldo_medicao) || 0,
    categoria: orc.categoria || 'Projeto',
    status: orc.status || 'A contratar',
    // undefined = coluna ainda não existe no banco (o app mantém o valor do cache local)
    origem: orc.origem === undefined ? undefined : orc.origem || 'orcado',
  }));

  const contratos: Contrato[] = ctRaw.map((c: any) => ({
    id: c.id,
    num_sienge: c.num_sienge || '',
    empresa: c.empresa,
    obra: c.obra,
    disciplina: c.disciplina,
    subdisciplina: c.subdisciplina,
    valor_contrato: Number(c.valor_contrato) || 0,
    valor_original:
      c.valor_original !== undefined && c.valor_original !== null ? Number(c.valor_original) : Number(c.valor_contrato) || 0,
    valor_aditivos: Number(c.valor_aditivos) || 0,
    aditivos: Array.isArray(c.aditivos) ? c.aditivos : [],
    apropriacoes: Array.isArray(c.apropriacoes) ? c.apropriacoes : [],
    valor_medido: 0,
    saldo_a_medir: Number(c.valor_contrato) || 0,
    percentual_medido: 0,
    categoria: c.categoria || 'Projeto',
    status: c.status || 'Ativo',
    distrato: c.distrato || null,
  }));

  const medicoes: Medicao[] = medRaw.map((m: any) => ({
    id: m.id,
    contrato_id: m.contrato_id,
    empresa: m.empresa,
    obra: m.obra,
    etapa: m.etapa,
    percentual: Number(m.percentual) || 0,
    data_prevista: m.data_prevista || null,
    data_medicao: m.data_medicao || null,
    data_referencia: m.data_referencia || null,
    mes_competencia: m.mes_competencia || '',
    valor_medicao: Number(m.valor_medicao) || 0,
    status: m.status || 'A Medir',
    nf: m.nf || null,
    data_pagamento: m.data_pagamento || null,
    // undefined = coluna ainda não existe no banco (o app mantém o valor do cache local)
    apropriacao: m.apropriacao === undefined ? undefined : m.apropriacao || null,
    distribuicao: m.distribuicao === undefined ? undefined : m.distribuicao || null,
  }));

  // Reconciliação automática: toda Obra presente em orçamentos, contratos ou medições
  // passa a existir em obras_cad, para aparecer nos filtros/cadastros e poder ser excluída.
  const obrasMapByKey = new Map<string, Obra>();
  obras.forEach((o) => {
    if (o.codigo) obrasMapByKey.set(o.codigo.trim().toUpperCase(), o);
    if (o.nome) obrasMapByKey.set(o.nome.trim().toUpperCase(), o);
  });

  const orphanObras: Obra[] = [];
  const registerOrphanObra = (rawCode?: string | null, rawName?: string | null) => {
    const code = (rawCode || '').trim();
    if (!code) return;
    const key = code.toUpperCase();
    if (obrasMapByKey.has(key)) return;
    const nomeObra = (rawName || '').trim() || code;
    const novaObra: Obra = {
      id: `OBR_DB_${key.replace(/[^A-Z0-9]/g, '_')}`,
      codigo: code.toUpperCase(),
      nome: nomeObra,
      cc: '',
      endereco: null,
      status: 'Ativa',
    };
    obras.push(novaObra);
    obrasMapByKey.set(key, novaObra);
    obrasMapByKey.set(nomeObra.toUpperCase(), novaObra);
    orphanObras.push(novaObra);
  };
  orcamentos.forEach((o) => registerOrphanObra(o.obra, o.nome_obra));
  contratos.forEach((c) => registerOrphanObra(c.obra, c.obra));
  medicoes.forEach((m) => registerOrphanObra(m.obra, m.obra));

  // Reconciliação de Fornecedores presentes em contratos ou medições
  const fornSet = new Set<string>(fornecedores.map((f) => (f.fornecedor || '').trim().toUpperCase()));
  const orphanFornecedores: Fornecedor[] = [];
  let maxFornIdx = fornecedores.length;
  const registerOrphanFornecedor = (rawEmpresa?: string | null) => {
    const emp = (rawEmpresa || '').trim();
    if (!emp) return;
    const key = emp.toUpperCase();
    if (fornSet.has(key)) return;
    maxFornIdx++;
    const novoForn: Fornecedor = {
      id: `FOR_DB_${String(maxFornIdx).padStart(3, '0')}`,
      id_sienge: '',
      fornecedor: emp.toUpperCase(),
      tipo: 'PROJETOS / GERAL',
    };
    fornecedores.push(novoForn);
    fornSet.add(key);
    orphanFornecedores.push(novoForn);
  };
  contratos.forEach((c) => registerOrphanFornecedor(c.empresa));
  medicoes.forEach((m) => registerOrphanFornecedor(m.empresa));

  const persisted = await Promise.allSettled([
    ...orphanObras.map((o) => saveObra(o)),
    ...orphanFornecedores.map((f) => saveFornecedor(f)),
  ]);
  persisted.forEach((r) => {
    if (r.status === 'rejected') console.warn('Aviso ao registrar obra/fornecedor órfão:', r.reason);
  });

  // Disciplinas: do banco ou derivadas dos dados
  let disciplinas: Disciplina[] = discRaw.map((d: any) => ({
    id: d.id,
    disciplina: d.disciplina,
    codigo: d.codigo || d.disciplina?.slice(0, 4).toUpperCase(),
  }));
  if (disciplinas.length === 0) {
    const uniqueDisc = new Set<string>();
    orcamentos.forEach((o) => o.disciplina && uniqueDisc.add(o.disciplina));
    contratos.forEach((c) => c.disciplina && uniqueDisc.add(c.disciplina));
    disciplinas = Array.from(uniqueDisc)
      .sort()
      .map((d, idx) => ({ id: `DISC_${String(idx + 1).padStart(3, '0')}`, disciplina: d, codigo: d.slice(0, 4).toUpperCase() }));
  }

  // Subdisciplinas: do banco ou derivadas dos dados
  let subdisciplinas: Subdisciplina[] = subdiscRaw.map((sd: any) => ({
    id: sd.id,
    disciplina: sd.disciplina,
    cod_disciplina: sd.cod_disciplina || '',
    subdisciplina: sd.subdisciplina,
    cod_subdisciplina: sd.cod_subdisciplina || '',
  }));
  if (subdisciplinas.length === 0) {
    const uniqueSub = new Map<string, { disciplina: string; subdisciplina: string }>();
    [...orcamentos, ...contratos].forEach((o) => {
      if (o.disciplina && o.subdisciplina) {
        const key = `${o.disciplina.toUpperCase()}__${o.subdisciplina.toUpperCase()}`;
        if (!uniqueSub.has(key)) uniqueSub.set(key, { disciplina: o.disciplina, subdisciplina: o.subdisciplina });
      }
    });
    subdisciplinas = Array.from(uniqueSub.values()).map((item, idx) => ({
      id: `SUB_${String(idx + 1).padStart(3, '0')}`,
      disciplina: item.disciplina,
      cod_disciplina: item.disciplina.slice(0, 4).toUpperCase(),
      subdisciplina: item.subdisciplina,
      cod_subdisciplina: item.subdisciplina.slice(0, 4).toUpperCase(),
    }));
  }

  return { obras, fornecedores, orcamentos, contratos, medicoes, disciplinas, subdisciplinas };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export async function saveContrato(contrato: Contrato): Promise<void> {
  const base = {
    id: contrato.id,
    num_sienge: contrato.num_sienge || '',
    empresa: contrato.empresa,
    obra: contrato.obra,
    disciplina: contrato.disciplina,
    subdisciplina: contrato.subdisciplina,
    valor_contrato: contrato.valor_contrato,
    categoria: contrato.categoria || 'Projeto',
  };
  const full = {
    ...base,
    valor_original: contrato.valor_original ?? contrato.valor_contrato,
    valor_aditivos: contrato.valor_aditivos || 0,
    aditivos: contrato.aditivos || [],
    status: contrato.status || 'Ativo',
    distrato: contrato.distrato || null,
  };
  const store = await getStore();
  await upsertWithFallback(store, 'contratos_obras', full, base);
  const apropriacoes = contrato.apropriacoes || [];
  await updateOptionalColumn(store, 'contratos_obras', contrato.id, 'apropriacoes', apropriacoes, apropriacoes.length > 0);
}

/** Exclui o contrato e as medições vinculadas. */
export async function deleteContrato(id: string): Promise<void> {
  const store = await getStore();
  const cleanId = String(id).trim();
  await store.delete('medicoes_contratos', [{ col: 'contrato_id', op: 'eq', value: cleanId }]);
  await store.delete('contratos_obras', [{ col: 'id', op: 'eq', value: cleanId }]);
}

export async function saveMedicao(medicao: Medicao): Promise<void> {
  const store = await getStore();
  await store.upsert('medicoes_contratos', [
    {
      id: medicao.id,
      contrato_id: medicao.contrato_id,
      empresa: medicao.empresa,
      obra: medicao.obra,
      etapa: medicao.etapa,
      percentual: medicao.percentual,
      data_prevista: medicao.data_prevista || null,
      data_medicao: medicao.data_medicao || null,
      data_referencia: medicao.data_referencia || null,
      mes_competencia: medicao.mes_competencia || '',
      valor_medicao: medicao.valor_medicao,
      status: medicao.status || 'A Medir',
      nf: medicao.nf || null,
      data_pagamento: medicao.data_pagamento || null,
    },
  ]);
  const apropriacao = medicao.apropriacao || null;
  const distribuicao = medicao.distribuicao?.length ? medicao.distribuicao : null;
  await updateOptionalColumn(store, 'medicoes_contratos', medicao.id, 'apropriacao', apropriacao, Boolean(apropriacao));
  await updateOptionalColumn(store, 'medicoes_contratos', medicao.id, 'distribuicao', distribuicao, Boolean(distribuicao));
}

export async function deleteMedicao(id: string): Promise<void> {
  const store = await getStore();
  await store.delete('medicoes_contratos', [{ col: 'id', op: 'eq', value: String(id).trim() }]);
}

export async function saveOrcamentoItem(item: ItemOrcamento): Promise<void> {
  const cleanBase = Number(item.orcamento_base) || 0;
  const cleanContratado = Number(item.valor_contratado) || 0;
  const cleanMedido = Number(item.valor_medido) || 0;
  const cleanObra = String(item.obra).trim();
  const base = {
    id: String(item.id).trim(),
    obra: cleanObra,
    nome_obra: item.nome_obra || cleanObra,
    disciplina: String(item.disciplina).trim(),
    subdisciplina: String(item.subdisciplina || item.disciplina).trim(),
    orcamento_base: cleanBase,
    categoria: item.categoria || 'Projeto',
    status: item.status || 'A contratar',
  };
  const full = {
    ...base,
    valor_contratado: cleanContratado,
    saldo_a_contratar:
      item.saldo_a_contratar !== undefined && item.saldo_a_contratar !== null
        ? Number(item.saldo_a_contratar)
        : cleanBase - cleanContratado,
    valor_medido: cleanMedido,
    saldo_medicao:
      item.saldo_medicao !== undefined && item.saldo_medicao !== null
        ? Number(item.saldo_medicao)
        : Math.max(0, cleanContratado - cleanMedido),
    valor_tendencia:
      item.valor_tendencia !== undefined && item.valor_tendencia !== null ? Number(item.valor_tendencia) : null,
    justificativa_tendencia: item.justificativa_tendencia || null,
  };
  const store = await getStore();
  await upsertWithFallback(store, 'orcamentos_base', full, base);
  const origem = item.origem || 'orcado';
  await updateOptionalColumn(store, 'orcamentos_base', base.id, 'origem', origem, origem !== 'orcado');
}

export async function deleteOrcamentoItem(id: string): Promise<void> {
  const store = await getStore();
  await store.delete('orcamentos_base', [{ col: 'id', op: 'eq', value: String(id).trim() }]);
}

export async function saveObra(obra: Obra): Promise<void> {
  const base = {
    id: obra.id,
    cc: obra.cc || null,
    codigo: obra.codigo,
    nome: obra.nome,
    endereco: obra.endereco || null,
  };
  await upsertWithFallback(await getStore(), 'obras_cad', { ...base, status: obra.status || 'Ativa' }, base);
}

export async function deleteObra(id: string): Promise<void> {
  const store = await getStore();
  await store.delete('obras_cad', [{ col: 'id', op: 'eq', value: String(id).trim() }]);
}

/** Exclui a obra e todos os orçamentos, contratos e medições vinculados. */
export async function deleteObraCompleta(
  obra: Pick<Obra, 'id' | 'codigo' | 'nome'>,
  ids?: { orcamentoIds?: string[]; contratoIds?: string[]; medicaoIds?: string[] }
): Promise<void> {
  const store = await getStore();
  const cleanId = String(obra.id || '').trim();
  const cleanCodigo = String(obra.codigo || '').trim();
  const cleanNome = String(obra.nome || '').trim();
  const nomeDiferente = cleanNome && cleanNome.toUpperCase() !== cleanCodigo.toUpperCase();

  const deleteByObra = async (table: TableName) => {
    if (cleanCodigo) await store.delete(table, [{ col: 'obra', op: 'ieq', value: cleanCodigo }]);
    if (nomeDiferente) await store.delete(table, [{ col: 'obra', op: 'ieq', value: cleanNome }]);
  };

  // 1. Medições
  if (ids?.medicaoIds?.length) await store.delete('medicoes_contratos', [{ col: 'id', op: 'in', value: ids.medicaoIds }]);
  if (ids?.contratoIds?.length) {
    await store.delete('medicoes_contratos', [{ col: 'contrato_id', op: 'in', value: ids.contratoIds }]);
  }
  await deleteByObra('medicoes_contratos');

  // 2. Contratos
  if (ids?.contratoIds?.length) await store.delete('contratos_obras', [{ col: 'id', op: 'in', value: ids.contratoIds }]);
  await deleteByObra('contratos_obras');

  // 3. Orçamentos
  if (ids?.orcamentoIds?.length) await store.delete('orcamentos_base', [{ col: 'id', op: 'in', value: ids.orcamentoIds }]);
  await deleteByObra('orcamentos_base');

  // 4. Cadastro da obra
  if (cleanId) await store.delete('obras_cad', [{ col: 'id', op: 'eq', value: cleanId }]);
  if (cleanCodigo) await store.delete('obras_cad', [{ col: 'codigo', op: 'ieq', value: cleanCodigo }]);
}

export async function saveFornecedor(fornecedor: Fornecedor): Promise<void> {
  const store = await getStore();
  await store.upsert('fornecedores_cad', [
    {
      id: fornecedor.id,
      id_sienge: fornecedor.id_sienge || null,
      fornecedor: fornecedor.fornecedor,
      tipo: fornecedor.tipo || null,
    },
  ]);
}

export async function deleteFornecedor(id: string): Promise<void> {
  const store = await getStore();
  await store.delete('fornecedores_cad', [{ col: 'id', op: 'eq', value: String(id).trim() }]);
}
