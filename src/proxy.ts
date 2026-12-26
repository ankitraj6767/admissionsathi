import NextAuth from 'next-auth';
import { NextResponse, type NextRequest } from 'next/server';
import { authConfig } from '@/lib/auth/auth.config';
import { safeLoginReturn } from '@/lib/auth/login-return';

/**
 * Edge proxy (the Next.js 16 replacement for the deprecated `middleware` file
 * convention — same placement, same `config.matcher` semantics).
 *
 * Uses the database-free Auth.js config so it can run on the edge runtime.
 * This is coarse route protection only — every Server Action and service
 * re-checks permissions server-side.
 */
const { auth } = NextAuth(authConfig);

const PROTECTED_PREFIXES = ['/admin', '/dashboard'];

export default auth((request) => {
    const { nextUrl } = request;
    const isLoggedIn = Boolean(request.auth?.user);
    const needsAuth = PROTECTED_PREFIXES.some((prefix) => nextUrl.pathname.startsWith(prefix));

    if (needsAuth && !isLoggedIn) {
        const loginUrl = new URL('/login', nextUrl.origin);
        loginUrl.searchParams.set('callbackUrl', safeLoginReturn(`${nextUrl.pathname}${nextUrl.search}`));
        return NextResponse.redirect(loginUrl);
    }

    /*
     * Nothing to do — fall through without constructing a response.
     *
     * Returning `NextResponse.next()` here would make the middleware response
     * the base for the route, which pins the status line to 200 and turns every
     * downstream `notFound()` into a soft 404.
     */
    return undefined;
}) as unknown as (request: NextRequest) => NextResponse | Promise<NextResponse>;

export const config = {
    matcher: [
        '/admin/:path*',
        '/dashboard/:path*',
    ],
};
