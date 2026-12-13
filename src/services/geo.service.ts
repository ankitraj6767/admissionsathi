import 'server-only';
import { cache } from 'react';
import { toPlain } from '@/db/repositories/base.repository';
import { getCityBySlug, getStateBySlug, listCities, listStates } from '@/db/repositories/geo.repository';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';

import { geoLink } from './public-layout.service';

export { getFeaturedStateLinks } from './public-layout.service';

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

export const getStateCityLinks = cached(
    async (stateId: string) => (await listCities({ stateId, limit: 20 })).map(geoLink),
    ['state-city-links'],
    { tags: [CACHE_TAGS.geo], revalidate: CACHE_TTL.long },
);

/** State options for the homepage hero's lead form. */
export const getStateOptions = cached(
    async (): Promise<{ label: string; value: string }[]> => {
        const rows = await listStates({ limit: 40 }).catch(() => []);
        return rows.map((row) => ({ label: row.name, value: String(row._id) }));
    },
    ['state-options'],
    { tags: [CACHE_TAGS.geo], revalidate: CACHE_TTL.long },
);
