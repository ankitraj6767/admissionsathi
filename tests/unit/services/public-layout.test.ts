import { expect, it, vi } from 'vitest';
import { markReadFailure } from '@/lib/db-read-context';
import { getPublicLayout, getLayoutSettings, getFeaturedStateLinks } from '@/services/public-layout.service';
import { readPublicSettings } from '@/services/settings.service';
import { listCities } from '@/db/repositories/geo.repository';
import { readPublicMenus } from '@/services/navigation.service';

const { entries, tags } = vi.hoisted(() => ({
    entries: new Map<string, unknown>(),
    tags: new Map<string, string[]>(),
}));
vi.mock('next/cache', () => ({
    unstable_cache: (load: () => Promise<unknown>, keys: string[], options: { tags: string[] }) =>
        async () => {
            const key = JSON.stringify(keys);
            if (!entries.has(key)) {
                entries.set(key, await load());
                tags.set(key, options.tags);
            }
            return entries.get(key);
        },
}));
vi.mock('@/services/settings.service', () => ({ readPublicSettings: vi.fn(async () => ({ title: 'Initial' })) }));
vi.mock('@/services/navigation.service', () => ({
    readPublicMenus: vi.fn(async () => ({ header: [], footer: [], legal: [], configuredMenus: [], configuredStudentTools: [] })),
}));
vi.mock('@/db/repositories/geo.repository', () => ({
    listCities: vi.fn(async () => []),
    listStates: async () => Array.from({ length: 20 }, (_, index) => ({
        _id: index, name: 'State', slug: 'state-' + index, collegeCount: index,
    })),
}));

it('refreshes public layout data for each admin tag and never caches partial failures', async () => {
    vi.mocked(listCities).mockImplementationOnce(async () => {
        markReadFailure();
        return [];
    });
    expect(JSON.parse((await getPublicLayout()).header).length).toBeGreaterThan(0);
    expect(entries.size).toBe(0);
    expect((await getPublicLayout()).states).toHaveLength(20);
    expect(await getFeaturedStateLinks()).toHaveLength(12);
    expect(await getLayoutSettings()).toEqual({ title: 'Initial' });
    expect(entries.size).toBe(1);
    expect(readPublicSettings).toHaveBeenCalledTimes(2);
    for (const tag of ['settings', 'navigation', 'geo']) {
        for (const [key, names] of tags) if (names.includes(tag)) entries.delete(key);
        vi.mocked(readPublicSettings).mockResolvedValueOnce({ title: tag });
        expect(await getLayoutSettings()).toEqual({ title: tag });
    }
});

it('does not resurrect fallback navigation when stored menu rows have no visible roots, but absent menus retain fallback', async () => {
    entries.clear();
    vi.mocked(readPublicMenus).mockResolvedValueOnce({ header: [], footer: [], legal: [], configuredMenus: ['header'], configuredStudentTools: [] });
    expect(JSON.parse((await getPublicLayout()).header)).toEqual([]);
    entries.clear();
    expect(JSON.parse((await getPublicLayout()).header).length).toBeGreaterThan(0);
});
