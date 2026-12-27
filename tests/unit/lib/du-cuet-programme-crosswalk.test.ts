import { describe, expect, it } from 'vitest';
import manifest from '../../../data/verified/du-cuet-programme-crosswalk-2026-round1.json';
import programmes from '../../../data/verified/programmes-3.json';
import mappings from '../../../data/verified/programmes-3-mapping.json';
import allocation from '../../../data/verified/du-cuet-2026-round1-scores.json';
import { exactDuHistoricalProgrammeCoverage } from '@/lib/du-cuet-programme-crosswalk';
import { parseDuFilters, queryDuScores } from '@/lib/du-cuet-historical-scores';
import { COURSE_SEEDS } from '@/db/seeds/data/course.data';
import { EXAM_SEEDS } from '@/db/seeds/data/exam.data';

describe('exact historical DU programme source crosswalk', () => {
    it('reconciles every explicit institution, programme, level, duration, reviewed canonical identity and issuer locator', () => {
        expect(manifest.entries.map(entry => entry.historicalAllocation.serial)).toEqual([407, 411, 648]);
        expect(manifest.historicalAllocationSource.sourceUrl).toBe(allocation.sourceUrl);
        expect(manifest.historicalAllocationSource.sourceSha256).toBe(allocation.sourceSha256);
        expect(manifest.historicalAllocationSource.cycle).toBe(allocation.academicCycle);
        expect(manifest.historicalAllocationSource.round).toBe(allocation.round);
        expect(manifest.admissionRouteSource).toMatchObject({
            url: 'https://admission.uod.ac.in/userfiles/downloads/UG-CSAS_26062026.pdf#page=7',
            examFamilySlug: 'cuet-ug', examEdition: 2026, cycle: '2026-27',
        });
        expect(EXAM_SEEDS.find(exam => exam.slug === 'cuet-ug')).toMatchObject({
            name: manifest.admissionRouteSource.examFamilyName,
            shortName: manifest.admissionRouteSource.examFamilyShortName,
            conductingBody: manifest.admissionRouteSource.conductingBody,
        });
        for (const entry of manifest.entries) {
            const institution = programmes.institutions.filter(row =>
                row.sourceId === entry.institution.sourceId && row.name === entry.institution.name &&
                row.city === entry.institution.city && row.state === entry.institution.state && row.officialWebsite === entry.institution.website,
            );
            expect(institution).toHaveLength(1);
            const programme = institution[0].programmes.filter(row =>
                row.programmeName === entry.programme.name && row.level === entry.programme.level &&
                row.durationMonths === entry.programme.durationMonths && row.programmeSourceUrl === entry.programme.sourceUrl &&
                row.admissionsUrl === entry.programme.admissionsUrl && row.retrievedOn === entry.programme.sourceReviewedOn,
            );
            expect(programme).toHaveLength(1);
            const mapping = mappings.programmeMappings.filter(row =>
                row.sourceId === entry.institution.sourceId && row.exactInstitutionName === entry.institution.name &&
                row.exactProgrammeName === entry.programme.name && row.programmeSourceUrl === entry.programme.sourceUrl &&
                row.canonicalCourseSlug === entry.canonicalCandidate.slug && row.canonicalCourseName === entry.canonicalCandidate.name &&
                row.level === entry.canonicalCandidate.level && row.durationMonths === entry.canonicalCandidate.durationMonths &&
                row.categorySlug === entry.canonicalCandidate.categorySlug,
            );
            expect(mapping).toHaveLength(1);
            const row = allocation.rows.filter(raw =>
                raw[2] === entry.historicalAllocation.collegeLabel && raw[3] === entry.historicalAllocation.programmeLabel,
            );
            expect(row).toHaveLength(1);
            expect(row[0].slice(0, 4)).toEqual([
                entry.historicalAllocation.serial, entry.historicalAllocation.sourcePage,
                entry.historicalAllocation.collegeLabel, entry.historicalAllocation.programmeLabel,
            ]);
            expect(programme[0].additionalEvidenceUrls ?? []).toEqual(entry.programme.supportingSourceUrls);
        }
    });

    it('keeps only exact published scalar course identities and generates one literal explorer row, not a cross-programme result', () => {
        for (const entry of manifest.entries) {
            const course = { ...entry.canonicalCandidate, status: 'published', isDeleted: false };
            const result = exactDuHistoricalProgrammeCoverage(course);
            expect(result).toHaveLength(1);
            const link = new URL(result[0].explorerHref, 'https://example.invalid');
            expect(link.pathname).toBe('/du-cuet-historical-scores');
            const filters = parseDuFilters(Object.fromEntries(link.searchParams));
            expect(filters.invalid).toBe(false);
            const historical = queryDuScores(filters);
            expect(historical.total).toBe(1);
            expect(historical.rows[0].serial).toBe(entry.historicalAllocation.serial);
            expect(historical.rows[0].category).toBe('UR');
            expect(result[0].historicalSourceUrl).toBe(`${allocation.sourceUrl}#page=${entry.historicalAllocation.sourcePage}`);
            for (const edit of [
                { slug: course.slug + '-other' }, { name: course.name + ' elsewhere' }, { level: [course.level] },
                { level: 'Postgraduate' }, { durationMonths: 36 }, { durationMonths: '48' },
                { status: 'draft' }, { status: ['published'] }, { isDeleted: true }, { isDeleted: [false] }, { isDeleted: undefined },
            ]) expect(exactDuHistoricalProgrammeCoverage({ ...course, ...edit })).toEqual([]);
        }
    });

    it('withholds LSR B.Com honours duration conflict and keeps integrated B.El.Ed separate', () => {
        const seed = COURSE_SEEDS.find(course => course.slug === 'b-com-hons');
        expect(seed?.durationMonths).toBe(36);
        expect(manifest.withheld[0]).toMatchObject({
            canonicalCourseSlug: 'b-com-hons', reviewedInstitutionDurationMonths: 48, legacySeedDurationMonths: 36,
        });
        const reviewed = mappings.programmeMappings.find(mapping => mapping.sourceId === 'IR-C-C-6415' && mapping.canonicalCourseSlug === 'b-com-hons');
        expect(reviewed?.durationMonths).toBe(48);
        expect(exactDuHistoricalProgrammeCoverage({ ...seed, status: 'published', isDeleted: false })).toEqual([]);
        const education = manifest.entries.find(entry => entry.canonicalCandidate.slug === 'b-el-ed')!;
        expect(education.canonicalCandidate.level).toBe('Integrated');
        expect(exactDuHistoricalProgrammeCoverage({
            ...education.canonicalCandidate, level: 'Undergraduate', status: 'published', isDeleted: false,
        })).toEqual([]);
    });
});
