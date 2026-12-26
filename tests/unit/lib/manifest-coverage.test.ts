import { describe, expect, it } from 'vitest';
import { buildManifestCoverage, MANIFEST_COHORTS, MANIFEST_TOTAL, requireManifestCoverage, type CoverageCollege, type CoverageRanking } from '@/lib/admin/manifest-coverage';
import { expectedCollegeSlug, expectedImportId } from '@/lib/admin/import-review';

const ranked = MANIFEST_COHORTS[0].sources[0];
const neutral = MANIFEST_COHORTS[5].sources[0];
if (ranked.kind !== 'ranked' || neutral.kind !== 'neutral') throw new Error('Unexpected fixture source types');
const r = ranked.institution, n = neutral.institution;
const rankedCollege: CoverageCollege = { _id: expectedImportId('college:' + r.sourceId), name: r.name, slug: expectedCollegeSlug(r), cityName: r.city, stateName: r.state, ownership: r.ownership, status: 'published', dataSourceNote: '(' + r.sourceId + ')' };
const rank: CoverageRanking = { _id: expectedImportId('ranking:' + r.sourceId + ':' + r.rankingYear), publisher: 'NIRF', year: r.rankingYear, categoryName: r.category, college: rankedCollege._id, collegeName: r.name, rank: r.rank, score: r.score, sourceUrl: r.rankingSource, status: 'active' };
const neutralCollege: CoverageCollege = {
    _id: expectedImportId('college:' + n.sourceId), name: n.name, cityName: n.city, stateName: n.state, ownership: n.ownership, status: 'published', contact: { website: n.website },
    dataSourceNote: `Official institution identity (${n.sourceId}): ${n.governmentSource}. Campus: ${n.locationSource}. Rank and other metrics not verified.`,
};
const find = (report: ReturnType<typeof buildManifestCoverage>, id: string) => report.cohorts.flatMap(cohort => cohort.rows).find(row => row.source.institution.sourceId === id)!;

describe('eleven reviewed source cohorts', () => {
    it('contains exactly the fixed 285 distinct source identity rows and never confuses static count with matches', () => {
        expect(MANIFEST_TOTAL).toBe(285);
        expect(MANIFEST_COHORTS).toHaveLength(11);
        expect(new Set(MANIFEST_COHORTS.flatMap(cohort => cohort.sources.map(source => source.institution.sourceId))).size).toBe(285);
        const report = buildManifestCoverage([], []);
        expect(report.counts).toEqual({ published_exact: 0, protected: 0, missing: 285, conflict: 0 });
    });
    it('counts exact published ranked and rank-neutral matches without inferring verified current rankings', () => {
        const report = buildManifestCoverage([rankedCollege, neutralCollege], [rank]);
        expect(find(report, r.sourceId).state).toBe('published_exact');
        expect(find(report, n.sourceId).state).toBe('published_exact');
        expect(report.counts).toEqual({ published_exact: 2, protected: 0, missing: 283, conflict: 0 });
    });
    it('protects existing manual/unpublished/archived records and exact identity without applicable source evidence', () => {
        const archived = { ...rankedCollege, isDeleted: true };
        const manual = { ...neutralCollege, _id: '507f1f77bcf86cd799439011', dataSourceNote: 'fixture-private-note', status: 'draft' };
        const report = buildManifestCoverage([archived, manual], [rank]);
        expect(find(report, r.sourceId).state).toBe('protected');
        expect(find(report, n.sourceId).state).toBe('protected');
        expect(find(report, n.sourceId).matches[0]).toMatchObject({ expectedId: false, status: 'draft' });
        expect(JSON.stringify(report)).not.toContain('fixture-private-note');
        expect(find(buildManifestCoverage([rankedCollege], []), r.sourceId).state).toBe('protected');
    });
    it('detects exact aliases/domain collisions and does not use fuzzy names', () => {
        const other = { ...neutralCollege, _id: '507f1f77bcf86cd799439012', name: 'Different Campus', cityName: 'Different city', dataSourceNote: undefined };
        expect(find(buildManifestCoverage([other], []), n.sourceId).state).toBe('conflict');
        expect(find(buildManifestCoverage([{ ...other, _id: '507f1f77bcf86cd799439013', contact: undefined, name: n.name + ' extension', slug: 'other' }], []), n.sourceId).state).toBe('missing');
        const alias = { ...neutralCollege, _id: '507f1f77bcf86cd799439014', name: n.aliases[0], dataSourceNote: undefined };
        expect(find(buildManifestCoverage([alias], []), n.sourceId).state).toBe('protected');
    });
    it('recognizes deterministic ID collisions, exact linked ranking conflict and ambiguous shared stored records', () => {
        expect(find(buildManifestCoverage([{ ...neutralCollege, name: 'Unrelated', contact: undefined, dataSourceNote: undefined }], []), n.sourceId).state).toBe('conflict');
        expect(find(buildManifestCoverage([rankedCollege], [{ ...rank, rank: r.rank + 1 }]), r.sourceId).state).toBe('conflict');
        const overlap = { ...rankedCollege, aliases: [n.name], contact: { website: n.website } };
        const report = buildManifestCoverage([overlap], [rank]);
        expect(find(report, r.sourceId).state).toBe('conflict');
        expect(find(report, n.sourceId).state).toBe('conflict');
    });
    it('checks exact rank-neutral named ranking conflicts and source note URL boundaries', () => {
        expect(find(buildManifestCoverage([], [{ ...rank, collegeName: n.aliases[0] }]), n.sourceId).state).toBe('conflict');
        const wrongLink = { ...neutralCollege, dataSourceNote: neutralCollege.dataSourceNote!.replace(n.locationSource, n.locationSource + '-different') };
        expect(find(buildManifestCoverage([wrongLink], []), n.sourceId).state).toBe('protected');
    });
    it('requires all existing college and ranking permissions', () => {
        const actor = { roles: ['college_manager'], permissions: ['college.read', 'college.update', 'ranking.manage'] };
        expect(() => requireManifestCoverage({ ...actor, roles: ['student'] })).toThrow();
        expect(() => requireManifestCoverage({ ...actor, permissions: ['college.read', 'college.update'] })).toThrow();
        expect(() => requireManifestCoverage({ ...actor, roles: ['super_admin'] })).not.toThrow();
    });
});
