/**
 * Prijava u dashboard: jedna lozinka iz okruženja (DASHBOARD_PASSWORD) i potpisan kolačić.
 * Kolačić = `istek.potpis`, potpis je HMAC-SHA256 (Web Crypto, radi i u proxyju).
 *
 * - Bez DASHBOARD_PASSWORD u razvoju (next dev) dashboard je otvoren, kao prije.
 * - U produkciji bez DASHBOARD_PASSWORD sve je zaključano (ne može se ući).
 */
export const SESSION_COOKIE = 'ps_dash';
export const SESSION_HOURS = 12;

export const authMode = (): 'open' | 'password' | 'locked' =>
  process.env.DASHBOARD_PASSWORD ? 'password' : process.env.NODE_ENV === 'production' ? 'locked' : 'open';

/** Ključ za potpis: DASHBOARD_SECRET, ili izveden iz lozinke (promjena lozinke poništi sesije). */
const secret = () => process.env.DASHBOARD_SECRET ?? `peakspin-dash:${process.env.DASHBOARD_PASSWORD ?? ''}`;

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return Buffer.from(sig).toString('base64url');
}

/** Poređenje bez curenja vremena. */
export function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export async function createSession(now = Date.now()): Promise<string> {
  const exp = String(now + SESSION_HOURS * 3600_000);
  return `${exp}.${await hmac(exp)}`;
}

export async function verifySession(value: string | undefined, now = Date.now()): Promise<boolean> {
  const mode = authMode();
  if (mode === 'open') return true;
  if (mode === 'locked' || !value) return false;
  const [exp, sig] = value.split('.');
  if (!exp || !sig || Number(exp) < now) return false;
  return safeEqual(sig, await hmac(exp));
}
