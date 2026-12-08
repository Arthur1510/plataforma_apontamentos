import 'server-only';
import type { Apontamento, NovoApontamento } from '@/types/apontamento';
import { DataError, getStore } from '../data';
import { pickColumns } from '../run-action';
import { getProjetoNomes } from './projetos';

export const APONTAMENTO_COLUMNS = [
  'titulo',
  'descricao',
  'disciplina_origem',
  'disciplina_destino',
  'disciplinas_destino',
  'status',
  'prioridade',
  'tipo_conflito',
  'solucao',
  'url_imagem',
  'url_imagem_solucao',
  'imagens_apontamento',
  'imagens_solucao',
  'pavimento',
  'localizacao',
  'projeto_id',
] as const;

/** Colunas adicionadas em versões posteriores do schema (podem faltar em bancos antigos). */
const OPTIONAL_COLUMNS = ['pavimento', 'localizacao', 'disciplinas_destino'] as const;

type Row = Omit<Apontamento, 'projetos'>;

function withProjeto(row: Row, nomes: Map<string, string>): Apontamento {
  const nome = row.projeto_id ? nomes.get(String(row.projeto_id)) : undefined;
  return { ...row, projetos: nome !== undefined ? { nome } : null } as Apontamento;
}

/** Garante que campos opcionais não se percam quando o banco não tem as colunas novas. */
function mergeOptional(row: Row, input: Record<string, unknown>): Row {
  const disciplinaDestino = input.disciplina_destino as string | undefined;
  return {
    ...row,
    pavimento: row.pavimento ?? (input.pavimento as string | null | undefined),
    localizacao: row.localizacao ?? (input.localizacao as string | null | undefined),
    disciplinas_destino:
      row.disciplinas_destino ??
      (input.disciplinas_destino as string[] | undefined) ??
      (disciplinaDestino ? [disciplinaDestino] : []),
  };
}

function withoutOptional(payload: Record<string, unknown>) {
  const copy = { ...payload };
  for (const col of OPTIONAL_COLUMNS) delete copy[col];
  return copy;
}

export async function listApontamentos(): Promise<Apontamento[]> {
  const store = await getStore();
  const [rows, nomes] = await Promise.all([
    store.select<Row>('apontamentos', { orderBy: [{ col: 'created_at', ascending: false }] }),
    getProjetoNomes(),
  ]);
  return rows.map((r) => withProjeto(r, nomes));
}

export async function createApontamento(input: NovoApontamento): Promise<{ item: Apontamento; usedFallback: boolean }> {
  const payload = pickColumns(input, APONTAMENTO_COLUMNS);
  const store = await getStore();
  let usedFallback = false;
  let row: Row;
  try {
    [row] = await store.insert<Row>('apontamentos', [payload]);
  } catch (err) {
    if (!(err instanceof DataError && err.code === 'undefined_column')) throw err;
    [row] = await store.insert<Row>('apontamentos', [withoutOptional(payload)]);
    usedFallback = true;
  }
  return { item: withProjeto(mergeOptional(row, payload), await getProjetoNomes()), usedFallback };
}

export async function updateApontamento(
  id: string,
  input: Partial<NovoApontamento>
): Promise<{ item: Apontamento | null; usedFallback: boolean }> {
  const payload = pickColumns(input, APONTAMENTO_COLUMNS);
  const store = await getStore();
  const where = [{ col: 'id', op: 'eq' as const, value: id }];
  let usedFallback = false;
  let rows: Row[];
  try {
    rows = await store.update<Row>('apontamentos', payload, where);
  } catch (err) {
    if (!(err instanceof DataError && err.code === 'undefined_column')) throw err;
    rows = await store.update<Row>('apontamentos', withoutOptional(payload), where);
    usedFallback = true;
  }
  const row = rows[0];
  if (!row) return { item: null, usedFallback };
  return { item: withProjeto(mergeOptional(row, payload), await getProjetoNomes()), usedFallback };
}

export async function deleteApontamento(id: string): Promise<void> {
  const store = await getStore();
  await store.delete('apontamentos', [{ col: 'id', op: 'eq', value: id }]);
}
