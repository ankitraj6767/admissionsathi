import { describe, expect, it } from 'vitest';
import { verifiedRankingImportSchema, rankingImportDrafts } from '@/schemas/verified-ranking-import.schema';

const candidate = {
    source: {
        publisher: 'MoE / National Institutional Ranking Framework (NIRF)',
        url: 'https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html',
        retrievedOn: '2025-12-01',
        rankingYear: 2025,
        category: 'Engineering',
    },
    institutions: [
        { sourceId: 'IR-E-U-0456', name: 'Indian Institute of Technology Madras', city: 'Chennai', state: 'Tamil Nadu', rank: 1, score: 88.72 },
    ],
};

describe('verified ranking import', () => {
    it('creates explicitly unverified drafts without inventing profile fields', () => {
        const drafts = rankingImportDrafts(verifiedRankingImportSchema.parse(candidate));
        expect(drafts[0]).toMatchObject({
            reviewStatus: 'pending_manual_verification',
            ranking: { year: 2025, rank: 1, sourceUrl: candidate.source.url },
        });
        expect(drafts[0]).not.toHaveProperty('feeRange');
        expect(drafts[0]).not.toHaveProperty('isVerified');
    });

    it('rejects duplicate ids, malformed rank and mismatched year', () => {
        expect(verifiedRankingImportSchema.safeParse({
            ...candidate,
            institutions: [...candidate.institutions, candidate.institutions[0]],
        }).success).toBe(false);
        expect(verifiedRankingImportSchema.safeParse({
            ...candidate,
            institutions: [{ ...candidate.institutions[0], rank: 0 }],
        }).success).toBe(false);
        expect(verifiedRankingImportSchema.safeParse({
            ...candidate,
            source: { ...candidate.source, rankingYear: 2024 },
        }).success).toBe(false);
    });

    it('rejects non-official sources and unreviewed extra fields', () => {
        expect(verifiedRankingImportSchema.safeParse({
            ...candidate,
            source: { ...candidate.source, url: 'https://nirfindia.org.example.com/Rankings/2025/EngineeringRanking.html' },
        }).success).toBe(false);
        expect(verifiedRankingImportSchema.safeParse({
            ...candidate,
            institutions: [{ ...candidate.institutions[0], placementPercentage: 99 }],
        }).success).toBe(false);
    });
});
