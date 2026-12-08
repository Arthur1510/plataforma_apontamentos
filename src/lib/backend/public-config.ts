import type { AuthProviderKind, DataProviderKind, StorageProviderKind } from './resolve';

/**
 * Provedores ativos, visíveis no navegador.
 * Os valores são resolvidos no build pelo next.config.ts (veja resolveBackendConfig).
 */
export const publicBackend = {
  data: (process.env.NEXT_PUBLIC_DATA_PROVIDER || 'file') as DataProviderKind,
  auth: (process.env.NEXT_PUBLIC_AUTH_PROVIDER || 'none') as AuthProviderKind,
  storage: (process.env.NEXT_PUBLIC_STORAGE_PROVIDER || 'local') as StorageProviderKind,
};

export const DATA_PROVIDER_LABEL: Record<DataProviderKind, string> = {
  supabase: 'Supabase',
  postgres: 'PostgreSQL',
  file: 'Arquivo local',
};
