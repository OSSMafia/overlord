import { NextResponse, type NextRequest } from 'next/server';
import { e2eBypassEnabled } from '@/lib/e2e';

/**
 * Next.js 16 proxy (the successor to middleware.ts). Edge-safe front-line gate:
 * redirect unauthenticated requests for app routes to /login. This is an
 * optimization only — the real authorization (allowlist + RBAC) is enforced in
 * server components/actions via getCurrentUser/requireCapability, which can hit
 * the DB. Keep this file free of Node-only imports (no DB, no auth.ts).
 */
const PUBLIC_PATHS = ['/login', '/api/auth', '/api/health'];

function hasSessionCookie(req: NextRequest): boolean {
  return req.cookies.getAll().some((c) => c.name.endsWith('authjs.session-token'));
}

export function proxy(req: NextRequest) {
  if (process.env.E2E_BYPASS_AUTH === '1') return NextResponse.next();

  const { pathname } = req.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) return NextResponse.next();

  if (!hasSessionCookie(req)) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Run on everything except Next internals and static assets.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
