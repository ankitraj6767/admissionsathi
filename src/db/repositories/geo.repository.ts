import 'server-only';
import { Types, type FilterQuery, type PipelineStage } from 'mongoose';
import { City, State, type CityDoc, type StateDoc } from '@/db/models/geo.model';
import { escapeRegex } from '@/lib/utils';
import { activeCityParentStages } from './public-geo-pipeline';
import { aggregateLean, findLean, findOneLean, listSlugRows, type SlugRow } from './base.repository';

/** Active, indexable and not soft-deleted — what the sitemap may advertise. */
const ACTIVE_SITEMAP_FILTER = {
    status: 'active',
    isDeleted: { $ne: true },
    'seo.noIndex': { $ne: true },
} as const;

export async function listStates(options?: {
    featuredOnly?: boolean;
    limit?: number;
}): Promise<StateDoc[]> {
    return findLean<StateDoc>(
        State,
        { status: 'active', ...(options?.featuredOnly ? { isFeatured: true } : {}) },
        {
            sort: { displayOrder: 1, name: 1 },
            limit: options?.limit ?? 40,
            // `region` powers the region grouping on /colleges/state.
            projection: { name: 1, slug: 1, code: 1, region: 1, collegeCount: 1, isFeatured: 1 },
        },
    );
}

export async function getStateBySlug(slug: string): Promise<StateDoc | null> {
    return findOneLean<StateDoc>(State, { slug, status: 'active' });
}

type PublicCity = CityDoc & { stateSlug: string };
const ACTIVE_CITY = { status: 'active', isDeleted: { $ne: true }, $expr: { $eq: ['$status', 'active'] } };
const publicCityProjection = { name: 1, slug: 1, stateName: '$publicState.name', stateSlug: '$publicState.slug', collegeCount: 1, isFeatured: 1 };
function cityLimit(limit: number, maximum = 500): number {
    return Number.isFinite(limit) && limit >= 1 ? Math.min(maximum, Math.floor(limit)) : 0;
}

export async function listCities(options?: {
    stateId?: string;
    featuredOnly?: boolean;
    limit?: number;
}): Promise<PublicCity[]> {
    const limit = cityLimit(options?.limit ?? 60);
    if (!limit || (options?.stateId !== undefined && !Types.ObjectId.isValid(options.stateId))) return [];
    return aggregateLean<PublicCity>(City, [
        { $match: {
            ...ACTIVE_CITY,
            ...(options?.stateId ? { state: new Types.ObjectId(options.stateId) } : {}),
            ...(options?.featuredOnly ? { isFeatured: true } : {}),
        } },
        { $sort: { displayOrder: 1, collegeCount: -1, name: 1 } },
        ...activeCityParentStages(),
        { $limit: limit },
        { $project: publicCityProjection },
    ]);
}

export async function getCityBySlug(slug: string): Promise<PublicCity | null> {
    const rows = await aggregateLean<PublicCity>(City, [
        { $match: { ...ACTIVE_CITY, slug } },
        ...activeCityParentStages(),
        { $limit: 1 },
        { $project: {
            ...publicCityProjection, state: 1, tier: 1, isMetro: 1, description: 1, displayOrder: 1,
            location: 1, status: 1, seo: 1, createdAt: 1, updatedAt: 1,
        } },
    ]);
    return rows[0] ?? null;
}

export async function cityAutocomplete(term: string, limit = 5): Promise<PublicCity[]> {
    const bounded = cityLimit(limit);
    if (!bounded) return [];
    const rx = new RegExp(`^${escapeRegex(term)}`, 'i');
    return aggregateLean<PublicCity>(City, [
        { $match: { ...ACTIVE_CITY, name: rx } },
        { $sort: { collegeCount: -1 } },
        ...activeCityParentStages(),
        { $limit: bounded },
        { $project: { name: 1, slug: 1, stateName: '$publicState.name', stateSlug: '$publicState.slug' } },
    ]);
}

export async function stateAutocomplete(term: string, limit = 4): Promise<StateDoc[]> {
    const rx = new RegExp(`^${escapeRegex(term)}`, 'i');
    return findLean<StateDoc>(
        State,
        { status: 'active', name: rx },
        { sort: { collegeCount: -1 }, limit, projection: { name: 1, slug: 1 } },
    );
}

/** Indexable state slugs for the sitemap's location landing pages. */
export async function listStateSitemapSlugs(limit: number): Promise<SlugRow[]> {
    return listSlugRows<StateDoc>(State, ACTIVE_SITEMAP_FILTER as FilterQuery<StateDoc>, { limit });
}

/**
 * City slugs for the sitemap, busiest city first.
 * Only cities that actually have colleges, so `/colleges/city/[slug]` is never
 * published as a thin page.
 */
export async function listCitySitemapSlugs(limit: number): Promise<SlugRow[]> {
    const bounded = cityLimit(limit, 45_000);
    if (!bounded) return [];
    return aggregateLean<SlugRow>(City, [
        { $match: { ...ACTIVE_SITEMAP_FILTER, ...ACTIVE_CITY, collegeCount: { $gt: 0 } } },
        { $sort: { collegeCount: -1 } },
        ...activeCityParentStages(),
        { $limit: bounded },
        { $project: { slug: 1, updatedAt: 1, _id: 0 } },
    ]);
}

/** Strict read for already-connected static generation and admin link checks.
 * Unlike public outage fallbacks, a failed build/diagnostic read must throw. */
export async function publicCitySlugsStrict(limit?: number): Promise<{ slug: string }[]> {
    if (limit !== undefined && cityLimit(limit, 45_000) === 0) return [];
    const pipeline: PipelineStage[] = [
        { $match: ACTIVE_CITY },
        ...activeCityParentStages(),
        ...(limit === undefined ? [] : [{ $limit: cityLimit(limit, 45_000) }]),
        { $project: { slug: 1, _id: 0 } },
    ];
    return City.collection.aggregate<{ slug: string }>(pipeline, { maxTimeMS: 8_000 }).toArray();
}

/** Denormalised state name for a lead's CRM fields. */
export async function findStateNameById(
    id: string,
): Promise<Pick<StateDoc, '_id' | 'name'> | null> {
    return findOneLean<StateDoc>(State, { _id: id } as FilterQuery<StateDoc>, {
        projection: { name: 1 },
    });
}

/** Denormalised city name for a lead's CRM fields. */
export async function findCityNameById(id: string): Promise<Pick<CityDoc, '_id' | 'name'> | null> {
    return findOneLean<CityDoc>(City, { _id: id } as FilterQuery<CityDoc>, {
        projection: { name: 1 },
    });
}
