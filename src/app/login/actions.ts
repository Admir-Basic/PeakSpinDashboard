'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE, SESSION_HOURS, authMode, createSession, safeEqual } from '@/lib/session';

/** Samo putanje unutar dashboarda (bez otvorenog preusmjeravanja na tuđe adrese). */
const safeNext = (v: FormDataEntryValue | null) => {
  const s = typeof v === 'string' ? v : '';
  return s.startsWith('/') && !s.startsWith('//') ? s : '/';
};

export async function login(_: string | null, form: FormData): Promise<string | null> {
  if (authMode() === 'locked') return 'locked';
  const password = String(form.get('password') ?? '');
  // malo kašnjenje usporava pogađanje lozinke
  await new Promise((r) => setTimeout(r, 400));
  if (authMode() === 'password' && !safeEqual(password, process.env.DASHBOARD_PASSWORD ?? '')) return 'wrong';
  (await cookies()).set(SESSION_COOKIE, await createSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_HOURS * 3600,
  });
  redirect(safeNext(form.get('next')));
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect('/login');
}
