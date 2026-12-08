import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Tokens de sessão da autenticação local: `base64url(payload).base64url(hmac)`.
 * Sem dependências do Next para poder ser usado tanto no proxy quanto em Server Actions.
 */

export const SESSION_COOKIE = 'app_session';

export interface SessionPayload {
  sub: string;
  email: string;
  /** Expiração em segundos desde a época Unix. */
  exp: number;
}

export function getSessionMaxAgeSeconds(): number {
  const days = Number(process.env.AUTH_SESSION_DAYS || 7);
  return Math.max(1, days) * 24 * 60 * 60;
}

function getSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      'AUTH_SECRET ausente ou curto demais (mínimo de 32 caracteres). Gere um com: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'base64url\'))"'
    );
  }
  return secret;
}

function sign(data: string): string {
  return createHmac('sha256', getSecret()).update(data).digest('base64url');
}

export function createSessionToken(user: { id: string; email: string }): string {
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    exp: Math.floor(Date.now() / 1000) + getSessionMaxAgeSeconds(),
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body)}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const [body, signature] = token.split('.');
  if (!body || !signature) return null;
  try {
    const expected = Buffer.from(sign(body));
    const received = Buffer.from(signature);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.sub || typeof payload.exp !== 'number' || payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
