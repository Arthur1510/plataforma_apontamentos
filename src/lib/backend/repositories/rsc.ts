import 'server-only';
import type { ConflitoRsc, NovoConflitoRsc } from '@/types/rsc';
import { getStore, type Filter } from '../data';
import { pickColumns } from '../run-action';
import { getProjetoNomes } from './projetos';

export const RSC_COLUMNS = [
  'projeto_id',
  'codigo_conflito',
  'status_rsc',
  'prioridade',
  'tipo_conflito',
  'disciplina_principal',
  'disciplinas_envolvidas',
  'edificacao',
  'pavimentos',
  'local_edificacao',
  'localizacao',
  'descricao',
  'solucao',
  'url_imagem',
  'imagens',
  'data_criacao_rsc',
  'data_ultima_alteracao',
  'numero_relatorio',
] as const;

type Row = Omit<ConflitoRsc, 'projetos' | 'tempImageFile'>;

function withProjeto(row: Row, nomes: Map<string, string>): ConflitoRsc {
  const nome = row.projeto_id ? nomes.get(String(row.projeto_id)) : undefined;
  return { ...row, projetos: nome !== undefined ? { nome } : null };
}

export async function listConflitos(): Promise<ConflitoRsc[]> {
  const store = await getStore();
  const [rows, nomes] = await Promise.all([
    store.select<Row>('apontamentos_rsc', { orderBy: [{ col: 'codigo_conflito', ascending: true }] }),
    getProjetoNomes(),
  ]);
  return rows.map((r) => withProjeto(r, nomes));
}

export async function saveConflito(input: Partial<NovoConflitoRsc>, id?: string): Promise<ConflitoRsc | null> {
  const payload = pickColumns(input, RSC_COLUMNS);
  const store = await getStore();
  const [row] = id
    ? await store.update<Row>('apontamentos_rsc', payload, [{ col: 'id', op: 'eq', value: id }])
    : await store.insert<Row>('apontamentos_rsc', [payload]);
  return row ? withProjeto(row, await getProjetoNomes()) : null;
}

export async function deleteConflito(id: string): Promise<void> {
  const store = await getStore();
  await store.delete('apontamentos_rsc', [{ col: 'id', op: 'eq', value: id }]);
}

/**
 * Importa conflitos de um relatório RSC: atualiza os que já existem com o mesmo
 * (projeto_id, codigo_conflito) e insere os novos. Funciona em qualquer provedor,
 * inclusive quando `projeto_id` é nulo (caso em que a UNIQUE do Postgres não se aplica).
 */
export async function importConflitos(inputs: NovoConflitoRsc[]): Promise<ConflitoRsc[]> {
  const store = await getStore();
  const rows = inputs.map((c) => pickColumns(c, RSC_COLUMNS));

  const projetoIds = new Set(rows.map((r) => (r.projeto_id as string | null) ?? null));
  const existingByKey = new Map<string, Row>();
  for (const projetoId of projetoIds) {
    const where: Filter[] = projetoId
      ? [{ col: 'projeto_id', op: 'eq', value: projetoId }]
      : [{ col: 'projeto_id', op: 'isNull' }];
    for (const r of await store.select<Row>('apontamentos_rsc', { where })) {
      existingByKey.set(`${projetoId ?? 'null'}-${r.codigo_conflito}`, r);
    }
  }

  const saved: Row[] = [];
  const toInsert: Record<string, unknown>[] = [];
  for (const row of rows) {
    const existing = existingByKey.get(`${(row.projeto_id as string | null) ?? 'null'}-${row.codigo_conflito}`);
    if (existing) {
      const [updated] = await store.update<Row>('apontamentos_rsc', row, [{ col: 'id', op: 'eq', value: existing.id }]);
      if (updated) saved.push(updated);
    } else {
      toInsert.push(row);
    }
  }
  if (toInsert.length > 0) saved.push(...(await store.insert<Row>('apontamentos_rsc', toInsert)));

  const nomes = await getProjetoNomes();
  return saved.map((r) => withProjeto(r, nomes)).sort((a, b) => a.codigo_conflito - b.codigo_conflito);
}
