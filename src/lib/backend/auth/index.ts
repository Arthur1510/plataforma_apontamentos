import 'server-only';
import { cookies } from 'next/headers';
import { getBackendConfig } from '../config';
import { getStore } from '../data';
import { createSupabaseSessionClient } from '../supabase/server';
import { hashPassword, verifyPassword } from './password';
import {
  createSessionToken,
  getSessionMaxAgeSeconds,
  SESSION_COOKIE,
  verifySessionToken,
} from './session-token';

export interface AuthUser {
  id: string;
  email: string;
}

export type AuthResult =
  | { ok: true; needsEmailConfirmation?: boolean }
  | { ok: false; error: string };

const DEMO_USER: AuthUser = { id: 'demo', email: 'demo@local' };
const INVALID_CREDENTIALS = 'E-mail ou senha incorretos. Por favor, verifique suas credenciais.';
const MIN_PASSWORD_LENGTH = 8;

interface UsuarioRow {
  id: string;
  email: string;
  password_hash: string;
}

const normalizeEmail = (email: string) => email.trim().toLowerCase();

// Hash fixo usado para equalizar o tempo de resposta quando o e-mail não existe.
let dummyHash: Promise<string> | null = null;

async function setLocalSession(user: AuthUser) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, createSessionToken(user), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: getSessionMaxAgeSeconds(),
  });
}

/** Usuário da requisição atual, ou null se não autenticado. */
export async function getCurrentUser(): Promise<AuthUser | null> {
  switch (getBackendConfig().auth) {
    case 'none':
      return DEMO_USER;
    case 'local': {
      const cookieStore = await cookies();
      try {
        const payload = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
        return payload ? { id: payload.sub, email: payload.email } : null;
      } catch (err) {
        console.error(err);
        return null;
      }
    }
    case 'supabase': {
      const supabase = await createSupabaseSessionClient();
      const { data } = await supabase.auth.getUser();
      return data.user ? { id: data.user.id, email: data.user.email ?? '' } : null;
    }
  }
}

export class UnauthorizedError extends Error {
  constructor() {
    super('Sessão expirada ou usuário não autenticado. Faça login novamente.');
    this.name = 'UnauthorizedError';
  }
}

/** Garante que há um usuário autenticado. Use no início de toda Server Action e rota de API. */
export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthorizedError();
  return user;
}

export async function signIn(emailRaw: string, password: string): Promise<AuthResult> {
  const email = normalizeEmail(emailRaw);
  if (!email || !password) return { ok: false, error: 'Por favor, preencha o e-mail e a senha.' };

  switch (getBackendConfig().auth) {
    case 'none':
      return { ok: true };
    case 'supabase': {
      const supabase = await createSupabaseSessionClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        return {
          ok: false,
          error: error.message === 'Invalid login credentials' ? INVALID_CREDENTIALS : error.message,
        };
      }
      return { ok: true };
    }
    case 'local': {
      const store = await getStore();
      const [user] = await store.select<UsuarioRow>('usuarios', {
        where: [{ col: 'email', op: 'eq', value: email }],
      });
      if (!user) {
        dummyHash ??= hashPassword('senha-inexistente');
        await verifyPassword(password, await dummyHash);
        return { ok: false, error: INVALID_CREDENTIALS };
      }
      if (!(await verifyPassword(password, user.password_hash))) {
        return { ok: false, error: INVALID_CREDENTIALS };
      }
      await setLocalSession({ id: user.id, email: user.email });
      return { ok: true };
    }
  }
}

export async function signUp(emailRaw: string, password: string): Promise<AuthResult> {
  const email = normalizeEmail(emailRaw);
  if (!email || !password) return { ok: false, error: 'Informe o e-mail e a senha para criar sua conta.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'E-mail inválido.' };
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, error: `A senha precisa ter no mínimo ${MIN_PASSWORD_LENGTH} caracteres.` };
  }

  switch (getBackendConfig().auth) {
    case 'none':
      return { ok: true };
    case 'supabase': {
      const supabase = await createSupabaseSessionClient();
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) return { ok: false, error: error.message };
      return { ok: true, needsEmailConfirmation: !data.session };
    }
    case 'local': {
      const store = await getStore();
      // Cadastro aberto apenas se AUTH_ALLOW_SIGNUP=true ou para criar o primeiro usuário da instalação.
      if (process.env.AUTH_ALLOW_SIGNUP !== 'true') {
        const existing = await store.select<UsuarioRow>('usuarios');
        if (existing.length > 0) {
          return { ok: false, error: 'O cadastro de novas contas está desativado. Peça acesso ao administrador.' };
        }
      }
      try {
        const [created] = await store.insert<UsuarioRow>('usuarios', [
          { email, password_hash: await hashPassword(password) },
        ]);
        await setLocalSession({ id: created.id, email: created.email });
        return { ok: true };
      } catch (err) {
        const code = (err as { code?: string }).code;
        if (code === 'unique_violation') return { ok: false, error: 'Já existe uma conta com este e-mail.' };
        throw err;
      }
    }
  }
}

export async function signOut(): Promise<void> {
  switch (getBackendConfig().auth) {
    case 'none':
      return;
    case 'local': {
      const cookieStore = await cookies();
      cookieStore.delete(SESSION_COOKIE);
      return;
    }
    case 'supabase': {
      const supabase = await createSupabaseSessionClient();
      await supabase.auth.signOut();
      return;
    }
  }
}
