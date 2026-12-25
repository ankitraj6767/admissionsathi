import { describe, expect, it } from 'vitest';
import {
    homeScholarshipDaysLeft,
    homeScholarshipEligibilityFilter,
    isHomeScholarshipEligible,
    selectHomeScholarships,
} from '../../../src/config/home-scholarships';
import { SCHOLARSHIP_SEEDS } from '../../../src/db/seeds/data/finance.data';

const justBeforeClose = new Date('2026-12-31T18:29:59.999Z');
const justAfterClose = new Date('2026-12-31T18:30:00.000Z');
const future = new Date('2027-01-02T00:00:00.000Z');
const pragati = SCHOLARSHIP_SEEDS.find(({ slug }) => slug === 'pragati-scholarship-girls')!;
const saksham = SCHOLARSHIP_SEEDS.find(({ slug }) => slug === 'saksham-scholarship')!;
const sample = SCHOLARSHIP_SEEDS.find(({ slug }) => slug === 'national-merit-professional-courses')!;
const curated = { ...sample, provider: 'Independent Authorised Foundation' };

describe('homepage scholarship eligibility', () => {
    it('uses the inclusive IST calendar day for stored and cached deadlines', () => {
        expect(homeScholarshipDaysLeft('2026-12-31', justBeforeClose)).toBe(0);
        expect(homeScholarshipDaysLeft(new Date('2026-12-30T18:30:00Z'), justBeforeClose)).toBe(0);
        expect(homeScholarshipDaysLeft('2026-12-31', justAfterClose)).toBeNull();
        expect(homeScholarshipDaysLeft('2026-12-30T18:29:59.999Z', justBeforeClose)).toBeNull();
        expect(homeScholarshipDaysLeft('not-a-date', justBeforeClose)).toBeNull();
        expect(homeScholarshipDaysLeft(undefined, justBeforeClose)).toBeNull();
    });

    it('uses the published NSP student deadline for only the two exact verified seed identities', () => {
        for (const row of [pragati, saksham]) {
            expect(isHomeScholarshipEligible({ ...row, applicationDeadline: '2024-01-01' }, justBeforeClose)).toBe(true);
            expect(isHomeScholarshipEligible({ ...row, applicationDeadline: future }, justAfterClose)).toBe(false);
        }
        const cleaned={slug:pragati.slug,name:pragati.name, provider:'AICTE',applicationUrl:'https://scholarships.gov.in/All-Scholarships',
            detailsHtml:'<p>Check the National Scholarship Portal for current academic-year guidelines, eligibility, benefit amount and dates.</p>',
            description:pragati.name+'. Official scheme information is available on the National Scholarship Portal.'};
        expect(isHomeScholarshipEligible(cleaned,justBeforeClose)).toBe(true);
        expect(isHomeScholarshipEligible({...cleaned,detailsHtml:'Edited independently'},justBeforeClose)).toBe(false);
        expect(isHomeScholarshipEligible(pragati, new Date('2026-05-31T18:29:59.999Z'))).toBe(false);
        expect(isHomeScholarshipEligible(pragati, new Date('2026-05-31T18:30:00.000Z'))).toBe(true);
        expect(isHomeScholarshipEligible({ ...pragati, provider: 'Independent Foundation', applicationDeadline: future }, justAfterClose)).toBe(true);
    });

    it('discards demos, expired, missing, and null rows before taking the configured limit', () => {
        const valid = { ...curated, applicationDeadline: future };
        const expired = { ...curated, applicationDeadline: new Date('2026-12-30') };
        expect(selectHomeScholarships([null, expired, { ...sample, applicationDeadline: future }, curated, valid], 1, justBeforeClose)).toEqual([valid]);
        expect(selectHomeScholarships([{ ...curated, applicationDeadline: '2026-12-31' }, { ...pragati }, valid], 3, justAfterClose)).toEqual([valid]);
    });

    it('pushes the same precise cutoff and exact demo identities into the automatic query', () => {
        const before = homeScholarshipEligibilityFilter(justBeforeClose).$or;
        const after = homeScholarshipEligibilityFilter(justAfterClose).$or;
        expect(before[0]).toEqual({
            applicationDeadline: { $gte: new Date('2026-12-30T18:30:00.000Z') },
            $nor: SCHOLARSHIP_SEEDS.map(({ slug, name, provider }) => ({ slug, name, provider })),
        });
        expect(before.slice(1,3)).toEqual([pragati, saksham].map(({ slug, name, provider }) => ({ slug, name, provider })));
        expect(before.slice(3)).toHaveLength(2);
        expect(before.slice(3).every(r=>'provider' in r && r.provider==='AICTE')).toBe(true);
        expect(after).toEqual([{ ...before[0], applicationDeadline: { $gte: justAfterClose } }]);
    });
});
