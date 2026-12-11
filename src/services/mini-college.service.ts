import 'server-only';
import { getCollegesBySlugs, listFeaturedColleges } from '@/db/repositories/college.repository';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';

export interface MiniCollege {
    id: string;
    slug: string;
    name: string;
    shortName?: string;
    logoUrl?: string;
    location: string;
    ownership: string;
    rating: number;
    ratingCount: number;
    annualFee?: number;
    nirfRank?: number;
    accreditation?: string;
}

const projection = {
    slug: 1, name: 1, shortName: 1, 'logo.url': 1, cityName: 1, stateName: 1,
    ownership: 1, 'rating.overall': 1, 'rating.count': 1, 'feeRange.min': 1,
    'ranking.nirfOverall': 1, accreditation: 1,
} as const;

export async function getMiniColleges(slugs: string[]): Promise<MiniCollege[]> {
    const selection = slugs.map((slug) => slug.trim()).filter(Boolean).slice(0, 4);
    const rows = selection.length
        ? await getCollegesBySlugs(selection, projection)
        : await listFeaturedColleges(3, projection);

    const colleges = rows.map((row): MiniCollege => ({
        id: String(row._id),
        slug: row.slug,
        name: row.name,
        shortName: row.shortName,
        logoUrl: row.logo?.url,
        location: [row.cityName, row.stateName].filter(Boolean).join(', '),
        ownership: row.ownership,
        rating: row.rating?.overall ?? 0,
        ratingCount: row.rating?.count ?? 0,
        annualFee: row.feeRange?.min,
        nirfRank: row.ranking?.nirfOverall,
        accreditation: row.accreditation?.[0],
    }));

    if (!selection.length) return colleges;

    const bySlug = new Map(colleges.map((college) => [college.slug, college]));
    return selection.flatMap((slug) => {
        const college = bySlug.get(slug);
        return college ? [college] : [];
    });
}

// Arguments here are controlled by the homepage editor. Browser selections
// go through getMiniColleges directly and do not create durable data keys.
export const getHomepageMiniColleges = cached(getMiniColleges, ['homepage-mini-colleges'], {
    tags: [CACHE_TAGS.homepage, CACHE_TAGS.colleges],
    revalidate: CACHE_TTL.short,
});
