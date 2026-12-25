import 'server-only';
import { cache } from 'react';
import { listCities, listStates } from '@/db/repositories/geo.repository';
import { FALLBACK_MENUS } from '@/config/navigation-fallback';
import { studentToolNavigation } from '@/config/student-tools-navigation';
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
        const menu = (key: 'header' | 'footer' | 'legal') => menus[key].length ? menus[key] : FALLBACK_MENUS[key] ?? [];
        const toolMenu = (key: 'header' | 'footer') => studentToolNavigation(menu(key), key, (menus.configuredStudentTools ?? []).filter((item) => item.menuKey === key).map((item) => item.url), menus[key].length === 0);
        const link = ({ id, label, url }: (typeof menus.legal)[number]) => ({ id, label, url });
        // Serialize the large navigation tree once per tagged refresh. The
        // client still filters it for the current viewer, including after login.
        return {
            settings,
            header: JSON.stringify(toolMenu('header')),
            columns: toolMenu('footer').map(({ id, label, children }) => ({ id, label, children: children.map(link) })),
            legal: menu('legal').map(link),
            states: states.map(geoLink),
            cities: cities.map(geoLink),
        };
    },
    ['public-layout-v4-safe-links'],
    { tags: [CACHE_TAGS.navigation, CACHE_TAGS.settings, CACHE_TAGS.geo], revalidate: CACHE_TTL.long },
);

export const getPublicLayout = cache(loadLayout);

export async function getLayoutSettings() {
    return (await getPublicLayout()).settings;
}

export async function getFeaturedStateLinks() {
    return (await getPublicLayout()).states.slice(0, 12);
}
