import 'server-only';
import { getBackendConfig } from '../config';
import { getSupabaseDataClient } from '../supabase/server';
import { FileStore } from './file-store';
import { PostgresStore } from './postgres-store';
import { SupabaseStore } from './supabase-store';
import { DataError, type TableStore } from './types';

let postgres: PostgresStore | null = null;
let file: FileStore | null = null;

/** Retorna o armazenamento de dados configurado em DATA_PROVIDER. */
export async function getStore(): Promise<TableStore> {
  const config = getBackendConfig();
  switch (config.data) {
    case 'supabase':
      if (config.auth !== 'supabase' && !process.env.SUPABASE_SERVICE_ROLE_KEY) {
        throw new DataError(
          'DATA_PROVIDER=supabase com AUTH_PROVIDER diferente de supabase exige SUPABASE_SERVICE_ROLE_KEY (somente no servidor).',
          'not_configured'
        );
      }
      // O cliente depende dos cookies da requisição, então é criado a cada chamada.
      return new SupabaseStore(await getSupabaseDataClient());
    case 'postgres':
      return (postgres ??= new PostgresStore());
    case 'file':
      return (file ??= new FileStore());
  }
}

export { DataError };
export type { TableStore, Filter, Row } from './types';
