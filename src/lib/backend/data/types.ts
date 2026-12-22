export type Row = Record<string, unknown>;

export type Filter =
  | { col: string; op: 'eq'; value: string | number | boolean }
  | { col: string; op: 'in'; value: (string | number)[] }
  /** Comparação sem diferenciar maiúsculas/minúsculas (sem curingas). */
  | { col: string; op: 'ieq'; value: string }
  | { col: string; op: 'isNull' };

export interface OrderBy {
  col: string;
  ascending?: boolean;
}

export interface SelectOptions {
  where?: Filter[];
  orderBy?: OrderBy[];
}

/**
 * Contrato mínimo de acesso a dados usado pelos repositórios.
 * Cada provedor (Supabase, PostgreSQL, arquivo local) implementa esta interface.
 */
export interface TableStore {
  readonly kind: string;
  select<T = Row>(table: TableName, options?: SelectOptions): Promise<T[]>;
  insert<T = Row>(table: TableName, rows: Row[]): Promise<T[]>;
  /** Insere ou atualiza pela chave primária `id`. */
  upsert<T = Row>(table: TableName, rows: Row[]): Promise<T[]>;
  update<T = Row>(table: TableName, patch: Row, where: Filter[]): Promise<T[]>;
  delete(table: TableName, where: Filter[]): Promise<void>;
}

export type DataErrorCode = 'undefined_column' | 'unique_violation' | 'not_configured' | 'unknown';

export class DataError extends Error {
  constructor(
    message: string,
    public readonly code: DataErrorCode = 'unknown'
  ) {
    super(message);
    this.name = 'DataError';
  }
}

export const TABLES = [
  'projetos',
  'apontamentos',
  'apontamentos_rsc',
  'obras_cad',
  'fornecedores_cad',
  'orcamentos_base',
  'contratos_obras',
  'medicoes_contratos',
  'disciplinas_cad',
  'subdisciplinas_cad',
  'usuarios',
] as const;

export type TableName = (typeof TABLES)[number];

/** Tabelas cujo `id` é UUID gerado pelo banco quando não informado. */
export const UUID_ID_TABLES: ReadonlySet<TableName> = new Set([
  'projetos',
  'apontamentos',
  'apontamentos_rsc',
  'usuarios',
]);

/** Colunas JSON (não arrays Postgres), que precisam de serialização explícita no driver pg. */
export const JSON_COLUMNS: Partial<Record<TableName, readonly string[]>> = {
  contratos_obras: ['aditivos', 'distrato', 'apropriacoes'],
  medicoes_contratos: ['apropriacao', 'distribuicao'],
};

/** Exclusões em cascata (espelham as FOREIGN KEY ... ON DELETE CASCADE do schema). */
export const CASCADES: Partial<Record<TableName, { table: TableName; fk: string }[]>> = {
  projetos: [
    { table: 'apontamentos', fk: 'projeto_id' },
    { table: 'apontamentos_rsc', fk: 'projeto_id' },
  ],
  contratos_obras: [{ table: 'medicoes_contratos', fk: 'contrato_id' }],
};

const IDENTIFIER = /^[a-z_][a-z0-9_]*$/;

export function assertTable(table: string): asserts table is TableName {
  if (!(TABLES as readonly string[]).includes(table)) {
    throw new DataError(`Tabela não permitida: ${table}`);
  }
}

export function assertIdentifier(name: string): void {
  if (!IDENTIFIER.test(name)) {
    throw new DataError(`Nome de coluna inválido: ${name}`, 'undefined_column');
  }
}

export function assertWhere(where: Filter[]): void {
  if (!where || where.length === 0) {
    throw new DataError('Operações de update/delete exigem ao menos um filtro.');
  }
}

/**
 * Remove chaves com valor `undefined` (o Supabase e o pg tratam de formas diferentes)
 * e valida os nomes de coluna, para que todos os provedores aceitem as mesmas entradas.
 */
export function stripUndefined(row: Row): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) {
    assertIdentifier(k);
    if (v !== undefined) out[k] = v;
  }
  return out;
}
