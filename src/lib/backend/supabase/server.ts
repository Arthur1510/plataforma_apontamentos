import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { getSupabaseAnonKey, getSupabaseUrl, hasSupabaseCredentials } from '../resolve';

function assertConfigured() {
  if (!hasSupabaseCredentials()) {
    throw new Error(
      'Supabase não configurado. Defina SUPABASE_URL e SUPABASE_ANON_KEY (ou as equivalentes NEXT_PUBLIC_*).'
    );
  }
}

/** Cliente vinculado à sessão do usuário (cookies), sujeito às políticas RLS de `authenticated`. */
export async function createSupabaseSessionClient(): Promise<SupabaseClient> {
  assertConfigured();
  const cookieStore = await cookies();
  return createServerClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Chamado durante a renderização de um Server Component: cookies são somente leitura.
          // O proxy.ts se encarrega de renovar a sessão.
        }
      },
    },
  });
}

let adminClient: SupabaseClient | null = null;

/** Cliente com a chave service_role (somente servidor). Ignora RLS. */
function getSupabaseAdminClient(): SupabaseClient | null {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return null;
  assertConfigured();
  if (!adminClient) {
    adminClient = createClient(getSupabaseUrl(), serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}

/**
 * Cliente usado para dados e storage: a service_role quando configurada
 * (necessária se a autenticação não for o Supabase), senão a sessão do usuário.
 */
export async function getSupabaseDataClient(): Promise<SupabaseClient> {
  return getSupabaseAdminClient() ?? (await createSupabaseSessionClient());
}
