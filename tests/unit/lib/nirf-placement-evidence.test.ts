import { describe, expect, it } from 'vitest';
import manifest from '../../../data/verified/nirf-2025-placement-evidence.json';
import { getNirfPlacementFallback, hasPublishedPlacementData, formatNirfMedian, formatNirfPlacementShare, type NirfPlacementCohort } from '@/lib/nirf-placement-evidence';

function exactProfile(evidence = manifest.institutions[0]) {
    return {
        name: evidence.institutionName,
        cityName: evidence.city,
        stateName: evidence.state,
        status: 'published',
        isDeleted: false,
        contact: { website: evidence.officialWebsite },
        dataSourceNote: `Source (${evidence.sourceId}): ${evidence.rankingSource}. Identity reviewed.`,
        placement: { topRecruiters: [] },
    };
}

describe('verified NIRF placement fallback', () => {
    it('matches all 11 exact identities only', () => {
        expect(manifest.institutions).toHaveLength(11);
        for (const institution of manifest.institutions) {
            expect(getNirfPlacementFallback(exactProfile(institution))?.sourceId).toBe(institution.sourceId);
        }
        const x = exactProfile();
        expect(getNirfPlacementFallback({ ...x, name: 'Other IIT' })).toBeNull();
        expect(getNirfPlacementFallback({ ...x, cityName: 'Mumbai' })).toBeNull();
        expect(getNirfPlacementFallback({ ...x, stateName: 'Delhi' })).toBeNull();
        expect(getNirfPlacementFallback({ ...x, status: 'draft' })).toBeNull();
        expect(getNirfPlacementFallback({ ...x, isDeleted: true })).toBeNull();
    });
    it('rejects missing/spoofed provenance markers and website', () => {
        const x = exactProfile(), i = manifest.institutions[0];
        expect(getNirfPlacementFallback({ ...x, dataSourceNote: i.rankingSource })).toBeNull();
        expect(getNirfPlacementFallback({ ...x, dataSourceNote: x.dataSourceNote.replace('. Identity', '-spoof. Identity') })).toBeNull();
        expect(getNirfPlacementFallback({ ...x, contact: { website: i.officialWebsite.replace('https://', 'http://') } })).toBeNull();
        expect(getNirfPlacementFallback({ ...x, contact: { website: i.officialWebsite + '?example=spoof' } })).toBeNull();
    });
    it('preserves any existing placement content, including explicit zero', () => {
        const x = exactProfile();
        expect(hasPublishedPlacementData(undefined)).toBe(false);
        expect(hasPublishedPlacementData(x.placement)).toBe(false);
        for (const placement of [{ averagePackage: 1200000 }, { placementPercentage: 0 }, { summaryHtml: '<p>Report</p>' }, { topRecruiters: ['Recruiter'] }]) {
            expect(hasPublishedPlacementData(placement)).toBe(true);
            expect(getNirfPlacementFallback({ ...x, placement })).toBeNull();
        }
    });
    it('renders zero placed as zero share but never zero salary, and withholds conflicting salary', () => {
        const cohorts = manifest.institutions.flatMap<NirfPlacementCohort>((i) => i.cohorts);
        const noPlaced = cohorts.find((r) => r.medianStatus === 'not-applicable-zero-placed')!;
        const conflict = cohorts.find((r) => r.medianStatus === 'withheld-source-discrepancy')!;
        const reported = cohorts.find((r) => r.medianStatus === 'reported')!;
        expect(formatNirfPlacementShare(noPlaced)).toBe('0%');
        expect(formatNirfMedian(noPlaced)).toBe('Not applicable (zero placed)');
        expect(formatNirfMedian(conflict)).toBe('Withheld: source discrepancy');
        expect(formatNirfMedian(reported)).toMatch(/₹.*\/ year/);
    });
});
