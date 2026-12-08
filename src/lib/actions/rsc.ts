'use server';

import type { Projeto } from '@/types/apontamento';
import type { ConflitoRsc, NovoConflitoRsc } from '@/types/rsc';
import { assertId, runAction } from '@/lib/backend/run-action';
import * as projetosRepo from '@/lib/backend/repositories/projetos';
import * as rscRepo from '@/lib/backend/repositories/rsc';

export async function loadConflitosAction() {
  return runAction<{ projetos: Projeto[]; conflitos: ConflitoRsc[] }>(async () => {
    const [projetos, conflitos] = await Promise.all([
      projetosRepo.listProjetos({ orderBy: 'nome' }),
      rscRepo.listConflitos(),
    ]);
    return { projetos, conflitos };
  });
}

export async function saveConflitoAction(input: Partial<NovoConflitoRsc>, id?: string) {
  return runAction(() => rscRepo.saveConflito(input, id ? assertId(id) : undefined));
}

export async function deleteConflitoAction(id: string) {
  return runAction(() => rscRepo.deleteConflito(assertId(id)));
}

export async function importConflitosAction(rows: NovoConflitoRsc[]) {
  return runAction(async () => {
    if (!Array.isArray(rows)) throw new Error('Lista de conflitos inválida.');
    return rscRepo.importConflitos(rows);
  });
}
