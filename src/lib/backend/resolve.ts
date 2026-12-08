/**
 * Resolução dos provedores de backend a partir das variáveis de ambiente.
 *
 * Este arquivo não tem dependências e não usa aliases de import, pois também é
 * lido pelo next.config.ts para expor ao navegador quais provedores estão ativos.
 */

export type DataProviderKind = 'supabase' | 'postgres' | 'file';
export type AuthProviderKind = 'supabase' | 'local' | 'none';
export type StorageProviderKind = 'supabase' | 's3' | 'local';

export interface BackendConfig {
  data: DataProviderKind;
  auth: AuthProviderKind;
  storage: StorageProviderKind;
}

type Env = Record<string, string | undefined>;

export function getSupabaseUrl(env: Env = process.env): string {
  const raw = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '';
  return raw.replace(/\/rest\/v1\/?$/, '').replace(/\/$/, '');
}

export function getSupabaseAnonKey(env: Env = process.env): string {
  return env.SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
}

export function hasSupabaseCredentials(env: Env = process.env): boolean {
  const url = getSupabaseUrl(env);
  const key = getSupabaseAnonKey(env);
  return Boolean(
    url &&
      key &&
      !url.includes('your-supabase-url') &&
      !url.includes('sua-url') &&
      key !== 'your-anon-key'
  );
}

function pick<T extends string>(value: string | undefined, allowed: readonly T[], name: string): T | undefined {
  if (!value) return undefined;
  const normalized = value.trim().toLowerCase() as T;
  if (!allowed.includes(normalized)) {
    throw new Error(`${name}="${value}" é inválido. Valores aceitos: ${allowed.join(', ')}.`);
  }
  return normalized;
}

export function resolveBackendConfig(env: Env = process.env): BackendConfig {
  const forceDemo = env.NEXT_PUBLIC_USE_MOCK_DATA === 'true';

  const data =
    pick(env.DATA_PROVIDER, ['supabase', 'postgres', 'file'] as const, 'DATA_PROVIDER') ??
    (forceDemo ? 'file' : hasSupabaseCredentials(env) ? 'supabase' : env.DATABASE_URL ? 'postgres' : 'file');

  const auth =
    pick(env.AUTH_PROVIDER, ['supabase', 'local', 'none'] as const, 'AUTH_PROVIDER') ??
    (forceDemo ? 'none' : data === 'supabase' ? 'supabase' : data === 'postgres' ? 'local' : 'none');

  const storage =
    pick(env.STORAGE_PROVIDER, ['supabase', 's3', 'local'] as const, 'STORAGE_PROVIDER') ??
    (data === 'supabase' ? 'supabase' : env.S3_BUCKET ? 's3' : 'local');

  return { data, auth, storage };
}
