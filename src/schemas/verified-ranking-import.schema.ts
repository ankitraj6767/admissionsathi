import { z } from 'zod';

const boundedText = z.string().trim().min(1).max(220);
const source = z.object({
    publisher: z.literal('MoE / National Institutional Ranking Framework (NIRF)'),
    url: z.url().refine((url) => {
        try {
            const parsed = new URL(url);
            return parsed.protocol === 'https:'
                && ['nirfindia.org', 'www.nirfindia.org'].includes(parsed.hostname)
                && !parsed.username && !parsed.password
                && !parsed.port && !parsed.search && !parsed.hash
                && /^\/rankings\/20\d{2}\/[a-zA-Z]+Ranking\.html$/i.test(parsed.pathname);
        } catch {
            return false;
        }
    }, 'Use an official NIRF category ranking table URL.'),
    retrievedOn: z.iso.date(),
    rankingYear: z.number().int().min(2016).max(new Date().getUTCFullYear()),
    category: boundedText,
}).strict();

const institution = z.object({
    sourceId: z.string().trim().regex(/^IR-[A-Z]+-[A-Z]+-\d+$/),
    name: boundedText,
    city: boundedText,
    state: boundedText,
    rank: z.number().int().positive(),
    score: z.number().min(0).max(100),
}).strict();

/** Structural validation only. A human must verify every row against the linked edition. */
export const verifiedRankingImportSchema = z.object({
    source,
    institutions: z.array(institution).min(1).max(10000),
}).strict().superRefine((batch, ctx) => {
    const { source: evidence, institutions } = batch;
    if (!evidence.url.includes(`/${evidence.rankingYear}/`)) {
        ctx.addIssue({ code: 'custom', path: ['source', 'rankingYear'], message: 'Ranking year must match source URL edition.' });
    }
    if (new Date(evidence.retrievedOn + 'T00:00:00Z') > new Date()) {
        ctx.addIssue({ code: 'custom', path: ['source', 'retrievedOn'], message: 'Retrieval date cannot be in the future.' });
    }
    if (Number(evidence.retrievedOn.slice(0, 4)) < evidence.rankingYear) {
        ctx.addIssue({ code: 'custom', path: ['source', 'retrievedOn'], message: 'Retrieval date cannot predate the published edition.' });
    }
    const seen = new Set<string>();
    const identities = new Set<string>();
    for (const [index, row] of institutions.entries()) {
        if (seen.has(row.sourceId)) {
            ctx.addIssue({ code: 'custom', path: ['institutions', index, 'sourceId'], message: 'Duplicate source ID.' });
        }
        seen.add(row.sourceId);
        const identity = [row.name, row.city, row.state].map((value) => value.toLocaleLowerCase('en-IN').replace(/\s+/g, ' ')).join('|');
        if (identities.has(identity)) {
            ctx.addIssue({ code: 'custom', path: ['institutions', index, 'name'], message: 'Duplicate name and location.' });
        }
        identities.add(identity);
    }
});

export type VerifiedRankingImport = z.infer<typeof verifiedRankingImportSchema>;

/**
 * Drafts deliberately omit college ownership, admissions dates, tuition,
 * approvals, review counts and placements. A ranking is not a full profile.
 */
export function rankingImportDrafts(batch: VerifiedRankingImport) {
    return batch.institutions.map((row) => ({
        sourceId: row.sourceId,
        collegeIdentity: {
            name: row.name,
            cityName: row.city,
            stateName: row.state,
        },
        source: batch.source,
        ranking: {
            publisher: 'NIRF',
            categoryName: batch.source.category,
            year: batch.source.rankingYear,
            rank: row.rank,
            score: row.score,
            sourceUrl: batch.source.url,
        },
        reviewStatus: 'pending_manual_verification' as const,
    }));
}
