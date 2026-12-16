import { NextResponse, type NextRequest } from 'next/server';
import { ACCESS_COOKIE, REFRESH_COOKIE, clientIp, cookieOptions, readAccess, refreshTokens } from '@/lib/session';

/**
 * Bez važeće prijave sve stranice (i server akcije) vode na /login. Kad je access token istekao a refresh postoji,
 * proxy uzme novi par, upiše kolačiće u odgovor i u sam zahtjev (stranica i server akcije odmah vide novi access).
 */
export async function proxy(req: NextRequest) {
  if (await readAccess(req.cookies.get(ACCESS_COOKIE)?.value)) return NextResponse.next();

  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  const tokens = refresh ? await refreshTokens(refresh, clientIp(req.headers)) : null;
  if (tokens) {
    req.cookies.set(ACCESS_COOKIE, tokens.access);
    req.cookies.set(REFRESH_COOKIE, tokens.refresh);
    const headers = new Headers(req.headers);
    headers.set('cookie', req.cookies.toString());
    const res = NextResponse.next({ request: { headers } });
    res.cookies.set(ACCESS_COOKIE, tokens.access, cookieOptions(tokens));
    res.cookies.set(REFRESH_COOKIE, tokens.refresh, cookieOptions(tokens));
    return res;
  }

  const res =
    req.method !== 'GET'
      ? new NextResponse('Unauthorized', { status: 401 })
      : (() => {
          const url = new URL('/login', req.url);
          const next = req.nextUrl.pathname + req.nextUrl.search;
          if (next !== '/') url.searchParams.set('next', next);
          return NextResponse.redirect(url);
        })();
  if (refresh) res.cookies.delete(REFRESH_COOKIE);
  res.cookies.delete(ACCESS_COOKIE);
  return res;
}

export const config = {
  // sve osim /login, Next statike, ikonica i oznake verzije (provjera nove verzije radi i na prijavi)
  matcher: ['/((?!login|_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|logo.svg|version.json).*)'],
};
