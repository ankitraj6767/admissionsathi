import 'server-only';
import { cache } from 'react';
import { toPlain } from '@/db/repositories/base.repository';
import { getCityBySlug, getStateBySlug, listCities, listStates } from '@/db/repositories/geo.repository';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';

// Share the active location across directory metadata, content and counselling.
export const readStateBySlug = cache(cached(
    async (slug: string) => toPlain(await getStateBySlug(slug)),
    ['directory-state'],
    { tags: [CACHE_TAGS.geo], revalidate: CACHE_TTL.medium },
));

export const readCityBySlug = cache(cached(
    async (slug: string) => toPlain(await getCityBySlug(slug)),
    ['directory-city'],
    { tags: [CACHE_TAGS.geo], revalidate: CACHE_TTL.medium },
));

// The homepage allows up to 20 links per group. The footer and related
// directories use the first 12 from the same ordered, public lists.
function geoLink(row: { _id: unknown; slug: string; name: string; collegeCount: number }) {
    return { id: String(row._id), slug: row.slug, name: row.name, collegeCount: row.collegeCount };
}

export const getFeaturedLocations = cache(cached(
    async () => {
        const [states, cities] = await Promise.all([
            listStates({ featuredOnly: true, limit: 20 }),
            listCities({ featuredOnly: true, limit: 20 }),
        ]);
        return { states: states.map(geoLink), cities: cities.map(geoLink) };
    },
    ['featured-locations'],
    { tags: [CACHE_TAGS.geo], revalidate: CACHE_TTL.long },
));

export const getStateCityLinks = cached(
    async (stateId: string) => (await listCities({ stateId, limit: 20 })).map(geoLink),
    ['state-city-links'],
    { tags: [CACHE_TAGS.geo], revalidate: CACHE_TTL.long },
);

export async function getFeaturedStateLinks() {
    return (await getFeaturedLocations()).states.slice(0, 12);
}

/** State options for the homepage hero's lead form. */
export const getStateOptions = cached(
    async (): Promise<{ label: string; value: string }[]> => {
        const rows = await listStates({ limit: 40 }).catch(() => []);
        return rows.map((row) => ({ label: row.name, value: String(row._id) }));
    },
    ['state-options'],
    { tags: [CACHE_TAGS.geo], revalidate: CACHE_TTL.long },
);
