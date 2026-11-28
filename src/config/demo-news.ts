import { DEMO_DATA_NOTICE } from '@/config/constants';
import { NEWS_SEEDS } from '@/db/seeds/data/people-content.data';
import { slugify } from '@/lib/utils';

/**
 * Matches the exact specimen written by seedContent in seed-modules.ts.
 * A slug, headline, or generic disclaimer alone is not proof of a seed row.
 * Any authored body or source link keeps the update on its normal path.
 */
export const NEWS_SEED_FINGERPRINTS = NEWS_SEEDS.map((seed) => ({
    slug: slugify(seed.title),
    title: seed.title,
    summary: seed.summary,
    category: seed.category,
    contentHtml: `<p>${seed.summary}</p><p><em>${DEMO_DATA_NOTICE}</em></p>`,
    externalUrl: null,
    internalUrl: null,
}));

const fingerprintsBySlug = new Map(NEWS_SEED_FINGERPRINTS.map((row) => [row.slug, row]));

export function isSeededDemoNews(row: {
    slug: string;
    title: string;
    summary?: string;
    category: string;
    contentHtml?: string;
    externalUrl?: string | null;
    internalUrl?: string | null;
}): boolean {
    const expected = fingerprintsBySlug.get(row.slug);
    return !!expected
        && row.title === expected.title
        && row.summary === expected.summary
        && row.category === expected.category
        && row.contentHtml === expected.contentHtml
        && (row.externalUrl === null || row.externalUrl === undefined)
        && (row.internalUrl === null || row.internalUrl === undefined);
}
