import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, verifySession } from '@/lib/session';

/** Bez važeće sesije sve stranice (i server akcije) vode na /login. */
export async function proxy(req: NextRequest) {
  if (await verifySession(req.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  if (req.method !== 'GET') return new NextResponse('Unauthorized', { status: 401 });
  const url = new URL('/login', req.url);
  const next = req.nextUrl.pathname + req.nextUrl.search;
  if (next !== '/') url.searchParams.set('next', next);
  return NextResponse.redirect(url);
}

export const config = {
  // sve osim /login, Next statike i ikonica
  matcher: ['/((?!login|_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|logo.svg).*)'],
};
