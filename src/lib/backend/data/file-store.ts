import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  assertTable,
  assertWhere,
  CASCADES,
  DataError,
  stripUndefined,
  TABLES,
  UUID_ID_TABLES,
  type Filter,
  type Row,
  type SelectOptions,
  type TableName,
  type TableStore,
} from './types';

/** Restrições UNIQUE do schema relevantes para o armazenamento em arquivo. */
const UNIQUE: Partial<Record<TableName, string[]>> = {
  obras_cad: ['codigo'],
  usuarios: ['email'],
};

type Db = Record<TableName, Row[]>;

const globalForFile = globalThis as unknown as {
  __fileDb?: Promise<Db>;
  __fileDbWrite?: Promise<void>;
};

function dataFilePath(): string {
  return path.resolve(/*turbopackIgnore: true*/ process.env.DATA_FILE_PATH || path.join(process.cwd(), '.data', 'db.json'));
}

async function loadDb(): Promise<Db> {
  const empty = Object.fromEntries(TABLES.map((t) => [t, [] as Row[]])) as Db;
  try {
    const parsed = JSON.parse(await readFile(dataFilePath(), 'utf8')) as Partial<Db>;
    for (const t of TABLES) empty[t] = Array.isArray(parsed[t]) ? parsed[t]! : [];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.error('Falha ao ler o banco em arquivo, iniciando vazio:', err);
    }
  }
  return empty;
}

function getDb(): Promise<Db> {
  if (!globalForFile.__fileDb) globalForFile.__fileDb = loadDb();
  return globalForFile.__fileDb;
}

/** Grava o banco de forma serializada e atômica (arquivo temporário + rename). */
function persist(db: Db): Promise<void> {
  const previous = globalForFile.__fileDbWrite ?? Promise.resolve();
  const next = previous.then(async () => {
    const file = dataFilePath();
    try {
      await mkdir(path.dirname(file), { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      await writeFile(tmp, JSON.stringify(db), 'utf8');
      await rename(tmp, file);
    } catch (err) {
      // Em ambientes somente leitura (ex.: serverless) os dados ficam apenas em memória.
      console.warn('Não foi possível gravar o banco em arquivo; os dados ficarão apenas em memória:', err);
    }
  });
  globalForFile.__fileDbWrite = next;
  return next;
}

function matches(row: Row, where: Filter[] = []): boolean {
  return where.every((f) => {
    const v = row[f.col];
    switch (f.op) {
      case 'eq':
        return v === f.value || (v !== null && v !== undefined && String(v) === String(f.value));
      case 'in':
        return f.value.some((x) => String(x) === String(v));
      case 'ieq':
        return typeof v === 'string' && v.toLowerCase() === f.value.toLowerCase();
      case 'isNull':
        return v === null || v === undefined;
    }
  });
}

function compare(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'pt-BR', { numeric: true });
}

const clone = <T>(v: T): T => structuredClone(v);

export class FileStore implements TableStore {
  readonly kind = 'file';

  async select<T = Row>(table: TableName, options: SelectOptions = {}): Promise<T[]> {
    assertTable(table);
    const db = await getDb();
    const rows = db[table].filter((r) => matches(r, options.where));
    const orderBy = options.orderBy ?? [];
    if (orderBy.length) {
      rows.sort((ra, rb) => {
        for (const o of orderBy) {
          const a = ra[o.col];
          const b = rb[o.col];
          const asc = o.ascending !== false;
          const aNull = a === null || a === undefined;
          const bNull = b === null || b === undefined;
          // Mesmo comportamento padrão do Postgres: NULLS LAST em ASC, NULLS FIRST em DESC.
          if (aNull || bNull) {
            if (aNull && bNull) continue;
            return (aNull ? 1 : -1) * (asc ? 1 : -1);
          }
          const c = compare(a, b);
          if (c !== 0) return asc ? c : -c;
        }
        return 0;
      });
    }
    return clone(rows) as T[];
  }

  private checkUnique(db: Db, table: TableName, row: Row) {
    for (const col of UNIQUE[table] ?? []) {
      if (row[col] === null || row[col] === undefined) continue;
      const clash = db[table].find((r) => r.id !== row.id && r[col] === row[col]);
      if (clash) throw new DataError(`Valor duplicado para ${table}.${col}: ${String(row[col])}`, 'unique_violation');
    }
  }

  private prepareNew(table: TableName, raw: Row): Row {
    const row = stripUndefined(raw);
    if (row.id === undefined || row.id === null || row.id === '') {
      if (!UUID_ID_TABLES.has(table)) throw new DataError(`A tabela ${table} exige um id.`);
      row.id = randomUUID();
    }
    if (!row.created_at) row.created_at = new Date().toISOString();
    return row;
  }

  async insert<T = Row>(table: TableName, rows: Row[]): Promise<T[]> {
    assertTable(table);
    const db = await getDb();
    const prepared = rows.map((r) => this.prepareNew(table, r));
    for (const row of prepared) {
      if (db[table].some((r) => String(r.id) === String(row.id))) {
        throw new DataError(`Registro duplicado em ${table}: ${String(row.id)}`, 'unique_violation');
      }
      this.checkUnique(db, table, row);
    }
    db[table].push(...prepared);
    await persist(db);
    return clone(prepared) as T[];
  }

  async upsert<T = Row>(table: TableName, rows: Row[]): Promise<T[]> {
    assertTable(table);
    const db = await getDb();
    const out: Row[] = [];
    for (const raw of rows) {
      const patch = stripUndefined(raw);
      const idx = patch.id !== undefined ? db[table].findIndex((r) => String(r.id) === String(patch.id)) : -1;
      if (idx >= 0) {
        const merged = { ...db[table][idx], ...patch };
        this.checkUnique(db, table, merged);
        db[table][idx] = merged;
        out.push(merged);
      } else {
        const row = this.prepareNew(table, patch);
        this.checkUnique(db, table, row);
        db[table].push(row);
        out.push(row);
      }
    }
    await persist(db);
    return clone(out) as T[];
  }

  async update<T = Row>(table: TableName, patch: Row, where: Filter[]): Promise<T[]> {
    assertTable(table);
    assertWhere(where);
    const db = await getDb();
    const clean = stripUndefined(patch);
    const out: Row[] = [];
    db[table] = db[table].map((r) => {
      if (!matches(r, where)) return r;
      const merged = { ...r, ...clean };
      this.checkUnique(db, table, merged);
      out.push(merged);
      return merged;
    });
    await persist(db);
    return clone(out) as T[];
  }

  async delete(table: TableName, where: Filter[]): Promise<void> {
    assertTable(table);
    assertWhere(where);
    const db = await getDb();
    this.deleteCascade(db, table, where);
    await persist(db);
  }

  private deleteCascade(db: Db, table: TableName, where: Filter[]) {
    const removed = db[table].filter((r) => matches(r, where));
    if (removed.length === 0) return;
    db[table] = db[table].filter((r) => !matches(r, where));
    for (const child of CASCADES[table] ?? []) {
      const ids = removed.map((r) => String(r.id));
      this.deleteCascade(db, child.table, [{ col: child.fk, op: 'in', value: ids }]);
    }
  }
}
