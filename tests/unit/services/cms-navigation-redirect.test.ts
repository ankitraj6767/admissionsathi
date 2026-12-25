import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readPublicMenus, saveNavigationItem, type SaveNavigationItemInput } from '@/services/navigation.service';
import { resolveRedirect } from '@/services/redirect.service';

const mocks = vi.hoisted(() => ({
    listPublicMenuItems: vi.fn(),
    findNavigationMenuByKey: vi.fn(async () => ({ _id: 'menu' })),
    upsertNavigationItem: vi.fn(async () => 'new'),
    listActiveRedirectRules: vi.fn(),
    findExactRedirect: vi.fn(), listRegexRedirects: vi.fn(),
}));
vi.mock('@/db/repositories/site.repository', () => mocks);
vi.mock('@/lib/cache', () => ({
    CACHE_TAGS: { redirects: 'redirects' },
    CACHE_TTL: { medium: 60 },
    cached: (loader: unknown) => loader,
}));

const input: SaveNavigationItemInput = {
    menuKey: 'header', label: 'Editorial link', url: '/colleges', itemType: 'link',
    hasNewBadge: false, isFeatured: false, openInNewTab: false,
    visibility: 'public', displayOrder: 1, status: 'active', actorId: 'staff',
};
describe('CMS navigation and redirects', () => {
    beforeEach(() => vi.clearAllMocks());
    it('rejects unsafe navigation writes before any DB call', async () => {
        await expect(saveNavigationItem({ ...input, url: '/\\evil.test' })).rejects.toThrow('safe internal');
        expect(mocks.findNavigationMenuByKey).not.toHaveBeenCalled();
        expect(mocks.upsertNavigationItem).not.toHaveBeenCalled();
        await saveNavigationItem({ ...input, url: 'www.official.edu' });
        expect(mocks.upsertNavigationItem).toHaveBeenCalledWith(undefined, expect.objectContaining({ url: 'https://www.official.edu' }));
    });
    it('neutralizes legacy unsafe navigation while preserving hierarchy and safe children', async () => {
        mocks.listPublicMenuItems.mockResolvedValue({
            header: [
                { _id: 'parent', label: 'Unsafe parent', url: 'javascript:alert(1)', visibility: 'staff' },
                { _id: 'child', parent: 'parent', label: 'Safe child', url: '/colleges' },
            ],
            footer: [], legal: [],
        });
        const menus = await readPublicMenus();
        expect(menus.header[0]).toMatchObject({ url: '#', visibility: 'staff', children: [{ url: '/colleges' }] });
        expect(JSON.stringify(menus)).not.toContain('javascript:');
    });
    it('rejects arbitrary external or protocol-relative exact destinations', async () => {
        for (const destination of ['https://evil.test', '/\\evil.test', '//evil.test']) {
            mocks.listActiveRedirectRules.mockResolvedValue([{ source: '/old', destination, statusCode: 301, isRegex: false }]);
            expect(await resolveRedirect('/old')).toBeNull();
        }
    });
    it('checks regex destination after replacement and allows safe internal paths', async () => {
        mocks.listActiveRedirectRules.mockResolvedValue([
            { source: '^/old/(.*)$', destination: '/$1', statusCode: 302, isRegex: true },
        ]);
        expect(await resolveRedirect('/old//evil.test')).toBeNull();
        expect(await resolveRedirect('/old/colleges')).toEqual({ destination: '/colleges', statusCode: 302, permanent: false });
    });
});
