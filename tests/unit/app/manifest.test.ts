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

import { GET } from '@/app/manifest.webmanifest/route';
import { getSettings } from '@/services/settings.service';
import { markReadFailure } from '@/lib/db-read-context';

describe('dynamic web manifest', () => {
    it('uses the saved branding values and icons', async () => {
        const response = await GET();
        expect(response.headers.get('content-type')).toContain('application/manifest+json');
        expect(response.headers.get('cache-control')).toContain('s-maxage=300');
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

    it('serves fallback branding without caching it during a failed read', async () => {
        vi.mocked(getSettings).mockImplementationOnce(async () => {
            markReadFailure();
            return {};
        });
        const response = await GET();
        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.json()).toMatchObject({ short_name: 'Admission Sathi' });
    });
});
