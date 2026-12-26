import 'server-only';
import { cache } from 'react';
import { toPlain } from '@/db/repositories/base.repository';
import { getCityBySlug, getStateBySlug, listCities } from '@/db/repositories/geo.repository';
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
    ['directory-city-v2-active-parent'],
    { tags: [CACHE_TAGS.geo], revalidate: CACHE_TTL.medium },
));

export const getStateCityLinks = cached(
    async (stateId: string) => (await listCities({ stateId, limit: 20 })).map(geoLink),
    ['state-city-links-v2-active-parent'],
    { tags: [CACHE_TAGS.geo], revalidate: CACHE_TTL.long },
);
