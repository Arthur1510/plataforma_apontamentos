import type { Contrato, Fornecedor, ItemOrcamento, Medicao, Obra } from '@/types/orcamento';
import type { ActionResult } from '@/lib/backend/action-result';
import * as actions from '@/lib/actions/orcamentos';
import type { OrcamentoData } from '@/lib/backend/repositories/orcamentos';

/**
 * Funções do módulo de orçamentos usadas pelos componentes do navegador.
 * Chamam Server Actions e mantêm os formatos de retorno históricos (boolean / { success, error }).
 */

function logFailure(label: string, result: ActionResult<unknown>): boolean {
  if (!result.ok) console.error(`${label}:`, result.error);
  return result.ok;
}

async function asBoolean(label: string, call: Promise<ActionResult<unknown>>): Promise<boolean> {
  try {
    return logFailure(label, await call);
  } catch (err) {
    console.error(`${label}:`, err);
    return false;
  }
}

async function asSuccess(label: string, call: Promise<ActionResult<unknown>>): Promise<{ success: boolean; error?: string }> {
  try {
    const result = await call;
    logFailure(label, result);
    return result.ok ? { success: true } : { success: false, error: result.error };
  } catch (err) {
    console.error(`${label}:`, err);
    return { success: false, error: err instanceof Error ? err.message : 'Falha de comunicação com o servidor' };
  }
}

export async function fetchOrcamentoData(): Promise<OrcamentoData | null> {
  try {
    const result = await actions.fetchOrcamentoDataAction();
    if (!result.ok) {
      console.error('Erro ao carregar dados de orçamentos:', result.error);
      return null;
    }
    return result.data;
  } catch (err) {
    console.error('Erro ao conectar ao servidor para orçamentos:', err);
    return null;
  }
}

export const saveContrato = (contrato: Contrato) => asBoolean('Erro ao salvar contrato', actions.saveContratoAction(contrato));
export const deleteContrato = (id: string) => asBoolean('Erro ao excluir contrato', actions.deleteContratoAction(id));
export const saveMedicao = (medicao: Medicao) => asBoolean('Erro ao salvar medição', actions.saveMedicaoAction(medicao));
export const deleteMedicao = (id: string) => asBoolean('Erro ao excluir medição', actions.deleteMedicaoAction(id));
export const saveObra = (obra: Obra) => asBoolean('Erro ao salvar obra', actions.saveObraAction(obra));
export const deleteObra = (id: string) => asBoolean('Erro ao excluir obra', actions.deleteObraAction(id));
export const saveFornecedor = (f: Fornecedor) => asBoolean('Erro ao salvar fornecedor', actions.saveFornecedorAction(f));
export const deleteFornecedor = (id: string) => asBoolean('Erro ao excluir fornecedor', actions.deleteFornecedorAction(id));

export const saveOrcamentoItem = (item: ItemOrcamento) =>
  asSuccess('Erro ao salvar item de orçamento', actions.saveOrcamentoItemAction(item));
export const deleteOrcamentoItem = (id: string) =>
  asSuccess('Erro ao excluir orçamento', actions.deleteOrcamentoItemAction(id));

export const deleteObraCompleta = (
  obra: Obra,
  ids?: { orcamentoIds?: string[]; contratoIds?: string[]; medicaoIds?: string[] }
) =>
  asSuccess(
    'Erro ao excluir obra completa',
    actions.deleteObraCompletaAction({ id: obra.id, codigo: obra.codigo, nome: obra.nome }, ids)
  );
