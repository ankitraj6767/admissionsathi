import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSupplementalPlacementInputs, validateSupplementalPlacementEvidence } from './validate-nirf-placement-evidence-cohort2.mjs';
import { exactPlacementIdentity, renderPlacementEvidenceHtml } from './validate-nirf-placement-evidence.mjs';

const { supplemental, original, catalog } = loadSupplementalPlacementInputs();
test('11 additional exact official NIRF identities, 24 programme rows distinct from primary cohort', () => {
    assert.deepEqual(validateSupplementalPlacementEvidence(supplemental, original, catalog), { institutions: 11, cohorts: 24 });
    assert.equal(new Set(supplemental.institutions.map(i => i.sourceCategory)).size, 7);
    assert.equal(supplemental.institutions.flatMap(i => i.cohorts).filter(r => r.graduationAcademicYear === '2022-23').length, 2);
});
test('rejects identity, category/path, source ID, year and fabricated institution-wide metrics', () => {
    for (const mutate of [
        d => { d.institutions[0].city = 'Wrong'; },
        d => { d.institutions[0].sourceId = 'IR-E-U-9999'; },
        d => { d.institutions[0].sourceUrl = 'https://example.org/fake.pdf'; },
        d => { d.institutions[8].sourceCategory = 'Engineering'; },
        d => { d.institutions[0].cohorts[0].graduationAcademicYear = '2025-26'; },
        d => { d.institutions[0].cohorts[0].placementSharePercent = 100; },
        d => { d.institutions[0].averageSalaryInr = 9999999; },
        d => { d.institutions[0].cohorts[0].placed = 9999; },
    ]) {
        const d = structuredClone(supplemental); mutate(d);
        assert.throws(() => validateSupplementalPlacementEvidence(d, original, catalog));
    }
    const duplicate = structuredClone(supplemental);
    duplicate.institutions[0] = original.institutions[0];
    assert.throws(() => validateSupplementalPlacementEvidence(duplicate, original, catalog), /duplicate primary/);
});
test('historical and very small cohorts retain real denominators and scoped salary', () => {
    const iisc = supplemental.institutions.find(i => i.sourceId === 'IR-O-U-0220');
    const ug = iisc.cohorts.find(r => r.programmeGroup === 'UG 4 years');
    assert.deepEqual([ug.graduatingInMinimumTime, ug.placed, ug.selectedForHigherStudies, ug.medianAnnualSalaryInr, ug.placementSharePercent], [96, 1, 95, 300000, 1.04]);
    assert.match(ug.notes, /one placed graduate/);
    const jipmer = supplemental.institutions.find(i => i.sourceId === 'IR-D-U-0368');
    assert.equal(jipmer.cohorts[0].graduationAcademicYear, '2022-23');
    assert.match(jipmer.cohorts[0].notes, /no 2023-24 row/);
    const nls = supplemental.institutions.find(i => i.sourceId === 'IR-L-U-0238');
    assert.deepEqual(nls.cohorts.map(r => r.programmeGroup), ['UG 5 years', 'PG 1 year']);
    assert.equal(nls.cohorts[1].medianAnnualSalaryInr, 700000);
    const html = renderPlacementEvidenceHtml(iisc);
    assert.match(html, /Median annual salary of placed graduates/);
    assert.match(html, /not a participation-based placement rate/);
    assert.match(html, /nirfpdfcdn\/2025\/pdf\/University\/IR-O-U-0220.pdf/);
});
test('exact imported profile marker for every new source, non-exact profile cannot match', () => {
    for (const i of supplemental.institutions) {
        const profile = { name: i.institutionName, cityName: i.city, stateName: i.state, contact: { website: i.officialWebsite }, status: 'published', isDeleted: false,
            dataSourceNote: 'NIRF profile (' + i.sourceId + '), ' + i.rankingSource + '. Historical source.' };
        assert(exactPlacementIdentity(profile, i));
        assert(!exactPlacementIdentity({ ...profile, dataSourceNote: profile.dataSourceNote.replace(i.rankingSource, i.rankingSource + '?spoof=1') }, i));
        assert(!exactPlacementIdentity({ ...profile, contact: { website: 'https://example.org/' } }, i));
    }
});
