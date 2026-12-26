import { describe, expect, it } from 'vitest';
import { classifyProgramme, classifyFee, PROGRAMME_MANIFESTS, programmeManifestKey, requireProgrammeCoverage, type ProgrammeCollege, type ProgrammeCourse, type ProgrammeRelation, type ProgrammeCategory } from '@/lib/admin/programme-manifest-coverage';
import { REVIEWED_COHORTS, expectedImportId } from '@/lib/admin/import-review';
import { resolveProgrammeFeeSchedules } from '@/lib/programme-fee-fallback';
import neutral1 from '../../../data/verified/official-institution-identities-1.json';
import neutral2 from '../../../data/verified/official-institution-identities-2.json';
import { slugify } from '@/lib/utils';

const manifests = PROGRAMME_MANIFESTS;
if (!manifests) throw new Error('Fixture manifests unavailable');
const source = manifests.programmes.find(row => row.cohort === '1' && manifests.fees.some(fee => fee.sourceId === row.sourceId && fee.programmeName === row.programme.programmeName))!;
const fee = manifests.fees.find(row => row.sourceId === source.sourceId && row.programmeName === source.programme.programmeName)!;
const institution = REVIEWED_COHORTS.flatMap(cohort => cohort.institutions).find(row => row.sourceId === source.sourceId)!;
const collegeId = expectedImportId('college:' + source.sourceId), courseId = '507f1f77bcf86cd799439011', categoryId = '507f1f77bcf86cd799439012', relationId = '507f1f77bcf86cd799439013';
const college: ProgrammeCollege = { _id: collegeId, name: source.institutionName, slug: slugify(source.institutionName + ' ' + source.city), cityName: source.city, stateName: source.state,
    status: 'published', isDeleted: false, dataSourceNote: '(' + source.sourceId + '): ' + institution.rankingSource + '.', contact: { website: source.officialWebsite }, courses: [courseId] };
const course: ProgrammeCourse = { _id: courseId, slug: source.mapping!.slug, name: source.mapping!.name, category: categoryId, categoryName: 'Fixture category',
    status: 'published', isDeleted: false, level: source.mapping!.level, durationMonths: source.programme.durationMonths, studyModes: source.programme.studyMode ? ['Full Time'] : [] };
const category: ProgrammeCategory = { _id: categoryId, slug: source.mapping!.category, name: 'Fixture category', status: 'active' };
const relation: ProgrammeRelation = { _id: relationId, college: collegeId, course: courseId, collegeName: college.name, collegeSlug: college.slug, courseName: source.programme.programmeName,
    status: 'active', level: source.mapping!.level, durationMonths: source.programme.durationMonths, durationLabel: source.programme.durationLabel, studyMode: source.programme.studyMode ? 'Full Time' : undefined,
    provenance: { sourceId: source.sourceId, programmeSourceUrl: source.programme.programmeSourceUrl, admissionsUrl: source.programme.admissionsUrl, retrievedOn: source.programme.retrievedOn } };
const snapshot = { colleges: [college], courses: [course], categories: [category], relations: [relation] };
describe('programme and fee manifest coverage', () => {
    it('validates exactly the 97 importer-reviewed and 191 source-reference rows plus 55 fee schedules', () => {
        expect(PROGRAMME_MANIFESTS?.programmes).toHaveLength(288);
        expect(PROGRAMME_MANIFESTS?.programmes.filter(p => p.cohort === 'underserved')).toHaveLength(15);
        expect(PROGRAMME_MANIFESTS?.programmes.filter(p => p.cohort === 'rank-neutral')).toHaveLength(156);
        expect(PROGRAMME_MANIFESTS?.programmes.filter(p => p.cohort === 'nongovernment')).toHaveLength(20);
        expect(PROGRAMME_MANIFESTS?.fees).toHaveLength(55);
        expect(PROGRAMME_MANIFESTS?.programmes.filter(row => ['1', '2', '3'].includes(row.cohort) && !row.mapping).map(row => row.programme.programmeName)).toEqual(['B.S. in Physics']);
        expect(new Set(PROGRAMME_MANIFESTS?.programmes.map(programmeManifestKey)).size).toBe(288);
    });
    it('matches exact active stored canonical course, relationship and issuer provenance', () => {
        expect(classifyProgramme(source, snapshot)).toMatchObject({ state: 'stored_exact', relationId, collegeId });
        expect(classifyProgramme(source, { ...snapshot, relations: [{ ...relation, status: 'inactive' }] }).state).toBe('protected');
        expect(classifyProgramme(source, { ...snapshot, relations: [{ ...relation, provenance: { ...relation.provenance, retrievedOn: '2026-12-26' } }] }).state).toBe('protected');
        expect(classifyProgramme(source, { ...snapshot, courses: [{ ...course, durationMonths: 120 }] }).state).toBe('conflict');
    });
    it('reuses public programme fallback only when no all-status relation or college course link exists', () => {
        const empty = { ...snapshot, colleges: [{ ...college, courses: [] }], relations: [] };
        expect(classifyProgramme(source, empty).state).toBe('source_only');
        expect(classifyProgramme(source, { ...empty, relations: [{ ...relation, status: 'archived' }] }).state).toBe('protected');
        expect(classifyProgramme(source, { ...snapshot, relations: [] }).state).toBe('protected');
        expect(classifyProgramme(source, { ...empty, colleges: [{ ...college, courses: [], dataSourceNote: '(wrong)' }] }).state).toBe('conflict');
    });
    it('includes rank-neutral source-only coverage without assuming a NIRF linkage or canonical course mapping', () => {
        const source = PROGRAMME_MANIFESTS!.programmes.find(row => row.cohort === 'rank-neutral')!;
        const identity = [...neutral1.institutions, ...neutral2.institutions].find(row => row.sourceId === source.sourceId)!;
        const neutral: ProgrammeCollege = { _id: expectedImportId('college:' + source.sourceId), name: identity.name, slug: slugify(identity.name + ' ' + identity.city), cityName: identity.city, stateName: identity.state, contact: { website: identity.website }, status: 'published', isDeleted: false, courses: [],
            dataSourceNote: `Official institution identity (${identity.sourceId}): ${identity.governmentSource}. Campus: ${identity.locationSource}. Rank and other metrics not verified.` };
        const snapshot = { colleges: [neutral], courses: [], categories: [], relations: [] };
        expect(source.mapping).toBeUndefined();
        expect(classifyProgramme(source, snapshot).state).toBe('source_only');
        expect(classifyProgramme(source, { ...snapshot, colleges: [{ ...neutral, dataSourceNote: 'different evidence' }] }).state).toBe('conflict');
    });
    it('classifies a third-cohort government health reference only for exact ownership, provenance and no stored relations', () => {
        const source = PROGRAMME_MANIFESTS!.programmes.find(row => row.sourceId === 'issuer-rims-imphal')!;
        const identity = neutral1.institutions.find(row => row.sourceId === source.sourceId)!;
        const profile: ProgrammeCollege = { _id: expectedImportId('college:' + source.sourceId), name: identity.name, slug: slugify(identity.name + ' ' + identity.city), cityName: identity.city, stateName: identity.state, ownership: 'Government', contact: { website: identity.website }, status: 'published', isDeleted: false, courses: [], dataSourceNote: `Official institution identity (${identity.sourceId}): ${identity.governmentSource}. Campus: ${identity.locationSource}. Rank and other metrics not verified.` };
        const fixture = { colleges: [profile], courses: [], categories: [], relations: [] };
        expect(source.mapping).toBeUndefined();
        expect(classifyProgramme(source, fixture).state).toBe('source_only');
        expect(classifyProgramme(source, { ...fixture, colleges: [{ ...profile, ownership: 'Private' }] }).state).toBe('conflict');
        expect(classifyProgramme(source, { ...fixture, colleges: [{ ...profile, courses: ['editor-programme'] }] }).state).toBe('protected');
        expect(classifyProgramme(source, { ...fixture, relations: [{ ...relation, college: profile._id, courseName: source.programme.programmeName, status: 'archived' }] }).state).toBe('protected');
        expect(classifyProgramme(source, { ...fixture, relations: [{ ...relation, college: profile._id, courseName: 'Unrelated programme', status: 'archived' }] }).state).toBe('missing');
    });
    it('keeps missing and ambiguous matches distinct', () => {
        expect(classifyProgramme(source, { ...snapshot, colleges: [] }).state).toBe('missing');
        expect(classifyProgramme(source, { ...snapshot, colleges: [college, { ...college, _id: '507f1f77bcf86cd799439014' }] }).state).toBe('conflict');
        expect(classifyProgramme(source, { ...snapshot, relations: [relation, { ...relation, _id: '507f1f77bcf86cd799439014' }] }).state).toBe('conflict');
    });
    it('distinguishes absent fee field eligible for snapshot from exact stored, empty, changed and invalid fields', () => {
        const row = classifyProgramme(source, snapshot);
        const schedules = resolveProgrammeFeeSchedules({ ...college, cityName: college.cityName ?? undefined, stateName: college.stateName ?? undefined, dataSourceNote: college.dataSourceNote ?? undefined, contact: college.contact ?? undefined }, { ...relation, courseName: relation.courseName! }).schedules;
        expect(schedules.length).toBeGreaterThan(0);
        expect(classifyFee(fee, row, snapshot, [{ _id: relationId, feePresent: false }]).state).toBe('source_only');
        expect(classifyFee(fee, row, snapshot, [{ _id: relationId, feePresent: true, feeEvidence: schedules }]).state).toBe('stored_exact');
        expect(classifyFee(fee, row, snapshot, [{ _id: relationId, feePresent: true, feeEvidence: [] }]).state).toBe('protected');
        expect(classifyFee(fee, row, snapshot, [{ _id: relationId, feePresent: true, feeEvidence: null }]).state).toBe('conflict');
        expect(classifyFee(fee, row, snapshot, [{ _id: relationId, feePresent: true, feeEvidence: schedules.map(s => ({ ...s, evidenceHash: 'a'.repeat(64) })) }]).state).toBe('protected');
        expect(classifyFee(fee, { ...row, state: 'source_only' }, snapshot, []).state).toBe('missing');
    });
    it('requires existing staff catalogue edit and course read permissions', () => {
        expect(() => requireProgrammeCoverage({ roles: ['student'], permissions: ['college.read', 'college.update', 'course.read'] })).toThrow();
        expect(() => requireProgrammeCoverage({ roles: ['super_admin'], permissions: ['college.read', 'college.update'] })).toThrow();
        expect(() => requireProgrammeCoverage({ roles: ['super_admin'], permissions: ['college.read', 'college.update', 'course.read'] })).not.toThrow();
    });
});
