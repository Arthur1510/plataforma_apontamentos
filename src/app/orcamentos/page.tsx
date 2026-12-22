"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ItemOrcamento,
  NovoItemOrcamento,
  Contrato,
  NovoContrato,
  Medicao,
  NovaMedicao,
  Obra,
  Fornecedor,
  Disciplina,
  Subdisciplina,
  StatusMedicao,
  StatusOrcamento,
  AditivoContrato,
  DistratoInfo,
  ReferenciaApropriacao,
  normalizeCategoria,
} from '@/types/orcamento';
import {
  recalculateContratos,
  recalculateOrcamentos,
  getParticipacaoContrato,
  getLinhasNaoOrcadasDoContrato,
  getApropriacoesValidas,
  congelarRateioAditivos,
  garantirParcelasDosAditivos,
  congelarRateioMedicoes,
  garantirParcelasDasMedicoes,
  getReferenciaPrincipalDoContrato,
  chaveApropriacao,
  getCanonicalObra,
  normalizeText,
  calculateCurvaDesembolso,
  calculateKpis,
  isMedicaoEmAtraso,
} from '@/lib/orcamento-utils';
import { exportMultiSheetExcel } from '@/lib/excel-export';
import { OrcamentoDashboard } from '@/components/orcamentos/OrcamentoDashboard';
import { OrcamentoBaseTable } from '@/components/orcamentos/OrcamentoBaseTable';
import { ContratosTable } from '@/components/orcamentos/ContratosTable';
import { MedicoesTable } from '@/components/orcamentos/MedicoesTable';
import { CadastrosTab } from '@/components/orcamentos/CadastrosTab';
import { ContratoDetailModal } from '@/components/orcamentos/ContratoDetailModal';
import { ContratoFormModal } from '@/components/orcamentos/ContratoFormModal';
import { MedicaoFormModal } from '@/components/orcamentos/MedicaoFormModal';
import { OrcamentoFormModal } from '@/components/orcamentos/OrcamentoFormModal';
import { ExportModal } from '@/components/orcamentos/ExportModal';
import { AditivoModal } from '@/components/orcamentos/AditivoModal';
import { DistratoModal } from '@/components/orcamentos/DistratoModal';
import { RelatorioOrcamentoPdfModal } from '@/components/orcamentos/RelatorioOrcamentoPdfModal';
import { Button } from '@/components/ui/button';
import {
  LayoutDashboard,
  DollarSign,
  Briefcase,
  FileCheck,
  Building,
  FileSpreadsheet,
  Plus,
  Trash2,
  FileText,
  RefreshCw,
} from 'lucide-react';
import {
  fetchOrcamentoData,
  saveContrato,
  deleteContrato,
  saveMedicao,
  deleteMedicao,
  saveOrcamentoItem,
  deleteOrcamentoItem,
  saveObra,
  deleteObra,
  deleteObraCompleta,
  saveFornecedor,
  deleteFornecedor,
} from '@/lib/api/orcamentos';

const STORAGE_KEY_ORCAMENTOS = 'app_orcamentos_data_v2';
const STORAGE_KEY_CONTRATOS = 'app_contratos_data_v2';
const STORAGE_KEY_MEDICOES = 'app_medicoes_data_v2';
const STORAGE_KEY_OBRAS = 'app_obras_data_v2';
const STORAGE_KEY_FORNECEDORES = 'app_fornecedores_data_v2';
const STORAGE_KEY_DISCIPLINAS = 'app_disciplinas_data_v2';
const STORAGE_KEY_SUBDISCIPLINAS = 'app_subdisciplinas_data_v2';
const STORAGE_KEY_CLEAN_INIT = 'app_platform_clean_init_v2';

export default function OrcamentosPage() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'orcamentos' | 'contratos' | 'medicoes' | 'cadastros'>('dashboard');

  // Cadastros base (carregados do banco de dados ou cache local)
  const [obras, setObras] = useState<Obra[]>([]);
  const [disciplinas, setDisciplinas] = useState<Disciplina[]>([]);
  const [subdisciplinas, setSubdisciplinas] = useState<Subdisciplina[]>([]);
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);

  // Orçamentos, Contratos e Medições
  const [orcamentos, setOrcamentos] = useState<ItemOrcamento[]>([]);
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [medicoes, setMedicoes] = useState<Medicao[]>([]);

  // Filtros Globais
  const [filtroObra, setFiltroObra] = useState<string>('');
  const [filtroFornecedor, setFiltroFornecedor] = useState<string>('');

  // Modais de Contrato, Medição e Orçamento
  const [selectedContratoDetail, setSelectedContratoDetail] = useState<Contrato | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const [contratoParaEditar, setContratoParaEditar] = useState<Contrato | null>(null);
  const [isContratoModalOpen, setIsContratoModalOpen] = useState(false);

  const [medicaoParaEditar, setMedicaoParaEditar] = useState<Medicao | null>(null);
  const [contratoPreSelecionado, setContratoPreSelecionado] = useState<Contrato | null>(null);
  const [isMedicaoModalOpen, setIsMedicaoModalOpen] = useState(false);

  const [orcamentoParaEditar, setOrcamentoParaEditar] = useState<ItemOrcamento | null>(null);
  const [isOrcamentoModalOpen, setIsOrcamentoModalOpen] = useState(false);

  // Modais de Aditivo e Distrato
  const [contratoParaAditivo, setContratoParaAditivo] = useState<Contrato | null>(null);
  const [isAditivoModalOpen, setIsAditivoModalOpen] = useState(false);

  const [contratoParaDistrato, setContratoParaDistrato] = useState<Contrato | null>(null);
  const [isDistratoModalOpen, setIsDistratoModalOpen] = useState(false);

  // Modal de Exportação / Limpeza
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isRelatorioPdfOpen, setIsRelatorioPdfOpen] = useState(false);

  // Estados de Sincronização com o banco & Carregamento
  const [isBackendOnline, setIsBackendOnline] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [lastSyncStatus, setLastSyncStatus] = useState<string | null>(null);

  // Valores reativos recalculados com aditivos, distratos e vínculos dinâmicos
  const contratosRecalculados = useMemo(() => {
    return recalculateContratos(contratos, medicoes, orcamentos, obras);
  }, [contratos, medicoes, orcamentos, obras]);

  const orcamentosCalculados = useMemo(() => {
    return recalculateOrcamentos(orcamentos, contratosRecalculados, obras);
  }, [orcamentos, contratosRecalculados, obras]);

  // Carregar dados salvos no localStorage ou no banco de dados
  useEffect(() => {
    const carregarDados = async () => {
      let localContratosSalvos: Contrato[] = [];
      let localMedicoesSalvos: Medicao[] = [];
      let localOrcamentosSalvos: ItemOrcamento[] = [];
      let localObrasSalvos: Obra[] = [];
      let localFornecedoresSalvos: Fornecedor[] = [];
      let localDisciplinasSalvos: Disciplina[] = [];
      let localSubdisciplinasSalvos: Subdisciplina[] = [];

      try {
        const savedOrc = localStorage.getItem(STORAGE_KEY_ORCAMENTOS);
        const savedCt = localStorage.getItem(STORAGE_KEY_CONTRATOS);
        const savedMed = localStorage.getItem(STORAGE_KEY_MEDICOES);
        const savedObr = localStorage.getItem(STORAGE_KEY_OBRAS);
        const savedForn = localStorage.getItem(STORAGE_KEY_FORNECEDORES);
        const savedDisc = localStorage.getItem(STORAGE_KEY_DISCIPLINAS);
        const savedSubdisc = localStorage.getItem(STORAGE_KEY_SUBDISCIPLINAS);

        if (savedObr) {
          localObrasSalvos = JSON.parse(savedObr);
          setObras(localObrasSalvos);
        }
        if (savedForn) {
          localFornecedoresSalvos = JSON.parse(savedForn);
          setFornecedores(localFornecedoresSalvos);
        }
        if (savedDisc) {
          localDisciplinasSalvos = JSON.parse(savedDisc);
          setDisciplinas(localDisciplinasSalvos);
        }
        if (savedSubdisc) {
          localSubdisciplinasSalvos = JSON.parse(savedSubdisc);
          setSubdisciplinas(localSubdisciplinasSalvos);
        }
        if (savedCt) {
          const parsedCt: Contrato[] = JSON.parse(savedCt);
          localContratosSalvos = parsedCt.map((c) => ({
            ...c,
            categoria: normalizeCategoria(c.categoria, c.disciplina),
          }));
          setContratos(localContratosSalvos);
        }
        if (savedMed) {
          const parsedMed: Medicao[] = JSON.parse(savedMed);
          localMedicoesSalvos = parsedMed.map((m) => {
            if (m.data_pagamento && m.status !== 'Pago' && m.status !== 'Cancelado' && (m.status as any) !== 'Cancelada') {
              return { ...m, status: 'A Pagar' as StatusMedicao };
            }
            return m;
          });
          setMedicoes(localMedicoesSalvos);
        }
        if (savedOrc) {
          const parsedOrc: ItemOrcamento[] = JSON.parse(savedOrc);
          localOrcamentosSalvos = parsedOrc.map((o) => ({
            ...o,
            categoria: normalizeCategoria(o.categoria, o.disciplina),
          }));
          setOrcamentos(localOrcamentosSalvos);
        }
      } catch (err) {
        console.warn('Erro ao carregar dados locais:', err);
      }

      // Banco de dados: carregar dados atualizados do servidor
      try {
        setIsSyncing(true);
        const cloud = await fetchOrcamentoData();
        setIsBackendOnline(Boolean(cloud));
        if (cloud) {
          setObras(cloud.obras || []);
          localStorage.setItem(STORAGE_KEY_OBRAS, JSON.stringify(cloud.obras || []));

          setFornecedores(cloud.fornecedores || []);
          localStorage.setItem(STORAGE_KEY_FORNECEDORES, JSON.stringify(cloud.fornecedores || []));

          if (cloud.disciplinas && cloud.disciplinas.length > 0) {
            setDisciplinas(cloud.disciplinas);
            localStorage.setItem(STORAGE_KEY_DISCIPLINAS, JSON.stringify(cloud.disciplinas));
          }

          if (cloud.subdisciplinas && cloud.subdisciplinas.length > 0) {
            setSubdisciplinas(cloud.subdisciplinas);
            localStorage.setItem(STORAGE_KEY_SUBDISCIPLINAS, JSON.stringify(cloud.subdisciplinas));
          }

          // Mescla aditivos/distrato locais apenas para contratos que existem no banco
          const localCtMap = new Map<string, Contrato>();
          (localContratosSalvos || []).forEach((lc: Contrato) => {
            if (lc && lc.id) localCtMap.set(String(lc.id).trim().toUpperCase(), lc);
          });

          const mergedContratos = (cloud.contratos || []).map((cc) => {
            const local = localCtMap.get(String(cc.id).trim().toUpperCase());
            if (!local) return cc;
            const hasCloudAditivos = Array.isArray(cc.aditivos) && cc.aditivos.length > 0;
            const hasLocalAditivos = Array.isArray(local.aditivos) && local.aditivos.length > 0;
            const hasCloudApropriacoes = Array.isArray(cc.apropriacoes) && cc.apropriacoes.length > 0;
            const hasLocalApropriacoes = Array.isArray(local.apropriacoes) && local.apropriacoes.length > 0;
            return {
              ...cc,
              valor_original: cc.valor_original ?? local.valor_original ?? cc.valor_contrato,
              aditivos: hasCloudAditivos ? cc.aditivos : (hasLocalAditivos ? local.aditivos : []),
              apropriacoes: hasCloudApropriacoes ? cc.apropriacoes : (hasLocalApropriacoes ? local.apropriacoes : []),
              distrato: cc.distrato || local.distrato || null,
              status: (cc.status && cc.status !== 'Ativo') ? cc.status : (local.status || cc.status || 'Ativo'),
            };
          });

          // Se a coluna `origem` ainda não existe no banco (valor undefined), mantém a marca do cache local
          const localOrcMap = new Map<string, ItemOrcamento>();
          (localOrcamentosSalvos || []).forEach((lo: ItemOrcamento) => {
            if (lo && lo.id) localOrcMap.set(String(lo.id).trim().toUpperCase(), lo);
          });
          const mergedOrcamentos = (cloud.orcamentos || []).map((co) => {
            if (co.origem !== undefined) return co;
            const local = localOrcMap.get(String(co.id).trim().toUpperCase());
            return { ...co, origem: local?.origem ?? 'orcado' };
          });
          const obrasVigentes = cloud.obras || [];

          // Normaliza medições: se tiver data_pagamento e não for 'Pago' nem 'Cancelado', define como 'A Pagar'
          // Se as colunas `apropriacao`/`distribuicao` ainda não existem no banco (undefined), mantém o cache local
          const localMedMap = new Map<string, Medicao>();
          (localMedicoesSalvos || []).forEach((lm: Medicao) => {
            if (lm && lm.id) localMedMap.set(String(lm.id).trim().toUpperCase(), lm);
          });
          const cloudMedicoes = (cloud.medicoes || []).map((cm: Medicao) => {
            let m = cm;
            const local = localMedMap.get(String(cm.id).trim().toUpperCase());
            if (cm.apropriacao === undefined) m = { ...m, apropriacao: local?.apropriacao ?? null };
            if (cm.distribuicao === undefined) m = { ...m, distribuicao: local?.distribuicao ?? null };
            if (m.data_pagamento && m.status !== 'Pago' && m.status !== 'Cancelado' && (m.status as any) !== 'Cancelada') {
              return { ...m, status: 'A Pagar' as StatusMedicao };
            }
            return m;
          });

          const recalcCt = recalculateContratos(mergedContratos, cloudMedicoes, mergedOrcamentos, obrasVigentes);
          const recalcOrc = recalculateOrcamentos(mergedOrcamentos, recalcCt, obrasVigentes);

          setContratos(recalcCt);
          setMedicoes(cloudMedicoes);
          setOrcamentos(recalcOrc);

          localStorage.setItem(STORAGE_KEY_CONTRATOS, JSON.stringify(recalcCt));
          localStorage.setItem(STORAGE_KEY_MEDICOES, JSON.stringify(cloudMedicoes));
          localStorage.setItem(STORAGE_KEY_ORCAMENTOS, JSON.stringify(recalcOrc));

          setLastSyncStatus(`Banco de dados conectado às ${new Date().toLocaleTimeString('pt-BR')}`);
        }
      } catch (cloudErr) {
        console.warn('Erro ao carregar dados do banco de dados:', cloudErr);
      } finally {
        setIsSyncing(false);
        setIsLoading(false);
      }
    };

    carregarDados();
  }, []);

  // Salvar no localStorage sempre que houver alteração
  const salvarDados = useCallback(
    (
      newMedicoes: Medicao[],
      newContratos: Contrato[],
      newOrcamentos: ItemOrcamento[],
      currentObras?: Obra[]
    ) => {
      try {
        const obrasVigentes = currentObras || obras;
        const recalcCt = recalculateContratos(newContratos, newMedicoes, newOrcamentos, obrasVigentes);
        const recalcOrc = recalculateOrcamentos(newOrcamentos, recalcCt, obrasVigentes);

        setMedicoes(newMedicoes);
        setContratos(recalcCt);
        setOrcamentos(recalcOrc);

        // Atualiza contrato selecionado em modal se estiver aberto
        if (selectedContratoDetail) {
          const updatedSelected = recalcCt.find((c) => c.id === selectedContratoDetail.id) || null;
          setSelectedContratoDetail(updatedSelected);
        }

        localStorage.setItem(STORAGE_KEY_MEDICOES, JSON.stringify(newMedicoes));
        localStorage.setItem(STORAGE_KEY_CONTRATOS, JSON.stringify(recalcCt));
        localStorage.setItem(STORAGE_KEY_ORCAMENTOS, JSON.stringify(recalcOrc));

        return { recalcCt, recalcOrc };
      } catch (err) {
        console.error('Erro ao salvar dados:', err);
        return { recalcCt: newContratos, recalcOrc: newOrcamentos };
      }
    },
    [selectedContratoDetail, obras]
  );

  // --- LINHAS NÃO ORÇADAS ---
  // Oferece criar, no orçamento base, linhas zeradas para as subdisciplinas do contrato que não têm linha.
  // O valor contratado nelas aparece como estouro (base R$ 0). Se o usuário recusar, o valor fica
  // registrado no contrato como "fora do orçamento".
  // Congela o rateio das medições já realizadas do contrato, com o rateio de ANTES da mudança:
  // parcelas incluídas (ou pesos alterados) depois não redistribuem o que já foi medido/pago.
  const congelarMedicoesDoContrato = (
    cAntigo: Contrato | undefined
  ): { lista: Medicao[]; alteradas: Medicao[] } => {
    if (!cAntigo) return { lista: medicoes, alteradas: [] };
    const principal = getApropriacoesValidas(cAntigo).length
      ? null
      : getReferenciaPrincipalDoContrato(cAntigo, orcamentos, obras);
    const alteradas = congelarRateioMedicoes(cAntigo, medicoes, orcamentos, obras, principal);
    if (alteradas.length === 0) return { lista: medicoes, alteradas };
    const porId = new Map(alteradas.map((m) => [m.id, m]));
    return { lista: medicoes.map((m) => porId.get(m.id) || m), alteradas };
  };

  const persistirMedicoesCongeladas = (alteradas: Medicao[]) => {
    alteradas.forEach((m) =>
      saveMedicao(m).catch((err) => console.warn('Erro ao gravar rateio congelado da medição no banco de dados:', err))
    );
  };

  const oferecerLinhasNaoOrcadas = (
    contrato: Contrato,
    baseOrcamentos: ItemOrcamento[]
  ): { orcamentos: ItemOrcamento[]; novas: ItemOrcamento[] } => {
    const faltantes = getLinhasNaoOrcadasDoContrato(contrato, baseOrcamentos, obras);
    if (faltantes.length === 0) return { orcamentos: baseOrcamentos, novas: [] };

    const lista = faltantes.map((f) => `• ${f.disciplina} › ${f.subdisciplina}`).join('\n');
    const plural = faltantes.length > 1;
    const confirma = confirm(
      `${plural ? 'Estas subdisciplinas não têm' : 'Esta subdisciplina não tem'} linha no orçamento base da obra ${contrato.obra}:\n\n${lista}\n\n` +
        `Criar ${plural ? 'as linhas' : 'a linha'} como "Não orçado" (orçamento base R$ 0)? O valor contratado aparecerá como estouro.\n\n` +
        `Se cancelar, o valor fica registrado apenas no contrato, como "fora do orçamento".`
    );
    if (!confirma) return { orcamentos: baseOrcamentos, novas: [] };

    let maxNum = 0;
    baseOrcamentos.forEach((o) => {
      const match = String(o.id).match(/\d+/);
      if (match) maxNum = Math.max(maxNum, parseInt(match[0], 10));
    });
    const idsUsados = new Set(baseOrcamentos.map((o) => String(o.id).trim().toUpperCase()));
    const canon = getCanonicalObra(contrato.obra, obras);
    const obraInfo = obras.find((o) => getCanonicalObra(o.codigo, obras) === canon);

    const novas: ItemOrcamento[] = faltantes.map((f) => {
      let id = '';
      do {
        maxNum += 1;
        id = `ORC${String(maxNum).padStart(3, '0')}`;
      } while (idsUsados.has(id));
      idsUsados.add(id);
      return {
        id,
        obra: contrato.obra,
        nome_obra: obraInfo?.nome || contrato.obra,
        disciplina: f.disciplina,
        subdisciplina: f.subdisciplina || f.disciplina,
        orcamento_base: 0,
        valor_tendencia: null,
        justificativa_tendencia: `Item não orçado, criado a partir do contrato ${contrato.id}`,
        valor_contratado: 0,
        saldo_a_contratar: 0,
        valor_medido: 0,
        saldo_medicao: 0,
        status: 'A contratar',
        categoria: normalizeCategoria(contrato.categoria, f.disciplina),
        origem: 'nao_orcado',
      };
    });
    return { orcamentos: [...novas, ...baseOrcamentos], novas };
  };

  // Cadastra rapidamente subdisciplinas digitadas no rateio/aditivo que ainda não existem no cadastro
  const handleCriarSubdisciplinas = (refs: ReferenciaApropriacao[]) => {
    setSubdisciplinas((prev) => {
      const existentes = new Set(prev.map((s) => `${normalizeText(s.disciplina)}__${normalizeText(s.subdisciplina)}`));
      const novas: Subdisciplina[] = [];
      refs.forEach((r, i) => {
        const disc = (r.disciplina || '').trim();
        const sub = (r.subdisciplina || '').trim();
        if (!disc || !sub) return;
        const chave = `${normalizeText(disc)}__${normalizeText(sub)}`;
        if (existentes.has(chave)) return;
        existentes.add(chave);
        const discInfo = disciplinas.find((d) => normalizeText(d.disciplina) === normalizeText(disc));
        novas.push({
          id: `SUB_${Date.now()}_${i}`,
          disciplina: discInfo?.disciplina || disc.toUpperCase(),
          cod_disciplina: discInfo?.codigo || disc.slice(0, 3).toUpperCase(),
          subdisciplina: sub.toUpperCase(),
          cod_subdisciplina: sub.slice(0, 4).toUpperCase(),
        });
      });
      if (novas.length === 0) return prev;
      const updated = [...prev, ...novas];
      localStorage.setItem(STORAGE_KEY_SUBDISCIPLINAS, JSON.stringify(updated));
      return updated;
    });
  };

  // --- CRUD CONTRATOS ---
  const handleSalvarContrato = (contratoData: Contrato | (NovoContrato & { id?: string })) => {
    let updated: Contrato[];
    let contratoSalvo: Contrato | undefined;
    let medicoesBase: { lista: Medicao[]; alteradas: Medicao[] } = { lista: medicoes, alteradas: [] };
    if ('id' in contratoData && contratoData.id && contratos.some((c) => c.id === contratoData.id)) {
      if ((contratoData.apropriacoes || []).length > 0) {
        medicoesBase = congelarMedicoesDoContrato(contratos.find((c) => c.id === contratoData.id));
      }
      // Editar existente
      updated = contratos.map((c) => {
        if (c.id === contratoData.id) {
          const novoValorContrato = Number(contratoData.valor_contrato);
          const totalAditivos = (c.aditivos || []).reduce((acc, a) => acc + (Number(a.valor) || 0), 0);
          const novoValorOriginal = novoValorContrato - totalAditivos > 0 ? novoValorContrato - totalAditivos : novoValorContrato;
          let mod: Contrato = {
            ...c,
            ...contratoData,
            categoria: normalizeCategoria(contratoData.categoria || c.categoria, contratoData.disciplina || c.disciplina),
            valor_original: novoValorOriginal,
          };
          if ((mod.apropriacoes || []).length > 0) {
            // Congela o rateio dos aditivos proporcionais com as parcelas de ANTES desta edição:
            // parcelas incluídas agora não recebem parte de aditivos passados.
            const congelado = congelarRateioAditivos(
              c,
              getApropriacoesValidas(c).length ? null : getReferenciaPrincipalDoContrato(c, orcamentos, obras)
            );
            mod = garantirParcelasDasMedicoes(
              garantirParcelasDosAditivos({ ...mod, aditivos: congelado.aditivos }),
              medicoesBase.lista
            );
          }
          contratoSalvo = mod;
          return mod;
        }
        return c;
      });
    } else {
      // Novo Contrato: calcular ID único para evitar colisões
      let maxNum = 0;
      contratos.forEach((c) => {
        const match = c.id.match(/\d+/);
        if (match) {
          const num = parseInt(match[0], 10);
          if (num > maxNum) maxNum = num;
        }
      });
      const generatedId = `CT${String(maxNum + 1).padStart(3, '0')}`;
      const novoId = (contratoData.id && !contratos.some((c) => c.id === contratoData.id))
        ? contratoData.id
        : generatedId;
      const novo: Contrato = {
        id: novoId,
        num_sienge: contratoData.num_sienge || '',
        empresa: contratoData.empresa,
        obra: contratoData.obra,
        disciplina: contratoData.disciplina,
        subdisciplina: contratoData.subdisciplina,
        valor_contrato: contratoData.valor_contrato,
        valor_original: contratoData.valor_contrato,
        valor_aditivos: 0,
        aditivos: [],
        apropriacoes: contratoData.apropriacoes || [],
        valor_medido: 0,
        saldo_a_medir: contratoData.valor_contrato,
        percentual_medido: 0,
        categoria: normalizeCategoria(contratoData.categoria, contratoData.disciplina),
        status: 'Ativo',
      };
      contratoSalvo = novo;
      updated = [novo, ...contratos];
    }
    const { orcamentos: orcBase } = contratoSalvo
      ? oferecerLinhasNaoOrcadas(contratoSalvo, orcamentos)
      : { orcamentos };
    const { recalcCt, recalcOrc } = salvarDados(medicoesBase.lista, updated, orcBase);
    persistirMedicoesCongeladas(medicoesBase.alteradas);
    const idParaSalvar = contratoSalvo?.id;
    const contratoFinal = idParaSalvar ? recalcCt.find((c) => c.id === idParaSalvar) : contratoSalvo;
    if (contratoFinal) {
      saveContrato(contratoFinal).catch((err) =>
        console.warn('Erro ao persistir contrato no banco de dados:', err)
      );
      let orcsModified = false;
      const updatedOrcs = recalcOrc.map((item) => {
        if (getParticipacaoContrato(contratoFinal, item, obras, recalcOrc) > 0) {
          let newStatus = item.status;
          if (item.valor_contratado > 0 && (item.status === 'A contratar' || item.status === 'Em contratação' || item.status === 'Em cotação')) {
            newStatus = 'Contratado';
          }

          const targetItem = newStatus !== item.status ? { ...item, status: newStatus } : item;
          if (newStatus !== item.status) orcsModified = true;

          saveOrcamentoItem(targetItem).catch((err) =>
            console.warn('Erro ao propagar status ajustado do orçamento no banco de dados:', err)
          );
          return targetItem;
        }
        return item;
      });

      if (orcsModified) {
        setOrcamentos(updatedOrcs);
        localStorage.setItem(STORAGE_KEY_ORCAMENTOS, JSON.stringify(updatedOrcs));
      }
    }
  };

  const handleExcluirContrato = async (id: string) => {
    const cleanId = String(id).trim();
    const medicoesVinculadas = medicoes.filter(
      (m) => String(m.contrato_id).trim().toUpperCase() === cleanId.toUpperCase()
    );
    const msgMedicoes =
      medicoesVinculadas.length > 0
        ? ` As ${medicoesVinculadas.length} medições vinculadas a este contrato também serão excluídas do banco de dados.`
        : '';

    if (confirm(`Deseja realmente excluir o contrato ${cleanId}?${msgMedicoes}`)) {
      const contratoExcluido = contratos.find(
        (c) => String(c.id).trim().toUpperCase() === cleanId.toUpperCase()
      );
      const updatedContratos = contratos.filter(
        (c) => String(c.id).trim().toUpperCase() !== cleanId.toUpperCase()
      );
      const updatedMedicoes = medicoes.filter(
        (m) => String(m.contrato_id).trim().toUpperCase() !== cleanId.toUpperCase()
      );
      const { recalcOrc } = salvarDados(updatedMedicoes, updatedContratos, orcamentos);

      const ok = await deleteContrato(cleanId);
      if (!ok) {
        alert(`Erro ao excluir contrato ${cleanId} no banco de dados.`);
        salvarDados(medicoes, contratos, orcamentos);
        return;
      }
      setLastSyncStatus(`Contrato ${cleanId} excluído do banco às ${new Date().toLocaleTimeString('pt-BR')}`);

      if (contratoExcluido) {
        let orcsModified = false;
        const updatedOrcs = recalcOrc.map((item) => {
          if (getParticipacaoContrato(contratoExcluido, item, obras, recalcOrc) > 0) {
            let newStatus = item.status;
            if (item.valor_contratado <= 0 && (item.status === 'Contratado' || item.status === 'Em contratação')) {
              newStatus = 'A contratar';
            }

            const targetItem = newStatus !== item.status ? { ...item, status: newStatus } : item;
            if (newStatus !== item.status) orcsModified = true;

            saveOrcamentoItem(targetItem).catch((err) =>
              console.warn('Erro ao propagar status ajustado após exclusão no banco de dados:', err)
            );
            return targetItem;
          }
          return item;
        });

        if (orcsModified) {
          setOrcamentos(updatedOrcs);
          localStorage.setItem(STORAGE_KEY_ORCAMENTOS, JSON.stringify(updatedOrcs));
        }
      }
    }
  };

  // --- LÓGICA DE ADITIVO ---
  const handleAbrirAditivo = (contrato: Contrato) => {
    setContratoParaAditivo(contrato);
    setIsAditivoModalOpen(true);
  };

  const handleSalvarAditivo = (contratoId: string, novoAditivo: Omit<AditivoContrato, 'id' | 'contrato_id'>) => {
    let contratoAlterado: Contrato | undefined;
    let updated = contratos.map((c) => {
      if (c.id === contratoId) {
        const aditivos = c.aditivos || [];
        const aditivoCompleto: AditivoContrato = {
          ...novoAditivo,
          id: `ADT_${contratoId}_${novoAditivo.numero}_${Date.now()}`,
          contrato_id: contratoId,
        };
        const novosAditivos = [...aditivos, aditivoCompleto];

        // Aditivo direcionado: garante que a subdisciplina exista como parcela do contrato
        let apropriacoes = c.apropriacoes ? [...c.apropriacoes] : [];
        if (novoAditivo.apropriacao) {
          if (getApropriacoesValidas(c).length === 0) {
            // Contrato sem rateio: a parcela principal é a linha que o contrato já atende hoje
            const principal = getReferenciaPrincipalDoContrato(c, orcamentos, obras);
            const totalAditivosAtuais = aditivos.reduce((acc, a) => acc + (Number(a.valor) || 0), 0);
            const valorOriginal = Number(c.valor_original) > 0
              ? Number(c.valor_original)
              : Math.max(0, (Number(c.valor_contrato) || 0) - totalAditivosAtuais);
            apropriacoes = [
              {
                ...principal,
                valor: valorOriginal,
              },
            ];
          }
          const chave = chaveApropriacao(novoAditivo.apropriacao);
          if (!apropriacoes.some((a) => chaveApropriacao(a) === chave)) {
            apropriacoes.push({ ...novoAditivo.apropriacao, valor: 0 });
          }
        }

        contratoAlterado = { ...c, aditivos: novosAditivos, apropriacoes };
        if (getApropriacoesValidas(contratoAlterado).length > 0) {
          // Aditivo proporcional: a divisão é congelada com as parcelas existentes nesta data
          contratoAlterado = garantirParcelasDosAditivos(congelarRateioAditivos(contratoAlterado));
        }
        return contratoAlterado;
      }
      return c;
    });

    // O aditivo muda os pesos das parcelas: congela antes o rateio das medições já realizadas
    let medicoesBase: { lista: Medicao[]; alteradas: Medicao[] } = { lista: medicoes, alteradas: [] };
    if (contratoAlterado && getApropriacoesValidas(contratoAlterado).length > 0) {
      medicoesBase = congelarMedicoesDoContrato(contratos.find((c) => c.id === contratoId));
      const comParcelas = garantirParcelasDasMedicoes(contratoAlterado, medicoesBase.lista);
      contratoAlterado = comParcelas;
      updated = updated.map((c) => (c.id === contratoId ? comParcelas : c));
    }
    const { orcamentos: orcBase } = contratoAlterado
      ? oferecerLinhasNaoOrcadas(contratoAlterado, orcamentos)
      : { orcamentos };
    const { recalcCt, recalcOrc } = salvarDados(medicoesBase.lista, updated, orcBase);
    persistirMedicoesCongeladas(medicoesBase.alteradas);
    const contratoFinal = recalcCt.find((c) => c.id === contratoId);
    if (contratoFinal) {
      saveContrato(contratoFinal).catch((err) =>
        console.warn('Erro ao salvar aditivo no banco de dados:', err)
      );
      const orcsAfetados = recalcOrc.filter((o) =>
        getParticipacaoContrato(contratoFinal, o, obras, recalcOrc) > 0
      );
      orcsAfetados.forEach((item) => {
        saveOrcamentoItem(item).catch((err) =>
          console.warn('Erro ao atualizar orçamento no banco de dados:', err)
        );
      });
    }
  };

  const handleExcluirAditivo = (contratoId: string, aditivoId: string) => {
    const cAntigo = contratos.find((c) => c.id === contratoId);
    const medicoesBase =
      cAntigo && getApropriacoesValidas(cAntigo).length > 0
        ? congelarMedicoesDoContrato(cAntigo)
        : { lista: medicoes, alteradas: [] as Medicao[] };
    const updated = contratos.map((c) => {
      if (c.id === contratoId && c.aditivos) {
        const novosAditivos = c.aditivos.filter((a) => a.id !== aditivoId);
        return {
          ...c,
          aditivos: novosAditivos,
        };
      }
      return c;
    });

    const { recalcCt, recalcOrc } = salvarDados(medicoesBase.lista, updated, orcamentos);
    persistirMedicoesCongeladas(medicoesBase.alteradas);
    const contratoFinal = recalcCt.find((c) => c.id === contratoId);
    if (contratoFinal) {
      saveContrato(contratoFinal).catch((err) =>
        console.warn('Erro ao atualizar contrato após exclusão de aditivo no banco de dados:', err)
      );
      const orcsAfetados = recalcOrc.filter((o) =>
        getParticipacaoContrato(contratoFinal, o, obras, recalcOrc) > 0
      );
      orcsAfetados.forEach((item) => {
        saveOrcamentoItem(item).catch((err) =>
          console.warn('Erro ao atualizar orçamento no banco de dados:', err)
        );
      });
    }
  };

  // --- LÓGICA DE DISTRATO ---
  const handleAbrirDistrato = (contrato: Contrato) => {
    setContratoParaDistrato(contrato);
    setIsDistratoModalOpen(true);
  };

  const handleRegistrarDistrato = (contratoId: string, distrato: DistratoInfo) => {
    const updated = contratos.map((c) => {
      if (c.id === contratoId) {
        return {
          ...c,
          status: 'Distratado' as const,
          distrato,
        };
      }
      return c;
    });

    const { recalcCt, recalcOrc } = salvarDados(medicoes, updated, orcamentos);
    const contratoFinal = recalcCt.find((c) => c.id === contratoId);
    if (contratoFinal) {
      saveContrato(contratoFinal).catch((err) =>
        console.warn('Erro ao registrar distrato no banco de dados:', err)
      );
      const orcsAfetados = recalcOrc.filter((o) =>
        getParticipacaoContrato(contratoFinal, o, obras, recalcOrc) > 0
      );
      orcsAfetados.forEach((item) => {
        saveOrcamentoItem(item).catch((err) =>
          console.warn('Erro ao atualizar orçamento no banco de dados:', err)
        );
      });
    }
  };

  const handleReverterDistrato = (contratoId: string) => {
    const updated = contratos.map((c) => {
      if (c.id === contratoId) {
        return {
          ...c,
          status: 'Ativo' as const,
          distrato: null,
        };
      }
      return c;
    });

    const { recalcCt, recalcOrc } = salvarDados(medicoes, updated, orcamentos);
    const contratoFinal = recalcCt.find((c) => c.id === contratoId);
    if (contratoFinal) {
      saveContrato(contratoFinal).catch((err) =>
        console.warn('Erro ao reverter distrato no banco de dados:', err)
      );
      const orcsAfetados = recalcOrc.filter((o) =>
        getParticipacaoContrato(contratoFinal, o, obras, recalcOrc) > 0
      );
      orcsAfetados.forEach((item) => {
        saveOrcamentoItem(item).catch((err) =>
          console.warn('Erro ao atualizar orçamento no banco de dados:', err)
        );
      });
    }
  };

  // --- CRUD MEDIÇÕES ---
  const handleSalvarMedicao = (medicaoData: Medicao | (NovaMedicao & { id?: string })) => {
    const targetId = medicaoData.id || medicaoParaEditar?.id;
    let statusFinal = medicaoData.status;
    if (medicaoData.data_pagamento && statusFinal !== 'Pago' && statusFinal !== 'Cancelado' && (statusFinal as any) !== 'Cancelada') {
      statusFinal = 'A Pagar';
    }

    const targetRef = medicaoData.data_referencia || medicaoData.data_medicao || medicaoData.data_prevista || null;
    let finalMesComp = medicaoData.mes_competencia?.trim() || '';
    if (!finalMesComp && targetRef) {
      const parts = targetRef.split('-');
      if (parts.length >= 2) {
        finalMesComp = `${parts[0].slice(-2)}/${parts[1]}`;
      }
    }

    const existingIndex = targetId
      ? medicoes.findIndex((m) => String(m.id).trim().toUpperCase() === String(targetId).trim().toUpperCase())
      : -1;

    let updated: Medicao[];
    let medicaoSalva: Medicao | undefined;
    if (existingIndex >= 0 && targetId) {
      // Editar existente: substitui in-place garantindo que não cria duplicata
      updated = medicoes.map((m, idx) => {
        if (idx === existingIndex) {
          const mod: Medicao = {
            ...m,
            ...medicaoData,
            data_referencia: targetRef,
            mes_competencia: finalMesComp,
            status: statusFinal,
            id: m.id,
          };
          medicaoSalva = mod;
          return mod;
        }
        return m;
      });
    } else {
      // Novo: calcular ID único para evitar colisões
      let maxNum = 0;
      medicoes.forEach((m) => {
        const match = String(m.id).match(/\d+/);
        if (match) {
          const num = parseInt(match[0], 10);
          if (num > maxNum) maxNum = num;
        }
      });
      const generatedId = `MED${String(maxNum + 1).padStart(3, '0')}`;
      const novoId = (targetId && !medicoes.some((m) => String(m.id).trim().toUpperCase() === String(targetId).trim().toUpperCase()))
        ? targetId
        : generatedId;

      const novo: Medicao = {
        id: novoId,
        contrato_id: medicaoData.contrato_id,
        empresa: medicaoData.empresa,
        obra: medicaoData.obra,
        etapa: medicaoData.etapa,
        percentual: medicaoData.percentual,
        data_prevista: medicaoData.data_prevista,
        data_medicao: medicaoData.data_medicao,
        data_referencia: targetRef,
        mes_competencia: finalMesComp,
        valor_medicao: medicaoData.valor_medicao,
        status: statusFinal,
        nf: medicaoData.nf || null,
        data_pagamento: medicaoData.data_pagamento || null,
        apropriacao: medicaoData.apropriacao || null,
      };
      medicaoSalva = novo;
      updated = [novo, ...medicoes];
    }
    const { recalcCt, recalcOrc } = salvarDados(updated, contratos, orcamentos);
    if (medicaoSalva) {
      saveMedicao(medicaoSalva).catch((err) =>
        console.warn('Erro ao salvar medição no banco de dados:', err)
      );
      const ctAfetado = recalcCt.find((c) => String(c.id).trim().toUpperCase() === String(medicaoSalva?.contrato_id).trim().toUpperCase());
      if (ctAfetado) {
        saveContrato(ctAfetado).catch((err) =>
          console.warn('Erro ao atualizar contrato após medição:', err)
        );
        const orcsAfetados = recalcOrc.filter((o) =>
          getParticipacaoContrato(ctAfetado, o, obras, recalcOrc) > 0
        );
        orcsAfetados.forEach((item) => {
          saveOrcamentoItem(item).catch((err) =>
            console.warn('Erro ao atualizar orçamento após medição:', err)
          );
        });
      }
    }
  };

  const handleExcluirMedicao = (id: string) => {
    if (confirm(`Deseja excluir a medição ${id}?`)) {
      const medicaoExcluida = medicoes.find((m) => m.id === id);
      const updated = medicoes.filter((m) => m.id !== id);
      const { recalcCt, recalcOrc } = salvarDados(updated, contratos, orcamentos);
      deleteMedicao(id).catch((err) =>
        console.warn('Erro ao excluir medição no banco de dados:', err)
      );
      if (medicaoExcluida) {
        const ctAfetado = recalcCt.find((c) => String(c.id).trim().toUpperCase() === String(medicaoExcluida.contrato_id).trim().toUpperCase());
        if (ctAfetado) {
          saveContrato(ctAfetado).catch((err) =>
            console.warn('Erro ao atualizar contrato após exclusão de medição:', err)
          );
          const orcsAfetados = recalcOrc.filter((o) =>
            getParticipacaoContrato(ctAfetado, o, obras, recalcOrc) > 0
          );
          orcsAfetados.forEach((item) => {
            saveOrcamentoItem(item).catch((err) =>
              console.warn('Erro ao atualizar orçamento após exclusão de medição:', err)
            );
          });
        }
      }
    }
  };

  const handleMudarStatusMedicao = (id: string, novoStatus: StatusMedicao, nf?: string, dataPagamento?: string) => {
    let medicaoSalva: Medicao | undefined;
    const updated = medicoes.map((m) => {
      if (m.id === id) {
        const finalDtPagamento = dataPagamento !== undefined ? dataPagamento : m.data_pagamento;
        let finalStatus = novoStatus;
        if (finalDtPagamento && finalStatus !== 'Pago' && finalStatus !== 'Cancelado' && (finalStatus as any) !== 'Cancelada') {
          finalStatus = 'A Pagar';
        }
        medicaoSalva = {
          ...m,
          status: finalStatus,
          nf: nf !== undefined ? nf : m.nf,
          data_pagamento: finalDtPagamento,
          data_medicao: (finalStatus === 'Medido' || finalStatus === 'A Pagar') && !m.data_medicao ? new Date().toISOString().split('T')[0] : m.data_medicao,
        };
        return medicaoSalva;
      }
      return m;
    });
    const { recalcCt, recalcOrc } = salvarDados(updated, contratos, orcamentos);
    if (medicaoSalva) {
      saveMedicao(medicaoSalva).catch((err) =>
        console.warn('Erro ao atualizar status da medição no banco de dados:', err)
      );
      const ctAfetado = recalcCt.find((c) => String(c.id).trim().toUpperCase() === String(medicaoSalva?.contrato_id).trim().toUpperCase());
      if (ctAfetado) {
        saveContrato(ctAfetado).catch((err) =>
          console.warn('Erro ao atualizar contrato após mudança de status de medição:', err)
        );
        const orcsAfetados = recalcOrc.filter((o) =>
          getParticipacaoContrato(ctAfetado, o, obras, recalcOrc) > 0
        );
        orcsAfetados.forEach((item) => {
          saveOrcamentoItem(item).catch((err) =>
            console.warn('Erro ao atualizar orçamento após mudança de status de medição:', err)
          );
        });
      }
    }
  };

  // --- CRUD ORÇAMENTO BASE (DIRETO NO SUPABASE) ---
  const handleSalvarOrcamento = async (itemData: ItemOrcamento | (NovoItemOrcamento & { id?: string })): Promise<boolean> => {
    let updated: ItemOrcamento[];
    let orcSalvo: ItemOrcamento | undefined;
    const cleanEditId = itemData.id ? String(itemData.id).trim().toUpperCase() : null;

    if (cleanEditId && orcamentos.some((o) => String(o.id).trim().toUpperCase() === cleanEditId)) {
      // Editar existente
      updated = orcamentos.map((o) => {
        if (String(o.id).trim().toUpperCase() === cleanEditId) {
          orcSalvo = {
            ...o,
            ...itemData,
            id: o.id,
            orcamento_base: Number(itemData.orcamento_base) || 0,
            valor_tendencia: itemData.valor_tendencia !== undefined ? itemData.valor_tendencia : (o.valor_tendencia ?? null),
            justificativa_tendencia: itemData.justificativa_tendencia !== undefined ? itemData.justificativa_tendencia : (o.justificativa_tendencia ?? null),
            status: itemData.status || o.status || 'A contratar',
            categoria: normalizeCategoria(itemData.categoria || o.categoria, itemData.disciplina || o.disciplina),
          };
          return orcSalvo;
        }
        return o;
      });
    } else {
      // Novo Item: calcular maior número de ID para evitar qualquer colisão
      let maxNum = 0;
      orcamentos.forEach((o) => {
        const match = o.id.match(/\d+/);
        if (match) {
          const num = parseInt(match[0], 10);
          if (num > maxNum) maxNum = num;
        }
      });
      let nextNum = maxNum + 1;
      let generatedId = `ORC${String(nextNum).padStart(3, '0')}`;
      while (orcamentos.some((o) => String(o.id).trim().toUpperCase() === generatedId.toUpperCase())) {
        nextNum++;
        generatedId = `ORC${String(nextNum).padStart(3, '0')}`;
      }
      const novoId = (itemData.id && !orcamentos.some((o) => String(o.id).trim().toUpperCase() === String(itemData.id).trim().toUpperCase()))
        ? itemData.id.trim()
        : generatedId;

      const novo: ItemOrcamento = {
        id: novoId,
        obra: itemData.obra,
        nome_obra: itemData.nome_obra || itemData.obra,
        disciplina: itemData.disciplina,
        subdisciplina: itemData.subdisciplina || itemData.disciplina,
        orcamento_base: Number(itemData.orcamento_base) || 0,
        valor_tendencia: itemData.valor_tendencia !== undefined ? itemData.valor_tendencia : null,
        justificativa_tendencia: itemData.justificativa_tendencia || null,
        valor_contratado: 0,
        saldo_a_contratar: Number(itemData.orcamento_base) || 0,
        valor_medido: 0,
        saldo_medicao: 0,
        status: itemData.status || 'A contratar',
        categoria: normalizeCategoria(itemData.categoria, itemData.disciplina),
      };
      orcSalvo = novo;
      updated = [novo, ...orcamentos];
    }

    const { recalcOrc } = salvarDados(medicoes, contratos, updated);
    const idParaSalvar = orcSalvo?.id;
    const orcFinal = idParaSalvar
      ? recalcOrc.find((o) => String(o.id).trim().toUpperCase() === String(idParaSalvar).trim().toUpperCase()) || orcSalvo
      : orcSalvo;

    // Assegura preservação explícita do status escolhido
    if (orcSalvo?.status && orcFinal) {
      orcFinal.status = orcSalvo.status;
      if (orcSalvo.status === 'Cancelado') {
        orcFinal.saldo_a_contratar = 0;
      }
    }

    if (orcFinal) {
      const res = await saveOrcamentoItem(orcFinal);
      if (!res.success) {
        alert(`Erro ao salvar orçamento no banco de dados: ${res.error || 'Falha de comunicação'}`);
        return false;
      }

      // Propaga atualizações para outros orçamentos da mesma obra cujos valores foram alterados
      const outrosAfetados = recalcOrc.filter((o) => {
        if (o.obra !== orcFinal.obra || String(o.id).trim().toUpperCase() === String(orcFinal.id).trim().toUpperCase()) return false;
        const anterior = orcamentos.find((prev) => String(prev.id).trim().toUpperCase() === String(o.id).trim().toUpperCase());
        if (!anterior) return false;
        return (
          anterior.valor_contratado !== o.valor_contratado ||
          anterior.valor_medido !== o.valor_medido ||
          anterior.saldo_a_contratar !== o.saldo_a_contratar ||
          anterior.saldo_medicao !== o.saldo_medicao
        );
      });
      for (const outro of outrosAfetados) {
        saveOrcamentoItem(outro).catch((err) =>
          console.warn('Erro ao atualizar orçamento relacionado na nuvem:', err)
        );
      }

      setLastSyncStatus(`Orçamento ${orcFinal.id} salvo no banco às ${new Date().toLocaleTimeString('pt-BR')}`);
    }
    return true;
  };

  const handleMudarStatusOrcamento = async (item: ItemOrcamento, novoStatus: StatusOrcamento) => {
    await handleSalvarOrcamento({
      ...item,
      status: novoStatus,
    });
  };

  const handleExcluirOrcamento = async (id: string) => {
    const cleanId = String(id).trim();
    if (confirm(`Deseja realmente excluir o item de orçamento ${cleanId}?`)) {
      const updated = orcamentos.filter((o) => String(o.id).trim().toUpperCase() !== cleanId.toUpperCase());
      salvarDados(medicoes, contratos, updated);

      const res = await deleteOrcamentoItem(cleanId);
      if (!res.success) {
        alert(`Erro ao excluir orçamento no banco de dados: ${res.error || 'Falha de comunicação'}`);
        // Reverte exclusão local para manter integridade
        salvarDados(medicoes, contratos, orcamentos);
        return;
      }
      setLastSyncStatus(`Orçamento ${cleanId} excluído do banco às ${new Date().toLocaleTimeString('pt-BR')}`);
    }
  };

  // --- CRUD CADASTROS (OBRAS) ---
  const handleAdicionarObra = (novaObra: Obra) => {
    const updated = [...obras, novaObra];
    setObras(updated);
    localStorage.setItem(STORAGE_KEY_OBRAS, JSON.stringify(updated));
    salvarDados(medicoes, contratos, orcamentos, updated);
    saveObra(novaObra).catch((err) =>
      console.warn('Erro ao salvar obra no banco de dados:', err)
    );
  };

  const handleEditarObra = (
    obraEditada: Obra,
    opcoes?: { distratarContratos?: boolean; reativarContratos?: boolean }
  ) => {
    const obraAnterior = obras.find((o) => o.id === obraEditada.id);
    const updated = obras.map((o) => (o.id === obraEditada.id ? obraEditada : o));
    setObras(updated);
    localStorage.setItem(STORAGE_KEY_OBRAS, JSON.stringify(updated));
    saveObra(obraEditada).catch((err) =>
      console.warn('Erro ao atualizar obra no banco de dados:', err)
    );

    const pertenceAEstaObra = (nomeOuCodigo: string) => {
      const norm = (nomeOuCodigo || '').trim().toUpperCase();
      return (
        norm === obraEditada.codigo.trim().toUpperCase() ||
        norm === obraEditada.nome.trim().toUpperCase() ||
        (obraAnterior && (
          norm === obraAnterior.codigo.trim().toUpperCase() ||
          norm === obraAnterior.nome.trim().toUpperCase()
        ))
      );
    };

    if (opcoes?.distratarContratos) {
      const updatedContratos = contratos.map((c) => {
        if (pertenceAEstaObra(c.obra) && c.status !== 'Distratado') {
          return {
            ...c,
            status: 'Distratado' as const,
            distrato: {
              data: new Date().toISOString().split('T')[0],
              motivo: `Obra ${obraEditada.status?.toLowerCase() || 'paralisada'}`,
              congelar_saldo: true,
              valor_acerto: 0,
            },
          };
        }
        return c;
      });

      const updatedMedicoes = medicoes.map((m) => {
        if (pertenceAEstaObra(m.obra) && m.status === 'A Medir') {
          return {
            ...m,
            status: 'Cancelado' as const,
          };
        }
        return m;
      });

      const { recalcCt } = salvarDados(updatedMedicoes, updatedContratos, orcamentos, updated);

      // Sincronizar contratos e medições afetados no banco de dados
      recalcCt.filter((c) => pertenceAEstaObra(c.obra)).forEach((c) => {
        saveContrato(c).catch(console.warn);
      });
      updatedMedicoes.filter((m) => pertenceAEstaObra(m.obra) && m.status === 'Cancelado').forEach((m) => {
        saveMedicao(m).catch(console.warn);
      });
    } else if (opcoes?.reativarContratos) {
      const updatedContratos = contratos.map((c) => {
        if (pertenceAEstaObra(c.obra) && c.status === 'Distratado') {
          return {
            ...c,
            status: 'Ativo' as const,
            distrato: null,
          };
        }
        return c;
      });

      const updatedMedicoes = medicoes.map((m) => {
        if (pertenceAEstaObra(m.obra) && m.status === 'Cancelado') {
          return {
            ...m,
            status: 'A Medir' as const,
          };
        }
        return m;
      });

      const { recalcCt } = salvarDados(updatedMedicoes, updatedContratos, orcamentos, updated);

      recalcCt.filter((c) => pertenceAEstaObra(c.obra)).forEach((c) => {
        saveContrato(c).catch(console.warn);
      });
      updatedMedicoes.filter((m) => pertenceAEstaObra(m.obra) && m.status === 'A Medir').forEach((m) => {
        saveMedicao(m).catch(console.warn);
      });
    } else {
      salvarDados(medicoes, contratos, orcamentos, updated);
    }
  };

  const handleExcluirObra = async (id: string) => {
    const obraAlvo = obras.find((o) => o.id === id);
    if (!obraAlvo) return;

    const pertenceObra = (val?: string | null) => {
      if (!val) return false;
      const vNorm = normalizeText(val);
      const codNorm = normalizeText(obraAlvo.codigo);
      const nomeNorm = normalizeText(obraAlvo.nome);
      const canonVal = getCanonicalObra(val, obras);
      return (
        vNorm === codNorm ||
        (nomeNorm && vNorm === nomeNorm) ||
        (codNorm && canonVal === codNorm)
      );
    };

    const orcsDaObra = orcamentos.filter((o) => pertenceObra(o.obra) || pertenceObra(o.nome_obra));
    const ctsDaObra = contratos.filter((c) => pertenceObra(c.obra));
    const ctIdsSet = new Set(ctsDaObra.map((c) => String(c.id).trim().toUpperCase()));
    const medsDaObra = medicoes.filter(
      (m) => pertenceObra(m.obra) || ctIdsSet.has(String(m.contrato_id).trim().toUpperCase())
    );

    const updatedObras = obras.filter((o) => o.id !== id);
    const updatedOrcamentos = orcamentos.filter((o) => !pertenceObra(o.obra) && !pertenceObra(o.nome_obra));
    const updatedContratos = contratos.filter((c) => !pertenceObra(c.obra));
    const updatedMedicoes = medicoes.filter(
      (m) => !pertenceObra(m.obra) && !ctIdsSet.has(String(m.contrato_id).trim().toUpperCase())
    );

    setObras(updatedObras);
    localStorage.setItem(STORAGE_KEY_OBRAS, JSON.stringify(updatedObras));
    if (filtroObra && pertenceObra(filtroObra)) {
      setFiltroObra('');
    }
    salvarDados(updatedMedicoes, updatedContratos, updatedOrcamentos, updatedObras);

    const res = await deleteObraCompleta(obraAlvo, {
      orcamentoIds: orcsDaObra.map((o) => o.id),
      contratoIds: ctsDaObra.map((c) => c.id),
      medicaoIds: medsDaObra.map((m) => m.id),
    });
    if (!res.success) {
      alert(`Erro ao excluir obra completa no banco de dados: ${res.error || 'Falha de comunicação'}`);
      return;
    }
    setLastSyncStatus(
      `Obra ${obraAlvo.codigo} e seus vínculos (${orcsDaObra.length} orç., ${ctsDaObra.length} contr., ${medsDaObra.length} med.) excluídos do banco às ${new Date().toLocaleTimeString('pt-BR')}`
    );
  };

  // --- CRUD CADASTROS (FORNECEDORES) ---
  const handleAdicionarFornecedor = (novoForn: Fornecedor) => {
    const updated = [...fornecedores, novoForn];
    setFornecedores(updated);
    localStorage.setItem(STORAGE_KEY_FORNECEDORES, JSON.stringify(updated));
    saveFornecedor(novoForn).catch((err) =>
      console.warn('Erro ao salvar fornecedor no banco de dados:', err)
    );
  };

  const handleEditarFornecedor = (fornEditado: Fornecedor) => {
    const updated = fornecedores.map((f) => (f.id === fornEditado.id ? fornEditado : f));
    setFornecedores(updated);
    localStorage.setItem(STORAGE_KEY_FORNECEDORES, JSON.stringify(updated));
    saveFornecedor(fornEditado).catch((err) =>
      console.warn('Erro ao atualizar fornecedor no banco de dados:', err)
    );
  };

  const handleExcluirFornecedor = (id: string) => {
    const updated = fornecedores.filter((f) => f.id !== id);
    setFornecedores(updated);
    localStorage.setItem(STORAGE_KEY_FORNECEDORES, JSON.stringify(updated));
    deleteFornecedor(id).catch((err) =>
      console.warn('Erro ao excluir fornecedor no banco de dados:', err)
    );
  };

  // --- CRUD CADASTROS (DISCIPLINAS) ---
  const handleAdicionarDisciplina = (novaDisc: Disciplina) => {
    const updated = [...disciplinas, novaDisc];
    setDisciplinas(updated);
    localStorage.setItem(STORAGE_KEY_DISCIPLINAS, JSON.stringify(updated));
  };

  const handleEditarDisciplina = (discEditada: Disciplina) => {
    const updated = disciplinas.map((d) => (d.id === discEditada.id ? discEditada : d));
    setDisciplinas(updated);
    localStorage.setItem(STORAGE_KEY_DISCIPLINAS, JSON.stringify(updated));
  };

  const handleExcluirDisciplina = (id: string) => {
    const updated = disciplinas.filter((d) => d.id !== id);
    setDisciplinas(updated);
    localStorage.setItem(STORAGE_KEY_DISCIPLINAS, JSON.stringify(updated));
  };

  // --- CRUD CADASTROS (SUBDISCIPLINAS) ---
  const handleAdicionarSubdisciplina = (novaSub: Subdisciplina) => {
    const updated = [...subdisciplinas, novaSub];
    setSubdisciplinas(updated);
    localStorage.setItem(STORAGE_KEY_SUBDISCIPLINAS, JSON.stringify(updated));
  };

  const handleEditarSubdisciplina = (subEditada: Subdisciplina) => {
    const updated = subdisciplinas.map((s) => (s.id === subEditada.id ? subEditada : s));
    setSubdisciplinas(updated);
    localStorage.setItem(STORAGE_KEY_SUBDISCIPLINAS, JSON.stringify(updated));
  };

  const handleExcluirSubdisciplina = (id: string) => {
    const updated = subdisciplinas.filter((s) => s.id !== id);
    setSubdisciplinas(updated);
    localStorage.setItem(STORAGE_KEY_SUBDISCIPLINAS, JSON.stringify(updated));
  };

  // Pontos da Curva de Desembolso para exportação
  const curvaPontosExport = useMemo(() => {
    return calculateCurvaDesembolso(medicoes, filtroObra || null, filtroFornecedor || null);
  }, [medicoes, filtroObra, filtroFornecedor]);

  // Contagens reativas das abas com base no filtro de obra ativo
  const countOrcamentosTab = useMemo(() => {
    if (!filtroObra) return orcamentosCalculados.length;
    return orcamentosCalculados.filter((o) => o.obra === filtroObra).length;
  }, [orcamentosCalculados, filtroObra]);

  const countContratosTab = useMemo(() => {
    if (!filtroObra) return contratosRecalculados.length;
    return contratosRecalculados.filter((c) => c.obra === filtroObra).length;
  }, [contratosRecalculados, filtroObra]);

  const countMedicoesTab = useMemo(() => {
    if (!filtroObra) return medicoes.length;
    return medicoes.filter((m) => m.obra === filtroObra).length;
  }, [medicoes, filtroObra]);

  const countMedicoesEmAtrasoTab = useMemo(() => {
    const canonFiltro = filtroObra ? getCanonicalObra(filtroObra, obras) : '';
    const list = canonFiltro
      ? medicoes.filter((m) => getCanonicalObra(m.obra, obras) === canonFiltro)
      : medicoes;
    return list.filter((m) => isMedicaoEmAtraso(m, undefined, obras)).length;
  }, [medicoes, filtroObra, obras]);

  // Exportação consolidada para Excel com Dashboard dinâmico, fórmulas e gráficos (.xlsx)
  const handleExportarExcelConsolidado = useCallback(() => {
    exportMultiSheetExcel({
      orcamentos: orcamentosCalculados,
      contratos: contratosRecalculados,
      medicoes,
      curvaPontos: curvaPontosExport,
      obras,
      filtroObra,
      nomeArquivo: `Relatorio_Consolidado_Orcamentos_${filtroObra || 'Geral'}.xlsx`,
    });
  }, [orcamentosCalculados, contratosRecalculados, medicoes, obras, filtroObra, curvaPontosExport]);

  return (
    <div className="flex-1 space-y-6 p-3 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
      {/* 1. CABEÇALHO DO MÓDULO */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-neutral-200 dark:border-brand-surface pb-4">
        <div>
          <span className="px-2.5 py-0.5 rounded-md bg-brand-accent/10 text-brand-accent-hover dark:text-brand-accent-light text-[11px] font-bold tracking-wider uppercase">
            Módulo Financeiro
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-neutral-900 dark:text-white tracking-tight mt-1">
            Orçamentos & Medições
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            Gestão integrada de orçamento base, contratos, aditivos, medições de marco e curva de desembolso.
          </p>
        </div>

        {/* Botões de Ação Rápida */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <Button
            size="sm"
            onClick={() => {
              setContratoParaEditar(null);
              setIsContratoModalOpen(true);
            }}
            className="bg-brand-accent hover:bg-brand-accent-hover text-white text-xs font-bold gap-1.5 h-9 px-3 rounded-xl shadow-xs"
          >
            <Plus className="h-4 w-4" /> Novo Contrato
          </Button>

          <Button
            size="sm"
            onClick={() => {
              setMedicaoParaEditar(null);
              setContratoPreSelecionado(null);
              setIsMedicaoModalOpen(true);
            }}
            variant="outline"
            className="text-xs font-bold gap-1.5 h-9 px-3 rounded-xl border-neutral-200 dark:border-brand-surface hover:bg-neutral-50 dark:hover:bg-brand-surface"
          >
            <Plus className="h-4 w-4 text-brand-accent" /> Nova Medição
          </Button>

          <Button
            size="sm"
            onClick={() => setIsRelatorioPdfOpen(true)}
            className="bg-brand dark:bg-brand-accent hover:bg-brand-surface dark:hover:bg-brand-accent-hover text-white text-xs font-bold gap-1.5 h-9 px-3 rounded-xl shadow-xs"
          >
            <FileText className="h-4 w-4 text-brand-accent-light dark:text-white" /> Relatório PDF
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setIsExportModalOpen(true)}
            className="text-xs font-bold gap-1.5 h-9 px-3 rounded-xl border-neutral-200 dark:border-brand-surface hover:bg-neutral-50 dark:hover:bg-brand-surface"
            title="Exportar planilhas Excel"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Exportar
          </Button>
        </div>
      </div>

      {/* 2. NAVEGAÇÃO ENTRE ABAS */}
      <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 border-b border-neutral-200 dark:border-brand-surface">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
            activeTab === 'dashboard'
              ? 'bg-brand-accent text-white shadow-xs'
              : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-brand-surface'
          }`}
        >
          <LayoutDashboard className="h-4 w-4" />
          Visão Geral & Curva S
        </button>

        <button
          onClick={() => setActiveTab('orcamentos')}
          className={`flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
            activeTab === 'orcamentos'
              ? 'bg-brand-accent text-white shadow-xs'
              : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-brand-surface'
          }`}
        >
          <DollarSign className="h-4 w-4" />
          Orçamento Base ({countOrcamentosTab})
        </button>

        <button
          onClick={() => setActiveTab('contratos')}
          className={`flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
            activeTab === 'contratos'
              ? 'bg-brand-accent text-white shadow-xs'
              : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-brand-surface'
          }`}
        >
          <Briefcase className="h-4 w-4" />
          Contratos ({countContratosTab})
        </button>

        <button
          onClick={() => setActiveTab('medicoes')}
          className={`flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
            activeTab === 'medicoes'
              ? 'bg-brand-accent text-white shadow-xs'
              : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-brand-surface'
          }`}
        >
          <FileCheck className="h-4 w-4" />
          Medições ({countMedicoesTab})
          {countMedicoesEmAtrasoTab > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === 'medicoes'
                  ? 'bg-amber-400 text-neutral-900'
                  : 'bg-amber-500 text-white'
              }`}
              title="Medições em atraso"
            >
              {countMedicoesEmAtrasoTab}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('cadastros')}
          className={`flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
            activeTab === 'cadastros'
              ? 'bg-brand-accent text-white shadow-xs'
              : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-brand-surface'
          }`}
        >
          <Building className="h-4 w-4" />
          Cadastros (Obras, Fornec., Disc.)
        </button>
      </div>

      {/* 3. CONTEÚDO DA ABA ATIVA */}
      {isLoading && orcamentosCalculados.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 space-y-3">
          <RefreshCw className="h-8 w-8 text-brand-accent animate-spin" />
          <p className="text-sm font-semibold text-neutral-500 dark:text-neutral-400">
            Carregando base de orçamentos e contratos do banco de dados...
          </p>
        </div>
      ) : (
        <>
          {activeTab === 'dashboard' && (
            <OrcamentoDashboard
              orcamentos={orcamentosCalculados}
              contratos={contratosRecalculados}
              medicoes={medicoes}
              obras={obras}
              fornecedores={fornecedores}
              filtroObra={filtroObra}
              setFiltroObra={setFiltroObra}
              filtroFornecedor={filtroFornecedor}
              setFiltroFornecedor={setFiltroFornecedor}
              onNavigateTab={(tab) => setActiveTab(tab as any)}
            />
          )}

          {activeTab === 'orcamentos' && (
            <OrcamentoBaseTable
              orcamentos={orcamentosCalculados}
              contratos={contratosRecalculados}
              obras={obras}
              filtroObra={filtroObra}
              setFiltroObra={setFiltroObra}
              onNovoItem={() => {
                setOrcamentoParaEditar(null);
                setIsOrcamentoModalOpen(true);
              }}
              onEditarItem={(item) => {
                setOrcamentoParaEditar(item);
                setIsOrcamentoModalOpen(true);
              }}
              onExcluirItem={handleExcluirOrcamento}
              onMudarStatusItem={handleMudarStatusOrcamento}
              onSalvarItem={handleSalvarOrcamento}
            />
          )}

          {activeTab === 'contratos' && (
            <ContratosTable
              contratos={contratosRecalculados}
              medicoes={medicoes}
              obras={obras}
              fornecedores={fornecedores}
              filtroObra={filtroObra}
              setFiltroObra={setFiltroObra}
              onNovoContrato={() => {
                setContratoParaEditar(null);
                setIsContratoModalOpen(true);
              }}
              onEditarContrato={(c) => {
                setContratoParaEditar(c);
                setIsContratoModalOpen(true);
              }}
              onExcluirContrato={handleExcluirContrato}
              onVerMedicoesContrato={(c) => {
                setSelectedContratoDetail(c);
                setIsDetailModalOpen(true);
              }}
              onNovaMedicaoParaContrato={(c) => {
                setContratoPreSelecionado(c);
                setMedicaoParaEditar(null);
                setIsMedicaoModalOpen(true);
              }}
              onAbrirAditivo={handleAbrirAditivo}
              onAbrirDistrato={handleAbrirDistrato}
            />
          )}

          {activeTab === 'medicoes' && (
            <MedicoesTable
              medicoes={medicoes}
              contratos={contratosRecalculados}
              obras={obras}
              fornecedores={fornecedores}
              filtroObra={filtroObra}
              setFiltroObra={setFiltroObra}
              filtroFornecedor={filtroFornecedor}
              setFiltroFornecedor={setFiltroFornecedor}
              onNovaMedicao={() => {
                setMedicaoParaEditar(null);
                setContratoPreSelecionado(null);
                setIsMedicaoModalOpen(true);
              }}
              onEditarMedicao={(m) => {
                setMedicaoParaEditar(m);
                setIsMedicaoModalOpen(true);
              }}
              onExcluirMedicao={handleExcluirMedicao}
              onMudarStatusMedicao={handleMudarStatusMedicao}
            />
          )}

          {activeTab === 'cadastros' && (
            <CadastrosTab
              obras={obras}
              fornecedores={fornecedores}
              disciplinas={disciplinas}
              subdisciplinas={subdisciplinas}
              orcamentos={orcamentosCalculados}
              contratos={contratosRecalculados}
              medicoes={medicoes}
              onAdicionarObra={handleAdicionarObra}
              onEditarObra={handleEditarObra}
              onExcluirObra={handleExcluirObra}
              onAdicionarFornecedor={handleAdicionarFornecedor}
              onEditarFornecedor={handleEditarFornecedor}
              onExcluirFornecedor={handleExcluirFornecedor}
              onAdicionarDisciplina={handleAdicionarDisciplina}
              onEditarDisciplina={handleEditarDisciplina}
              onExcluirDisciplina={handleExcluirDisciplina}
              onAdicionarSubdisciplina={handleAdicionarSubdisciplina}
              onEditarSubdisciplina={handleEditarSubdisciplina}
              onExcluirSubdisciplina={handleExcluirSubdisciplina}
            />
          )}
        </>
      )}

      {/* 4. MODAIS DO SISTEMA */}
      <ContratoDetailModal
        contrato={selectedContratoDetail}
        medicoes={medicoes}
        orcamentos={orcamentosCalculados}
        obras={obras}
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setSelectedContratoDetail(null);
        }}
        onNovaMedicaoParaContrato={(c) => {
          setContratoPreSelecionado(c);
          setMedicaoParaEditar(null);
          setIsMedicaoModalOpen(true);
        }}
        onEditarMedicao={(m) => {
          setContratoPreSelecionado(null);
          setMedicaoParaEditar(m);
          setIsMedicaoModalOpen(true);
        }}
        onAbrirAditivo={handleAbrirAditivo}
        onAbrirDistrato={handleAbrirDistrato}
        onExcluirAditivo={handleExcluirAditivo}
        onReverterDistrato={handleReverterDistrato}
      />

      <ContratoFormModal
        contratoParaEditar={contratoParaEditar}
        contratos={contratosRecalculados}
        orcamentos={orcamentosCalculados}
        obras={obras}
        fornecedores={fornecedores}
        disciplinas={disciplinas}
        subdisciplinas={subdisciplinas}
        onCriarSubdisciplinas={handleCriarSubdisciplinas}
        isOpen={isContratoModalOpen}
        onClose={() => {
          setIsContratoModalOpen(false);
          setContratoParaEditar(null);
        }}
        onSalvar={handleSalvarContrato}
      />

      <MedicaoFormModal
        key={medicaoParaEditar ? `edit-${medicaoParaEditar.id}` : 'novo-medicao'}
        medicaoParaEditar={medicaoParaEditar}
        contratos={contratosRecalculados}
        contratoPreSelecionado={contratoPreSelecionado}
        isOpen={isMedicaoModalOpen}
        onClose={() => {
          setIsMedicaoModalOpen(false);
          setMedicaoParaEditar(null);
          setContratoPreSelecionado(null);
        }}
        onSalvar={handleSalvarMedicao}
      />

      <OrcamentoFormModal
        itemParaEditar={orcamentoParaEditar}
        obras={obras}
        disciplinas={disciplinas}
        subdisciplinas={subdisciplinas}
        isOpen={isOrcamentoModalOpen}
        onClose={() => {
          setIsOrcamentoModalOpen(false);
          setOrcamentoParaEditar(null);
        }}
        onSalvar={handleSalvarOrcamento}
      />

      <AditivoModal
        contrato={contratoParaAditivo}
        orcamentos={orcamentosCalculados}
        obras={obras}
        disciplinas={disciplinas}
        subdisciplinas={subdisciplinas}
        onCriarSubdisciplinas={handleCriarSubdisciplinas}
        isOpen={isAditivoModalOpen}
        onClose={() => {
          setIsAditivoModalOpen(false);
          setContratoParaAditivo(null);
        }}
        onSalvarAditivo={handleSalvarAditivo}
      />

      <DistratoModal
        contrato={contratoParaDistrato}
        isOpen={isDistratoModalOpen}
        onClose={() => {
          setIsDistratoModalOpen(false);
          setContratoParaDistrato(null);
        }}
        onRegistrarDistrato={handleRegistrarDistrato}
        onReverterDistrato={handleReverterDistrato}
      />

      <ExportModal
        orcamentos={orcamentosCalculados}
        contratos={contratosRecalculados}
        medicoes={medicoes}
        curvaPontos={curvaPontosExport}
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        onAbrirRelatorioPdf={() => setIsRelatorioPdfOpen(true)}
        onExportarExcelConsolidado={handleExportarExcelConsolidado}
        isBackendConnected={isBackendOnline}
      />

      <RelatorioOrcamentoPdfModal
        isOpen={isRelatorioPdfOpen}
        onClose={() => setIsRelatorioPdfOpen(false)}
        orcamentos={orcamentosCalculados}
        contratos={contratosRecalculados}
        medicoes={medicoes}
        curvaPontos={curvaPontosExport}
        obras={obras}
        filtroObra={filtroObra}
        filtroFornecedor={filtroFornecedor}
      />
    </div>
  );
}
