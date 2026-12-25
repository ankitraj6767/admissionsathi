import type { NextRequest } from 'next/server';
import { hasSessionCookie } from '@/lib/auth/session-cookie';

/**
 * Auth.js v5 catch-all handler.
 *
 * Serves sign-in / sign-out / session / CSRF and every OAuth callback.
 * Runs on the Node.js runtime because the credentials provider talks to
 * Mongoose and bcrypt, neither of which run on the edge.
 */
export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
    if (request.nextUrl.pathname === '/api/auth/session' && !hasSessionCookie(request.headers.get('cookie'))) {
        return Response.json(null, { headers: { 'Cache-Control': 'private, no-store' } });
    }

    const { assertRuntimeEnv } = await import('@/lib/env');
    assertRuntimeEnv();
    const { handlers } = await import('@/lib/auth');
    return handlers.GET(request);
}

export async function POST(request: NextRequest) {
    const { assertRuntimeEnv } = await import('@/lib/env');
    assertRuntimeEnv();
    const { handlers } = await import('@/lib/auth');
    return handlers.POST(request);
}
