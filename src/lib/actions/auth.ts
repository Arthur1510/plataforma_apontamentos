'use server';

import * as auth from '@/lib/backend/auth';

export async function signInAction(email: string, password: string) {
  try {
    return await auth.signIn(String(email ?? ''), String(password ?? ''));
  } catch (err) {
    console.error('Erro no login:', err);
    return { ok: false as const, error: err instanceof Error ? err.message : 'Falha ao autenticar.' };
  }
}

export async function signUpAction(email: string, password: string) {
  try {
    return await auth.signUp(String(email ?? ''), String(password ?? ''));
  } catch (err) {
    console.error('Erro no cadastro:', err);
    return { ok: false as const, error: err instanceof Error ? err.message : 'Falha ao criar conta.' };
  }
}

export async function signOutAction() {
  await auth.signOut();
}

export async function getCurrentUserAction(): Promise<{ email: string } | null> {
  try {
    const user = await auth.getCurrentUser();
    return user ? { email: user.email } : null;
  } catch {
    return null;
  }
}
