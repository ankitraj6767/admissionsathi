import { describe, expect, it } from 'vitest';
import manifest from '../../../data/verified/josaa-2026-round5-course-crosswalk.json';
import families from '../../../data/verified/course-degree-families-1.json';
import bridge from '../../../data/verified/josaa-2026-round5-mapping-plan.json';
import { COURSE_SEEDS } from '@/db/seeds/data/course.data';
import { exactJosaaHistoricalCourseCoverage } from '@/lib/josaa-course-crosswalk';
import { parseJeeFilters, queryJeeMainRows, JEE_MAIN_ORCR_PORTAL, JEE_MAIN_ORCR_SOURCE } from '@/lib/jee-main-round5-ranks';

const unique = (values: string[]) => [...new Set(values)].sort();

describe('exact JoSAA source-only course qualification crosswalk', () => {
    it('reconciles canonical title/level/category and explicit four-year JoSAA academic programme bridges without transferring the IIT exam route', () => {
        const family = families.families.find(row => row.label === 'B.Tech')!;
        expect(bridge.importPolicy.targetExamSlug).toBe('jee-advanced');
        expect(manifest.entries.map(entry => entry.canonicalCandidate.slug)).toEqual(['b-tech-cse', 'b-tech-electrical', 'b-tech-mechanical']);
        expect(manifest.sourcePortal).toBe(JEE_MAIN_ORCR_PORTAL);
        expect(manifest.sourceTable).toBe(JEE_MAIN_ORCR_SOURCE);
        expect(manifest).toMatchObject({ year: 2026, round: 5, academicCycle: '2026-27' });
        for (const entry of manifest.entries) {
            const candidate = entry.canonicalCandidate;
            const canonical = family.members.filter(row => row.slug === candidate.slug && row.name === candidate.name &&
                row.level === candidate.level && row.categoryName === candidate.categoryName);
            expect(canonical).toHaveLength(1);
            expect(candidate).toMatchObject({ level: 'Undergraduate', durationMonths: 48, categoryName: 'Engineering' });
            const mappings = bridge.programmeMappings.filter(row =>
                row.canonicalCourseSlug === candidate.slug && row.reportedAcademicProgramName === entry.issuerProgrammeLabel &&
                row.level === candidate.level && row.durationMonths === candidate.durationMonths);
            expect(mappings.length).toBeGreaterThan(0);
            expect(mappings.every(row => canonical[0].relationNames.includes(row.exactRelationProgrammeName))).toBe(true);
            expect(unique(mappings.map(row => row.sourceId))).toEqual(entry.reviewedIdentityProof.mappingSourceIds);
            expect(unique(mappings.map(row => row.exactRelationProgrammeName))).toEqual(entry.reviewedIdentityProof.exactRelationProgrammeNames);
        }
        const cse = manifest.entries[0].canonicalCandidate;
        expect(COURSE_SEEDS.find(row => row.slug === cse.slug)).toMatchObject({
            slug: cse.slug, name: cse.name, level: cse.level, durationMonths: cse.durationMonths,
        });
    });

    it('links exactly eight programme/institute scopes, every actual source control label and all 680 historical pairs, with no personal filters inferred', () => {
        let pairs = 0;
        let scopes = 0;
        for (const entry of manifest.entries) {
            const coverage = exactJosaaHistoricalCourseCoverage({ ...entry.canonicalCandidate, status: 'published', isDeleted: false })!;
            expect(coverage.issuerProgrammeLabel).toBe(entry.issuerProgrammeLabel);
            for (const scope of coverage.scopes) {
                const url = new URL(scope.href, 'https://fixture.invalid');
                expect(url.pathname).toBe('/jee-main-historical-rank-match');
                expect([...url.searchParams.keys()]).toEqual(['scope', 'programme']);
                const filters = parseJeeFilters(Object.fromEntries(url.searchParams));
                expect(filters).toEqual({
                    scope: scope.scope, programme: entry.issuerProgrammeLabel, institute: '', quota: '', seatType: '', genderPool: '', page: 1, invalid: false,
                });
                const first = queryJeeMainRows(filters);
                const rows = Array.from({ length: first.pageCount }, (_, index) => queryJeeMainRows({ ...filters, page: index + 1 }).rows).flat();
                expect(rows).toHaveLength(scope.rankPairs);
                expect(rows.every(row => row.scope === scope.scope && row.programme === entry.issuerProgrammeLabel)).toBe(true);
                expect(new Set(rows.map(row => row.institute)).size).toBe(scope.institutionLabels);
                expect(unique(rows.map(row => row.quota))).toEqual(scope.quotaCodes);
                expect(unique(rows.map(row => row.seatType))).toEqual(scope.seatTypes);
                expect(unique(rows.map(row => row.genderPool))).toEqual(scope.genderPools);
                expect(unique(rows.map(row => row.closingRankList))).toEqual(scope.rankLists);
                const expectedSourceRefs = new Map(rows.map(row => [row.sourceManifest, {
                    file: row.sourceManifest, reviewedOn: row.sourceReviewedOn,
                    sourceTableSha256: row.sourceTableSha256, sourceTableRowCount: row.sourceTableRowCount,
                }]));
                expect([...expectedSourceRefs.values()]).toEqual(scope.sources);
                pairs += rows.length;
                scopes++;
            }
        }
        expect([pairs, scopes]).toEqual([680, 8]);
        expect(manifest.entries[1].scopes.map(scope => scope.scope)).toEqual(['NIT', 'GFTI']);
    });

    it('withholds generic B.Tech, similar branches, fabricated ECE/EEE canonical identities and modified course data entirely', () => {
        const course = { ...manifest.entries[0].canonicalCandidate, status: 'published', isDeleted: false };
        for (const edit of [
            { slug: 'b-tech' }, { name: 'Bachelor of Technology (B.Tech)' }, { categoryName: 'engineering' },
            { name: course.name + ' (AI)' }, { level: 'Integrated' }, { level: ['Undergraduate'] },
            { durationMonths: 60 }, { durationMonths: '48' }, { status: 'draft' }, { status: ['published'] },
            { isDeleted: true }, { isDeleted: [false] }, { isDeleted: undefined },
        ]) expect(exactJosaaHistoricalCourseCoverage({ ...course, ...edit })).toBeNull();
        for (const [slug, name] of [
            ['b-tech-ece', 'B.Tech. in Electronics and Communication Engineering'],
            ['b-tech-eee', 'B.Tech. in Electrical and Electronics Engineering'],
        ]) expect(exactJosaaHistoricalCourseCoverage({ ...course, slug, name })).toBeNull();
        expect(manifest.withheld.map(entry => entry.rankPairs)).toEqual([412, 49]);
        for (const entry of manifest.withheld) {
            const rows = queryJeeMainRows(parseJeeFilters({ programme: entry.issuerProgrammeLabel }));
            expect(rows.total).toBe(entry.rankPairs);
        }
    });
});
