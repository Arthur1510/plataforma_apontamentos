import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  assertTable,
  assertWhere,
  DataError,
  stripUndefined,
  type Filter,
  type Row,
  type SelectOptions,
  type TableName,
  type TableStore,
} from './types';

interface PgError {
  message: string;
  code?: string;
}

function toDataError(error: PgError): DataError {
  const missingColumn =
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    error.message.includes('does not exist') ||
    error.message.includes('Could not find') ||
    error.message.includes('schema cache');
  if (missingColumn) return new DataError(error.message, 'undefined_column');
  if (error.code === '23505') return new DataError(error.message, 'unique_violation');
  return new DataError(error.message);
}

// O query builder do supabase-js é fortemente tipado por tabela; aqui ele é usado de forma genérica.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyQuery = any;

function applyFilters(query: AnyQuery, where: Filter[] = []): AnyQuery {
  let q = query;
  for (const f of where) {
    switch (f.op) {
      case 'eq':
        q = q.eq(f.col, f.value);
        break;
      case 'in':
        q = q.in(f.col, f.value);
        break;
      case 'ieq':
        // Escapa curingas do ILIKE para obter igualdade sem diferenciar maiúsculas.
        q = q.ilike(f.col, f.value.replace(/[\\%_]/g, (c) => `\\${c}`));
        break;
      case 'isNull':
        q = q.is(f.col, null);
        break;
    }
  }
  return q;
}

export class SupabaseStore implements TableStore {
  readonly kind = 'supabase';

  constructor(private readonly client: SupabaseClient) {}

  async select<T = Row>(table: TableName, options: SelectOptions = {}): Promise<T[]> {
    assertTable(table);
    let q: AnyQuery = this.client.from(table).select('*');
    q = applyFilters(q, options.where);
    for (const o of options.orderBy ?? []) {
      q = q.order(o.col, { ascending: o.ascending ?? true });
    }
    const { data, error } = await q;
    if (error) throw toDataError(error);
    return (data ?? []) as T[];
  }

  async insert<T = Row>(table: TableName, rows: Row[]): Promise<T[]> {
    assertTable(table);
    if (rows.length === 0) return [];
    const { data, error } = await this.client.from(table).insert(rows.map(stripUndefined)).select('*');
    if (error) throw toDataError(error);
    return (data ?? []) as T[];
  }

  async upsert<T = Row>(table: TableName, rows: Row[]): Promise<T[]> {
    assertTable(table);
    if (rows.length === 0) return [];
    const { data, error } = await this.client.from(table).upsert(rows.map(stripUndefined)).select('*');
    if (error) throw toDataError(error);
    return (data ?? []) as T[];
  }

  async update<T = Row>(table: TableName, patch: Row, where: Filter[]): Promise<T[]> {
    assertTable(table);
    assertWhere(where);
    const q = applyFilters(this.client.from(table).update(stripUndefined(patch)), where);
    const { data, error } = await q.select('*');
    if (error) throw toDataError(error);
    return (data ?? []) as T[];
  }

  async delete(table: TableName, where: Filter[]): Promise<void> {
    assertTable(table);
    assertWhere(where);
    const { error } = await applyFilters(this.client.from(table).delete(), where);
    if (error) throw toDataError(error);
  }
}
