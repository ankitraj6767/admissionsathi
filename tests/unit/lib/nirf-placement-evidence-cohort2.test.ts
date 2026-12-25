import { describe, expect, it } from 'vitest';
import primary from '../../../data/verified/nirf-2025-placement-evidence.json';
import supplemental from '../../../data/verified/nirf-2025-placement-evidence-cohort2.json';
import { formatNirfMedian, formatNirfPlacementShare, getNirfPlacementFallback, placementEvidenceReviewedOn, type NirfPlacementEvidence } from '@/lib/nirf-placement-evidence';

function profile(evidence: NirfPlacementEvidence) {
    return { name: evidence.institutionName, cityName: evidence.city, stateName: evidence.state,
        status: 'published', isDeleted: false, contact: { website: evidence.officialWebsite },
        dataSourceNote: `Source (${evidence.sourceId}): ${evidence.rankingSource}. Reviewed identity.`,
        placement: { topRecruiters: [] } };
}

describe('supplemental official placement fallback', () => {
    it('extends all eleven original and eleven new exact imported identities', () => {
        expect(supplemental.institutions).toHaveLength(11);
        expect(supplemental.institutions.flatMap(i => i.cohorts)).toHaveLength(24);
        for (const item of [...primary.institutions, ...supplemental.institutions]) {
            expect(getNirfPlacementFallback(profile(item))?.sourceId).toBe(item.sourceId);
        }
        expect(placementEvidenceReviewedOn).toBe('2026-12-26');
    });
    it('keeps other profiles and admin-recorded metrics untouched, including explicit zero', () => {
        const nls = supplemental.institutions.find(i => i.sourceCategory === 'Law')!;
        const item = profile(nls);
        expect(getNirfPlacementFallback({ ...item, placement: { placementPercentage: 0 } })).toBeNull();
        expect(getNirfPlacementFallback({ ...item, dataSourceNote: nls.rankingSource })).toBeNull();
        expect(getNirfPlacementFallback({ ...item, name: 'National Law University' })).toBeNull();
        expect(getNirfPlacementFallback({ ...item, cityName: 'New Delhi' })).toBeNull();
        expect(getNirfPlacementFallback({ ...item, isDeleted: true })).toBeNull();
        expect(getNirfPlacementFallback({ ...item, contact: { website: 'https://www.nls.ac.in/?spoof=1' } })).toBeNull();
    });
    it('displays small and historical cohorts as reported rather than inferred institution-wide', () => {
        const row = supplemental.institutions.find(i => i.sourceId === 'IR-O-U-0220')!.cohorts[0]!;
        expect(formatNirfPlacementShare(row)).toBe('1.04%');
        expect(formatNirfMedian(row)).toMatch(/₹3,00,000 \/ year/);
        expect(row.placed).toBe(1);
        expect(row.notes).toContain('one placed graduate');
        const old = supplemental.institutions.find(i => i.sourceId === 'IR-D-U-0368')!.cohorts[0]!;
        expect(old.graduationAcademicYear).toBe('2022-23');
        expect(old.notes).toContain('no 2023-24 row');
    });
});
