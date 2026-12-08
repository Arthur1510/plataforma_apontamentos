'use server';

import type { Apontamento, NovoApontamento, NovoProjeto, Projeto } from '@/types/apontamento';
import { assertId, runAction } from '@/lib/backend/run-action';
import * as projetosRepo from '@/lib/backend/repositories/projetos';
import * as apontamentosRepo from '@/lib/backend/repositories/apontamentos';

/* ----------------------------- Projetos ----------------------------- */

export async function listProjetosAction(options?: { orderBy?: 'nome' | 'recentes'; somenteAtivos?: boolean }) {
  return runAction<Projeto[]>(() =>
    projetosRepo.listProjetos({ orderBy: options?.orderBy, somenteAtivos: options?.somenteAtivos === true })
  );
}

export async function createProjetoAction(input: NovoProjeto) {
  return runAction(() => projetosRepo.createProjeto(input));
}

export async function updateProjetoAction(id: string, patch: Partial<NovoProjeto>) {
  return runAction(() => projetosRepo.updateProjeto(assertId(id), patch));
}

export async function deleteProjetoAction(id: string) {
  return runAction(() => projetosRepo.deleteProjeto(assertId(id)));
}

/* --------------------------- Apontamentos --------------------------- */

/** Projetos (ordenados por nome) e apontamentos (mais recentes primeiro) em uma só chamada. */
export async function loadApontamentosAction() {
  return runAction<{ projetos: Projeto[]; apontamentos: Apontamento[] }>(async () => {
    const [projetos, apontamentos] = await Promise.all([
      projetosRepo.listProjetos({ orderBy: 'nome' }),
      apontamentosRepo.listApontamentos(),
    ]);
    return { projetos, apontamentos };
  });
}

export async function createApontamentoAction(input: NovoApontamento) {
  return runAction(() => apontamentosRepo.createApontamento(input));
}

export async function updateApontamentoAction(id: string, input: Partial<NovoApontamento>) {
  return runAction(() => apontamentosRepo.updateApontamento(assertId(id), input));
}

export async function deleteApontamentoAction(id: string) {
  return runAction(() => apontamentosRepo.deleteApontamento(assertId(id)));
}
