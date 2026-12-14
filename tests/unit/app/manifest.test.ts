import { describe, expect, it, vi } from 'vitest';

vi.mock('@/services/settings.service', () => ({
    getSettings: vi.fn().mockResolvedValue({
        'site.name': 'Campus Guide',
        'site.tagline': 'Find your next step',
        'site.logoUrl': 'https://res.cloudinary.com/demo/image/upload/logo.png',
        'site.faviconUrl': 'https://res.cloudinary.com/demo/image/upload/icon.png',
        'seo.defaultDescription': 'Dynamic site description',
    }),
    readString: (
        settings: Record<string, unknown>,
        key: string,
        fallback: string,
    ) => (typeof settings[key] === 'string' ? settings[key] : fallback),
}));

import { siteMetadata } from '@/lib/site-metadata';
import { GET } from '@/app/manifest.webmanifest/route';
import { getSettings } from '@/services/settings.service';
import { markReadFailure } from '@/lib/db-read-context';

const request = (path = '/manifest.webmanifest') => new Request(new URL(path, 'https://example.com'));

describe('dynamic web manifest', () => {
    it('uses the saved branding values and icons', async () => {
        const response = await GET(request());
        expect(response.headers.get('content-type')).toContain('application/manifest+json');
        expect(response.headers.get('cache-control')).toContain('s-maxage=21600');
        expect(response.headers.get('vercel-cache-tag')).toBe('as-public-settings');
        const result = await response.json();

        expect(result).toMatchObject({
            name: 'Campus Guide — Find your next step',
            short_name: 'Campus Guide',
            description: 'Dynamic site description',
            icons: [
                {
                    src: 'https://res.cloudinary.com/demo/image/upload/logo.png',
                    sizes: 'any',
                    purpose: 'any',
                },
                {
                    src: 'https://res.cloudinary.com/demo/image/upload/icon.png',
                    sizes: 'any',
                    purpose: 'maskable',
                },
            ],
        });
    });

    it('only extends caching for the exact current public document', async () => {
        const settings = await getSettings();
        const url = String(siteMetadata(settings).manifest);
        expect(url).toMatch(/^\/manifest\.webmanifest\?v=[a-f0-9]{24}$/);
        const response = await GET(request(url));
        expect(response.headers.get('cache-control')).toContain('s-maxage=86400');
        expect(await response.json()).toEqual(await (await GET(request())).json());
        expect(siteMetadata({ ...settings, 'contact.phone': 'new number' }).manifest).toBe(url);
        expect((await GET(request(url + '&other=1'))).headers.get('cache-control')).toBe('no-store');

        const updated = { ...settings, 'site.name': 'New name' };
        expect(siteMetadata(updated).manifest).not.toBe(url);
        vi.mocked(getSettings).mockResolvedValueOnce(updated);
        const stale = await GET(request(url));
        expect(stale.headers.get('cache-control')).toBe('no-store');
        expect(await stale.json()).toMatchObject({ short_name: 'New name' });
    });

    it('serves fallback branding without caching it during a failed read', async () => {
        vi.mocked(getSettings).mockImplementationOnce(async () => {
            markReadFailure();
            return {};
        });
        const response = await GET(request());
        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.json()).toMatchObject({ short_name: 'Admission Sathi' });
    });
});
