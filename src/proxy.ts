import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getSupabaseAnonKey, getSupabaseUrl, resolveBackendConfig } from '@/lib/backend/resolve';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/backend/auth/session-token';

const PUBLIC_ROUTES = ['/login'];

/**
 * Identifica o usuário da requisição. Para o Supabase, também renova a sessão
 * gravando os cookies atualizados na resposta.
 */
async function resolveUser(request: NextRequest): Promise<{ authenticated: boolean; response: NextResponse }> {
  let response = NextResponse.next({ request });
  const { auth } = resolveBackendConfig(process.env);

  if (auth === 'none') return { authenticated: true, response };

  if (auth === 'local') {
    try {
      return { authenticated: Boolean(verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)), response };
    } catch (err) {
      console.error('Falha ao validar a sessão local:', err);
      return { authenticated: false, response };
    }
  }

  const supabase = createServerClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { authenticated: Boolean(user), response };
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  try {
    const { authenticated, response } = await resolveUser(request);

    // Rotas de API fazem a própria verificação (requireUser) e respondem 401 em vez de redirecionar.
    if (pathname.startsWith('/api')) return response;

    const isPublic = PUBLIC_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));

    if (!authenticated && !isPublic) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.search = '';
      return NextResponse.redirect(url);
    }

    if (authenticated && pathname === '/login') {
      const url = request.nextUrl.clone();
      url.pathname = '/dashboard';
      url.search = '';
      return NextResponse.redirect(url);
    }

    return response;
  } catch (error) {
    console.error('Erro de autenticação no proxy:', error);
    if (pathname === '/login' || pathname.startsWith('/api')) return NextResponse.next({ request });
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }
}

export const config = {
  matcher: [
    // Ignora assets estáticos (qualquer caminho terminado em extensão de arquivo).
    '/((?!_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)',
  ],
};
