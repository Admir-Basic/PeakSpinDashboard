'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ACCESS_COOKIE, ADMIN_TOKEN, BACKEND, REFRESH_COOKIE, authMode, clientIp, cookieOptions, type IssuedTokens } from '@/lib/session';

/** Samo putanje unutar dashboarda (bez otvorenog preusmjeravanja na tuđe adrese). */
const safeNext = (v: FormDataEntryValue | null) => {
  const s = typeof v === 'string' ? v : '';
  return s.startsWith('/') && !s.startsWith('//') ? s : '/';
};

/** Greška prijave → kod za poruku u formi (`login-form.tsx`). */
export async function login(_: string | null, form: FormData): Promise<string | null> {
  if (authMode() === 'open') redirect(safeNext(form.get('next')));
  const login = String(form.get('login') ?? '').trim();
  const password = String(form.get('password') ?? '');
  if (!login || !password) return 'missing';
  const h = await headers();
  let res: Response;
  try {
    res = await fetch(`${BACKEND}/admin/auth/login`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'x-admin-token': ADMIN_TOKEN, 'content-type': 'application/json' },
      body: JSON.stringify({ login, password, ip: clientIp(h), userAgent: h.get('user-agent')?.slice(0, 300) }),
    });
  } catch {
    return 'down';
  }
  if (!res.ok) {
    const e = (await res.json().catch(() => ({}))) as { error?: string };
    return e.error === 'TOO_MANY_TRIES' ? 'many' : e.error === 'DISABLED' ? 'disabled' : res.status === 401 ? 'wrong' : 'down';
  }
  const t = (await res.json()) as IssuedTokens;
  const jar = await cookies();
  jar.set(ACCESS_COOKIE, t.access, cookieOptions(t));
  jar.set(REFRESH_COOKIE, t.refresh, cookieOptions(t));
  redirect(safeNext(form.get('next')));
}

export async function logout() {
  const jar = await cookies();
  const refresh = jar.get(REFRESH_COOKIE)?.value;
  if (refresh)
    await fetch(`${BACKEND}/admin/auth/logout`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'x-admin-token': ADMIN_TOKEN, 'content-type': 'application/json' },
      body: JSON.stringify({ refresh }),
    }).catch(() => undefined);
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
  redirect('/login');
}
