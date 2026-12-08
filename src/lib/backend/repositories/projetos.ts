import 'server-only';
import type { NovoProjeto, Projeto } from '@/types/apontamento';
import { DataError, getStore } from '../data';
import { pickColumns } from '../run-action';

export const PROJETO_COLUMNS = ['nome', 'descricao', 'status', 'pavimentos'] as const;

export async function listProjetos(options: { orderBy?: 'nome' | 'recentes'; somenteAtivos?: boolean } = {}) {
  const store = await getStore();
  return store.select<Projeto>('projetos', {
    where: options.somenteAtivos ? [{ col: 'status', op: 'eq', value: 'Ativo' }] : undefined,
    orderBy:
      options.orderBy === 'recentes' ? [{ col: 'created_at', ascending: false }] : [{ col: 'nome', ascending: true }],
  });
}

/** Mapa id → nome, usado para montar o campo `projetos` dos apontamentos (equivalente ao join do PostgREST). */
export async function getProjetoNomes(): Promise<Map<string, string>> {
  const projetos = await (await getStore()).select<Projeto>('projetos');
  return new Map(projetos.map((p) => [String(p.id), p.nome]));
}

export async function createProjeto(input: NovoProjeto): Promise<{ projeto: Projeto; usedFallback: boolean }> {
  const payload = pickColumns(input, PROJETO_COLUMNS);
  if (typeof payload.nome !== 'string' || !payload.nome.trim()) throw new Error('Informe o nome do projeto.');
  const store = await getStore();
  try {
    const [projeto] = await store.insert<Projeto>('projetos', [payload]);
    return { projeto, usedFallback: false };
  } catch (err) {
    // Bancos antigos sem a coluna `pavimentos`.
    if (err instanceof DataError && err.code === 'undefined_column') {
      const { pavimentos, ...base } = payload;
      const [projeto] = await store.insert<Projeto>('projetos', [base]);
      return { projeto: { ...projeto, pavimentos: (pavimentos as string[] | null) ?? null }, usedFallback: true };
    }
    throw err;
  }
}

export async function updateProjeto(id: string, patch: Partial<NovoProjeto>): Promise<Projeto | null> {
  const store = await getStore();
  const [projeto] = await store.update<Projeto>('projetos', pickColumns(patch, PROJETO_COLUMNS), [
    { col: 'id', op: 'eq', value: id },
  ]);
  return projeto ?? null;
}

export async function deleteProjeto(id: string): Promise<void> {
  const store = await getStore();
  await store.delete('projetos', [{ col: 'id', op: 'eq', value: id }]);
}
