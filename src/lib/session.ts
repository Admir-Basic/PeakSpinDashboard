/**
 * Prijava u dashboard sa admin nalozima (2026-12-15). Nalozi, lozinke i sesije su u backendu (`backend/src/admin-auth.ts`).
 *
 * - Access token (15 min) i refresh token (rotira se, 7 dana, sesija najviše 30 dana) su u httpOnly kolačićima.
 * - Access token potpisuje backend HMAC ključem izvedenim iz ADMIN_TOKEN, pa ga dashboard (proxy, server akcije)
 *   provjeri bez poziva serveru; svaki poziv admin API-ja ga ipak šalje (`Bearer`), a backend provjeri sesiju i nalog.
 * - Kad access istekne, proxy sam zamijeni refresh za novi par (`refreshTokens`).
 * - Razvoj bez `DASHBOARD_PASSWORD` i bez `DASHBOARD_ACCOUNTS=1`: dashboard je otvoren, kao prije (backend tada ne traži
 *   prijavu). U produkciji uvijek nalozi.
 */
export const ACCESS_COOKIE = 'ps_access';
export const REFRESH_COOKIE = 'ps_refresh';

export type AdminRole = 'owner' | 'admin';
export interface AccessPayload {
  sid: string;
  uid: string;
  u: string;
  r: AdminRole;
  exp: number;
}

export const authMode = (): 'open' | 'accounts' =>
  process.env.NODE_ENV === 'production' || process.env.DASHBOARD_PASSWORD || process.env.DASHBOARD_ACCOUNTS === '1' ? 'accounts' : 'open';

export const BACKEND = process.env.GAME_SERVER_HTTP ?? 'http://127.0.0.1:2568';
export const ADMIN_TOKEN = process.env.ADMIN_TOKEN ?? 'dev-admin';

/** U razvoju bez naloga: "prijavljen" kao lokalni vlasnik. */
export const OPEN_SESSION: AccessPayload = { sid: 'dev', uid: 'dev', u: 'razvoj', r: 'owner', exp: Number.MAX_SAFE_INTEGER };

const enc = new TextEncoder();

/** Poređenje bez curenja vremena. */
export function safeEqual(a: string, b: string): boolean {
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

async function hmac(data: string): Promise<string> {
  // isti ključ kao `accessKey` u backendu
  const key = await crypto.subtle.importKey('raw', enc.encode(`peakspin-admin-access:${ADMIN_TOKEN}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Buffer.from(await crypto.subtle.sign('HMAC', key, enc.encode(data))).toString('base64url');
}

/** Važeći access token → podaci (ko, uloga, sesija); inače null. */
export async function readAccess(token: string | undefined, now = Date.now()): Promise<AccessPayload | null> {
  if (authMode() === 'open') return OPEN_SESSION;
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig || !safeEqual(sig, await hmac(body))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString()) as AccessPayload;
    return typeof p.exp === 'number' && p.exp > now ? p : null;
  } catch {
    return null;
  }
}

export interface IssuedTokens {
  access: string;
  refresh: string;
  accessExpiresAt: number;
  refreshExpiresAt: number;
}

/** Opcije kolačića: oba traju koliko refresh (access u sebi nosi svoj kraći rok). */
export function cookieOptions(t: IssuedTokens) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    expires: new Date(t.refreshExpiresAt),
  };
}

/** Refresh token → novi par (null kad je prijava istekla, sesija odjavljena ili nalog ugašen). */
export async function refreshTokens(refresh: string, ip?: string): Promise<IssuedTokens | null> {
  try {
    const res = await fetch(`${BACKEND}/admin/auth/refresh`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'x-admin-token': ADMIN_TOKEN, 'content-type': 'application/json' },
      body: JSON.stringify({ refresh, ip }),
    });
    return res.ok ? ((await res.json()) as IssuedTokens) : null;
  } catch {
    return null;
  }
}

/** IP admina iz zaglavlja proxyja (Caddy postavlja X-Forwarded-For). */
export const clientIp = (h: { get(name: string): string | null }) => h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || undefined;
