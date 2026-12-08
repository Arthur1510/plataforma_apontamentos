import 'server-only';
import type { ActionResult } from './action-result';
import { requireUser, type AuthUser } from './auth';

/**
 * Executa a lógica de uma Server Action exigindo usuário autenticado
 * e convertendo exceções em `{ ok: false, error }` (mensagens de Error lançadas
 * em Server Actions são ocultadas pelo Next em produção).
 */
export async function runAction<T>(fn: (user: AuthUser) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const user = await requireUser();
    return { ok: true, data: await fn(user) };
  } catch (err) {
    console.error('Erro em Server Action:', err);
    return { ok: false, error: err instanceof Error ? err.message : 'Erro inesperado no servidor.' };
  }
}

/** Mantém apenas as chaves permitidas (defesa contra gravação de colunas arbitrárias). */
export function pickColumns<T extends object>(input: T, allowed: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!input || typeof input !== 'object') return out;
  for (const key of allowed) {
    if (key in input) out[key] = (input as Record<string, unknown>)[key];
  }
  return out;
}

export function assertId(id: unknown, label = 'id'): string {
  if (typeof id !== 'string' || id.trim() === '' || id.length > 200) {
    throw new Error(`Identificador inválido (${label}).`);
  }
  return id.trim();
}
