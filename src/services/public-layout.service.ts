import 'server-only';
import { cache } from 'react';
import { listCities, listStates } from '@/db/repositories/geo.repository';
import { FALLBACK_MENUS } from '@/config/navigation-fallback';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';
import { readPublicMenus } from './navigation.service';
import { readPublicSettings } from './settings.service';

// The homepage allows up to 20 links per group. The footer and related
// directories use the first 12 from the same ordered, public lists.
export function geoLink(row: { _id: unknown; slug: string; name: string; collegeCount: number }) {
    return { id: String(row._id), slug: row.slug, name: row.name, collegeCount: row.collegeCount };
}

// These values are needed together on every public page. Use one tagged
// data-cache read per render. Session state stays outside this loader.
const loadLayout = cached(
    async () => {
        const [settings, menus, states, cities] = await Promise.all([
            readPublicSettings(),
            readPublicMenus(),
            listStates({ featuredOnly: true, limit: 20 }),
            listCities({ featuredOnly: true, limit: 20 }),
        ]);
        return { settings, menus, states: states.map(geoLink), cities: cities.map(geoLink) };
    },
    ['public-layout-v1'],
    { tags: [CACHE_TAGS.navigation, CACHE_TAGS.settings, CACHE_TAGS.geo], revalidate: CACHE_TTL.long },
);

export const getPublicLayout = cache(async () => {
    const { settings, menus, states, cities } = await loadLayout();
    const menu = (key: keyof typeof menus) => menus[key].length ? menus[key] : FALLBACK_MENUS[key] ?? [];
    return { settings, header: menu('header'), columns: menu('footer'), legal: menu('legal'), states, cities };
});

export async function getLayoutSettings() {
    return (await getPublicLayout()).settings;
}

export async function getFeaturedStateLinks() {
    return (await getPublicLayout()).states.slice(0, 12);
}
