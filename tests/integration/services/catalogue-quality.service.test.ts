import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import '@/db/models';
import { College, Ranking } from '@/db/models/college.model';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import { getCatalogueQuality } from '@/services/admin/catalogue-quality.service';
import { parseCatalogueQualityQuery, QUALITY_REVIEW_PAGE_SIZE } from '@/lib/catalogue-quality';

const STATE_ID = new Types.ObjectId();
const CITY_ID = new Types.ObjectId();
const reader = { permissions: ['college.read'] };

async function seed(name: string, overrides: Record<string, unknown> = {}) {
    return College.create({
        name,
        slug: name.toLowerCase().replace(/\s+/g, '-'),
        state: STATE_ID,
        city: CITY_ID,
        stateName: 'Delhi',
        cityName: 'New Delhi',
        ownership: 'Government',
        status: 'published',
        ...overrides,
    });
}

describe('catalogue quality review queue', () => {
    it('counts source coverage and data gaps without treating missing values as zero or silently exposing rankings', async () => {
        const complete = await seed('Complete institute', {
            isVerified: true,
            dataSourceNote: 'Source: https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html.',
            contact: { website: 'https://institute.edu/' },
            feeRange: { min: 0, max: 0, currency: 'INR' },
            placement: { placementPercentage: 0 },
            courses: [new Types.ObjectId()],
            admissionsHtml: '<p>Admission instructions</p>',
        });
        await seed('Sample college', {
            isVerified: true,
            dataSourceNote: DEMO_DATA_NOTICE,
            contact: { website: 'https://example.org' },
        });
        await seed('Unknown institution', { dataSourceNote: '' });
        await seed('Archived institution', { status: 'archived' });
        await seed('Deleted institution', { isDeleted: true });
        await Ranking.create({
            publisher: 'NIRF', categoryName: 'Engineering', year: 2025, rank: 42,
            college: complete._id, collegeName: complete.name,
            sourceUrl: 'https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html',
            status: 'active',
        });

        const report = await getCatalogueQuality(reader, parseCatalogueQualityQuery({ filter: 'all' }));
        expect(report.counts).toEqual({
            total: 3, needsReview: 2, sampleMarked: 1, missingSource: 1,
            missingAuthorityReference: 2, missingWebsite: 2, missingFees: 2,
            missingPlacement: 2, missingProgrammes: 2, missingAdmissions: 2, unverified: 1,
        });
        expect(report.canReviewRankings).toBe(false);
        expect(report.rows[0]?.name).toBe('Sample college');
        const good = report.rows.find((row) => row.id === String(complete.id));
        expect(good?.needsReview).toBe(false);
        expect(good?.references[0]?.recognisedAuthority).toBe(true);
        expect(good?.rankingEvidence).toBeUndefined();

        const ranked = await getCatalogueQuality({ permissions: ['college.read', 'ranking.manage'] }, parseCatalogueQualityQuery({ filter: 'all' }));
        expect(ranked.canReviewRankings).toBe(true);
        expect(ranked.rows.find((row) => row.id === String(complete.id))?.rankingEvidence).toEqual([
            expect.objectContaining({ publisher: 'NIRF', rank: 42, recognisedAuthority: true }),
        ]);

        const sampleQueue = await getCatalogueQuality(reader, parseCatalogueQualityQuery({ filter: 'sampleMarked' }));
        expect(sampleQueue.counts.total).toBe(3);
        expect(sampleQueue.matches).toBe(1);
        expect(sampleQueue.rows.map((row) => row.name)).toEqual(['Sample college']);

        const allStatuses = await getCatalogueQuality(reader, parseCatalogueQualityQuery({ scope: 'all', filter: 'all' }));
        expect(allStatuses.counts.total).toBe(4);
        expect(allStatuses.rows.some((row) => row.name === 'Deleted institution')).toBe(false);
    });

    it('paginates exact search matches with a bounded page size', async () => {
        for (let i = 0; i < QUALITY_REVIEW_PAGE_SIZE + 3; i += 1) await seed('Batch institute ' + i);
        await seed('Unrelated institution');
        const report = await getCatalogueQuality(reader, parseCatalogueQualityQuery({ q: 'batch institute', filter: 'all', page: '2' }));
        expect(report.counts.total).toBe(QUALITY_REVIEW_PAGE_SIZE + 3);
        expect(report.matches).toBe(QUALITY_REVIEW_PAGE_SIZE + 3);
        expect(report.rows).toHaveLength(3);
    });

    it('rejects analytics-only and anonymous permission sets before any review read', async () => {
        await expect(getCatalogueQuality({ permissions: ['analytics.view'] }, parseCatalogueQualityQuery({}))).rejects.toMatchObject({ code: 'FORBIDDEN' });
        await expect(getCatalogueQuality({ permissions: [] }, parseCatalogueQualityQuery({}))).rejects.toMatchObject({ code: 'FORBIDDEN' });
    });
});
