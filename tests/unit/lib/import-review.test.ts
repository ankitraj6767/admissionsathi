import { describe, expect, it } from 'vitest';
import { classifyImportIdentity, expectedCollegeSlug, expectedImportId, REVIEWED_COHORTS, selectedCohort } from '@/lib/admin/import-review';

const row = selectedCohort('1').institutions[0];
const college = { _id: 'a', name: row.name, slug: expectedCollegeSlug(row), cityName: row.city, stateName: row.state, status: 'archived', isDeleted: true };
const rank = { _id: 'r', college: college._id, collegeName: row.name, publisher: 'NIRF', year: row.rankingYear, categoryName: row.category, rank: row.rank, score: row.score, sourceUrl: row.rankingSource, status: 'active' };

describe('fixed reviewed NIRF source manifests and identity classifier', () => {
    it('allows only fixed repository cohorts and never interprets input as a path', () => {
        expect(REVIEWED_COHORTS.map(cohort => cohort.institutions.length)).toEqual([24, 32, 39, 45, 44]);
        expect(selectedCohort('../../.env')).toBe(REVIEWED_COHORTS[0]);
        expect(selectedCohort(['5'])).toBe(REVIEWED_COHORTS[0]);
        expect(selectedCohort('5').file).toBe('data/verified/nirf-2025-cohort-5.json');
    });
    it('preserves importer-equivalent exact identity even when unpublished or deleted', () => {
        const result = classifyImportIdentity(row, [{ ...college, dataSourceNote: 'Internal note (' + row.sourceId + ')' }], [rank]);
        expect(result.state).toBe('existing');
        expect(result.ranking).toBe('matching');
        expect(result.matched).toEqual([{ id: 'a', name: row.name, slug: college.slug, status: 'archived', deleted: true,
            match: ['Exact expected slug', 'Exact name + city', 'Recorded NIRF ID token'] }]);
        expect(JSON.stringify(result)).not.toContain('Internal note');
        expect(result.reasons.join(' ')).toContain('not published');
    });
    it('does not guess missing from fuzzy names and treats orphaned rankings as conflicts', () => {
        const different = { ...college, slug: 'different', cityName: 'Other city' };
        expect(classifyImportIdentity(row, [different], []).state).toBe('missing');
        expect(classifyImportIdentity(row, [], [rank]).state).toBe('conflict');
        expect(classifyImportIdentity(row, [college], []).ranking).toBe('absent');
    });
    it('flags duplicate, deterministic-ID, different source-ID and mismatched ranking conflicts', () => {
        expect(classifyImportIdentity(row, [college, { ...college, _id: 'b' }], []).state).toBe('conflict');
        expect(classifyImportIdentity(row, [{ ...college, _id: expectedImportId('college:' + row.sourceId), name: 'Unrelated', slug: 'unrelated', cityName: 'other' }], []).state).toBe('conflict');
        expect(classifyImportIdentity(row, [{ ...college, dataSourceNote: '(IR-E-U-999999)' }], []).state).toBe('conflict');
        expect(classifyImportIdentity(row, [college], [{ ...rank, rank: rank.rank + 1 }]).state).toBe('conflict');
        expect(classifyImportIdentity(row, [college], [{ ...rank, collegeName: 'Different spelling' }]).state).toBe('conflict');
        expect(classifyImportIdentity(row, [], [{ ...rank, _id: expectedImportId('ranking:' + row.sourceId + ':' + row.rankingYear), publisher: 'Other', collegeName: 'Unrelated' }]).state).toBe('conflict');
    });
});
