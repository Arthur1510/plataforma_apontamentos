/** Resultado serializável de uma Server Action (seguro para importar no navegador). */
export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** Converte o resultado de uma Server Action em valor, lançando Error em caso de falha. */
export function unwrap<T>(result: ActionResult<T>): T {
  if (!result.ok) throw new Error(result.error);
  return result.data;
}
