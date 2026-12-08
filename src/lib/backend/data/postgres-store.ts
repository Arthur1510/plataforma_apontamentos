import 'server-only';
import { Pool, types, type PoolClient } from 'pg';
import {
  assertIdentifier,
  assertTable,
  assertWhere,
  DataError,
  JSON_COLUMNS,
  stripUndefined,
  type Filter,
  type Row,
  type SelectOptions,
  type TableName,
  type TableStore,
} from './types';

// Mantém o formato de retorno igual ao do Supabase (PostgREST):
// DATE como 'YYYY-MM-DD', timestamps como ISO 8601 e NUMERIC/BIGINT como number.
types.setTypeParser(1082, (v) => v); // date
types.setTypeParser(1114, (v) => new Date(`${v}Z`).toISOString()); // timestamp
types.setTypeParser(1184, (v) => new Date(v).toISOString()); // timestamptz
types.setTypeParser(1700, (v) => parseFloat(v)); // numeric
types.setTypeParser(20, (v) => Number(v)); // int8

const globalForPg = globalThis as unknown as { __pgPool?: Pool };

function getPool(): Pool {
  if (!globalForPg.__pgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new DataError('DATABASE_URL não definida para DATA_PROVIDER=postgres.', 'not_configured');
    }
    const sslMode = process.env.DATABASE_SSL;
    globalForPg.__pgPool = new Pool({
      connectionString,
      max: Number(process.env.DATABASE_POOL_MAX || 10),
      ssl: sslMode === 'true' ? { rejectUnauthorized: false } : sslMode === 'strict' ? true : undefined,
    });
  }
  return globalForPg.__pgPool;
}

const q = (name: string) => {
  assertIdentifier(name);
  return `"${name}"`;
};

function toDataError(err: unknown): DataError {
  if (err instanceof DataError) return err;
  const e = err as { message?: string; code?: string };
  const message = e?.message || 'Erro desconhecido no PostgreSQL';
  if (e?.code === '42703') return new DataError(message, 'undefined_column');
  if (e?.code === '23505') return new DataError(message, 'unique_violation');
  return new DataError(message);
}

function encodeValue(table: TableName, col: string, value: unknown): unknown {
  if (value !== null && value !== undefined && JSON_COLUMNS[table]?.includes(col)) {
    return JSON.stringify(value);
  }
  return value;
}

function buildWhere(where: Filter[] = [], params: unknown[]): string {
  if (where.length === 0) return '';
  const parts = where.map((f) => {
    const col = q(f.col);
    switch (f.op) {
      case 'eq':
        params.push(f.value);
        return `${col} = $${params.length}`;
      case 'in':
        if (f.value.length === 0) return 'FALSE';
        params.push(f.value);
        return `${col} = ANY($${params.length})`;
      case 'ieq':
        params.push(f.value);
        return `lower(${col}::text) = lower($${params.length})`;
      case 'isNull':
        return `${col} IS NULL`;
    }
  });
  return ` WHERE ${parts.join(' AND ')}`;
}

export class PostgresStore implements TableStore {
  readonly kind = 'postgres';

  private async withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await getPool().connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw toDataError(err);
    } finally {
      client.release();
    }
  }

  async select<T = Row>(table: TableName, options: SelectOptions = {}): Promise<T[]> {
    assertTable(table);
    const params: unknown[] = [];
    let sql = `SELECT * FROM ${q(table)}${buildWhere(options.where, params)}`;
    if (options.orderBy?.length) {
      sql += ` ORDER BY ${options.orderBy.map((o) => `${q(o.col)} ${o.ascending === false ? 'DESC' : 'ASC'}`).join(', ')}`;
    }
    try {
      const res = await getPool().query(sql, params);
      return res.rows as T[];
    } catch (err) {
      throw toDataError(err);
    }
  }

  private writeRows<T>(table: TableName, rows: Row[], mode: 'insert' | 'upsert'): Promise<T[]> {
    assertTable(table);
    if (rows.length === 0) return Promise.resolve([]);
    return this.withTransaction(async (client) => {
      const out: T[] = [];
      for (const raw of rows) {
        const row = stripUndefined(raw);
        const cols = Object.keys(row);
        if (cols.length === 0) throw new DataError('Registro vazio.');
        const params = cols.map((c) => encodeValue(table, c, row[c]));
        let sql = `INSERT INTO ${q(table)} (${cols.map(q).join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')})`;
        if (mode === 'upsert') {
          const updatable = cols.filter((c) => c !== 'id');
          sql += updatable.length
            ? ` ON CONFLICT ("id") DO UPDATE SET ${updatable.map((c) => `${q(c)} = EXCLUDED.${q(c)}`).join(', ')}`
            : ' ON CONFLICT ("id") DO NOTHING';
        }
        sql += ' RETURNING *';
        const res = await client.query(sql, params);
        out.push(...(res.rows as T[]));
      }
      return out;
    });
  }

  insert<T = Row>(table: TableName, rows: Row[]): Promise<T[]> {
    return this.writeRows<T>(table, rows, 'insert');
  }

  upsert<T = Row>(table: TableName, rows: Row[]): Promise<T[]> {
    return this.writeRows<T>(table, rows, 'upsert');
  }

  async update<T = Row>(table: TableName, patch: Row, where: Filter[]): Promise<T[]> {
    assertTable(table);
    assertWhere(where);
    const row = stripUndefined(patch);
    const cols = Object.keys(row);
    if (cols.length === 0) return this.select<T>(table, { where });
    const params: unknown[] = cols.map((c) => encodeValue(table, c, row[c]));
    const set = cols.map((c, i) => `${q(c)} = $${i + 1}`).join(', ');
    const sql = `UPDATE ${q(table)} SET ${set}${buildWhere(where, params)} RETURNING *`;
    try {
      const res = await getPool().query(sql, params);
      return res.rows as T[];
    } catch (err) {
      throw toDataError(err);
    }
  }

  async delete(table: TableName, where: Filter[]): Promise<void> {
    assertTable(table);
    assertWhere(where);
    const params: unknown[] = [];
    try {
      await getPool().query(`DELETE FROM ${q(table)}${buildWhere(where, params)}`, params);
    } catch (err) {
      throw toDataError(err);
    }
  }
}
