'use server';

import type { Contrato, Fornecedor, ItemOrcamento, Medicao, Obra } from '@/types/orcamento';
import { assertId, runAction } from '@/lib/backend/run-action';
import * as repo from '@/lib/backend/repositories/orcamentos';

export async function fetchOrcamentoDataAction() {
  return runAction(() => repo.fetchOrcamentoData());
}

export async function saveContratoAction(contrato: Contrato) {
  return runAction(() => repo.saveContrato(contrato));
}

export async function deleteContratoAction(id: string) {
  return runAction(() => repo.deleteContrato(assertId(id)));
}

export async function saveMedicaoAction(medicao: Medicao) {
  return runAction(() => repo.saveMedicao(medicao));
}

export async function deleteMedicaoAction(id: string) {
  return runAction(() => repo.deleteMedicao(assertId(id)));
}

export async function saveOrcamentoItemAction(item: ItemOrcamento) {
  return runAction(() => repo.saveOrcamentoItem(item));
}

export async function deleteOrcamentoItemAction(id: string) {
  return runAction(() => repo.deleteOrcamentoItem(assertId(id)));
}

export async function saveObraAction(obra: Obra) {
  return runAction(() => repo.saveObra(obra));
}

export async function deleteObraAction(id: string) {
  return runAction(() => repo.deleteObra(assertId(id)));
}

export async function deleteObraCompletaAction(
  obra: Pick<Obra, 'id' | 'codigo' | 'nome'>,
  ids?: { orcamentoIds?: string[]; contratoIds?: string[]; medicaoIds?: string[] }
) {
  return runAction(() => repo.deleteObraCompleta(obra, ids));
}

export async function saveFornecedorAction(fornecedor: Fornecedor) {
  return runAction(() => repo.saveFornecedor(fornecedor));
}

export async function deleteFornecedorAction(id: string) {
  return runAction(() => repo.deleteFornecedor(assertId(id)));
}
