import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import { GET, POST } from '@/app/api/auth/[...nextauth]/route';

const auth = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock('@/lib/auth', () => ({ handlers: auth }));

describe('public session route', () => {
    it.each([undefined, '_ga=guest; authjs.csrf-token=csrf'])('returns a private null session for %s', async (cookie) => {
        const request = new NextRequest('https://admissionsathi.test/api/auth/session', {
            headers: cookie ? { cookie } : {},
        });
        const response = await GET(request);
        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toContain('no-store');
        expect(await response.json()).toBeNull();
        expect(auth.GET).not.toHaveBeenCalled();
    });

    it('delegates an HTTPS chunked session to Auth.js', async () => {
        const request = new NextRequest('https://admissionsathi.test/api/auth/session', {
            headers: { cookie: '__Secure-authjs.session-token.0=part; __Secure-authjs.session-token.1=part' },
        });
        await GET(request);
        expect(auth.GET).toHaveBeenCalledWith(request);
    });

    it('delegates other endpoints and session updates to Auth.js', async () => {
        const csrf = new NextRequest('https://admissionsathi.test/api/auth/csrf');
        const update = new NextRequest('https://admissionsathi.test/api/auth/session', { method: 'POST' });
        await GET(csrf);
        await POST(update);
        expect(auth.GET).toHaveBeenCalledWith(csrf);
        expect(auth.POST).toHaveBeenCalledWith(update);
    });
});
