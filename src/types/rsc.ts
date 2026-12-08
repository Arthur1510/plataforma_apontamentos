export type StatusConflitoRsc =
  | 'Aguardando Solução'
  | 'Solução Proposta por Construtora'
  | 'Solução Proposta por Projetista'
  | 'Solução Proposta por Cliente'
  | 'Solução Aguardando Aprovação'
  | 'Solução Aprovada'
  | 'Encerrado';

export const STATUS_RSC_OPCOES: StatusConflitoRsc[] = [
  'Aguardando Solução',
  'Solução Proposta por Construtora',
  'Solução Proposta por Projetista',
  'Solução Proposta por Cliente',
  'Solução Aguardando Aprovação',
  'Solução Aprovada',
  'Encerrado',
];

export type TipoConflitoRsc =
  | 'Conflito Normativo'
  | 'Análise Crítica Inicial'
  | 'Interferência Geométrica'
  | 'Inconsistência Técnica'
  | 'Definição de Produto'
  | 'Informação'
  | 'Conflito Físico'
  | 'Conflito Funcional';

export const TIPOS_CONFLITO_RSC_OPCOES: TipoConflitoRsc[] = [
  'Conflito Normativo',
  'Análise Crítica Inicial',
  'Interferência Geométrica',
  'Inconsistência Técnica',
  'Definição de Produto',
  'Informação',
  'Conflito Físico',
  'Conflito Funcional',
];

export type PrioridadeRsc = 'Baixa' | 'Normal' | 'Alta' | 'Urgente';

export interface ConflitoRsc {
  id: string;
  projeto_id?: string | null;
  codigo_conflito: number; // Ex: 1, 2, 3, 4
  status_rsc: StatusConflitoRsc;
  prioridade: PrioridadeRsc;
  tipo_conflito: string; // Ex: 'Conflito Normativo', 'Análise Crítica Inicial'
  disciplina_principal: string; // Ex: 'ARQUITETURA LEGAL'
  disciplinas_envolvidas: string[]; // Ex: ['INCÊNDIO']
  edificacao: string; // Ex: 'TORRE'
  pavimentos: string[]; // Ex: ['ÁTICO', 'TÉRREO', '1º PAV - LAZER E VAGAS']
  local_edificacao?: string | null; // Ex: 'ESCADA EMERGÊNCIA'
  localizacao?: string | null; // Ex: 'ÁTRIO', 'FACHADA', 'ESCADA DE EMERGÊNCIA'
  descricao: string;
  solucao?: string | null;
  url_imagem?: string | null;
  imagens?: string[] | null;
  tempImageFile?: File | null;
  data_criacao_rsc?: string | null; // Formato YYYY-MM-DD ou DD/MM/YYYY
  data_ultima_alteracao?: string | null;
  numero_relatorio?: string | null; // Ex: 'RSC_47'
  created_at: string;
  projetos?: { nome: string; pavimentos?: string[] | null } | null;
}

export type NovoConflitoRsc = Omit<ConflitoRsc, 'id' | 'created_at' | 'projetos'>;

export interface RelatorioRscMetadata {
  empresa: string; // 'Relatório RSC'
  cliente: string; // ex.: 'NOME CONSTRUTORA'
  empreendimento: string; // ex.: 'RESIDENCIAL EXEMPLO'
  data_relatorio: string; // '16/08/2026'
  total_conflitos: number;
  filtros_aplicados?: string;
  conflitos: ConflitoRsc[];
}

export const STATUS_RSC_COLORS: Record<StatusConflitoRsc, { bg: string; text: string; border: string; barColor: string }> = {
  'Aguardando Solução': {
    bg: 'bg-amber-500/10 dark:bg-amber-500/20',
    text: 'text-amber-700 dark:text-amber-400',
    border: 'border-amber-500/30',
    barColor: '#f59e0b',
  },
  'Solução Proposta por Construtora': {
    bg: 'bg-neutral-500/10 dark:bg-neutral-500/20',
    text: 'text-neutral-700 dark:text-neutral-400',
    border: 'border-neutral-500/30',
    barColor: '#4A4A4A',
  },
  'Solução Proposta por Projetista': {
    bg: 'bg-neutral-500/10 dark:bg-neutral-500/20',
    text: 'text-neutral-700 dark:text-neutral-400',
    border: 'border-neutral-500/30',
    barColor: '#6B6B6B',
  },
  'Solução Proposta por Cliente': {
    bg: 'bg-neutral-500/10 dark:bg-neutral-500/20',
    text: 'text-brand-accent-hover dark:text-brand-accent-light',
    border: 'border-brand-accent/30',
    barColor: '#C4C4C4',
  },
  'Solução Aguardando Aprovação': {
    bg: 'bg-neutral-500/10 dark:bg-neutral-500/20',
    text: 'text-neutral-700 dark:text-neutral-400',
    border: 'border-neutral-500/30',
    barColor: '#A8A8A8',
  },
  'Solução Aprovada': {
    bg: 'bg-neutral-500/10 dark:bg-neutral-500/20',
    text: 'text-neutral-700 dark:text-neutral-400',
    border: 'border-neutral-500/30',
    barColor: '#262626',
  },
  'Encerrado': {
    bg: 'bg-emerald-500/10 dark:bg-emerald-500/20',
    text: 'text-emerald-700 dark:text-emerald-400',
    border: 'border-emerald-500/30',
    barColor: '#10B981',
  },
};
