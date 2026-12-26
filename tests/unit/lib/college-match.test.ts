import { describe, expect, it } from 'vitest';
import {
    budgetStatus, collegeMatchHref, directoryHrefFromMatch, EMPTY_MATCH_PREFERENCES,
    getVerifiedAnnualFee, explicitAnnualTuitionSource, matchPreferenceLabels, parseCollegeMatchQuery,
    validateCollegeMatchPreferences, type MatchOptions,
} from '@/lib/college-match';

const options: MatchOptions = {
    disciplines: [{ value: 'engineering', label: 'Engineering' }],
    states: [{ value: 'delhi', label: 'Delhi' }, { value: 'maharashtra', label: 'Maharashtra' }],
    cities: [{ value: 'mumbai', label: 'Mumbai', state: 'maharashtra', stateLabel: 'Maharashtra' }],
    ownership: ['Government', 'Private'],
};

describe('transparent college matcher', () => {
    it('accepts optional preferences and a zero annual target without treating zero as unspecified', () => {
        const query = parseCollegeMatchQuery({ run: '1', discipline: 'engineering', state: 'maharashtra', city: 'mumbai', budget: '0', page: '2' });
        expect(query).toMatchObject({ submitted: true, page: 2, issues: [], preferences: { discipline: 'engineering', state: 'maharashtra', city: 'mumbai', annualBudget: 0 } });
        expect(validateCollegeMatchPreferences(query.preferences, options)).toEqual([]);
        expect(parseCollegeMatchQuery({}).submitted).toBe(false);
    });

    it('rejects repeated, malformed and unsupported preference values rather than silently broadening a search', () => {
        const query = parseCollegeMatchQuery({ discipline: ['engineering', 'medicine'], city: '../admin', budget: '10000000.5', page: '9999' });
        expect(query.issues).toHaveLength(3);
        expect(query.page).toBe(1000);
        expect(validateCollegeMatchPreferences({ ...EMPTY_MATCH_PREFERENCES, city: 'mumbai', state: 'delhi', discipline: 'missing' }, options)).toEqual([
            'This discipline is not currently available in the published catalogue.', 'Choose a city in the selected state.',
        ]);
    });

    it('preserves directory discipline, location and ownership filters without using its unverified raw fee filter', () => {
        const preferences = { discipline: 'engineering', state: 'maharashtra', city: 'mumbai', ownership: 'Government', annualBudget: 100000 };
        expect(collegeMatchHref(preferences, 3)).toBe('/college-match?run=1&discipline=engineering&state=maharashtra&city=mumbai&ownership=Government&budget=100000&page=3');
        expect(directoryHrefFromMatch(preferences)).toBe('/colleges?category=engineering&state=maharashtra&city=mumbai&ownership=Government');
        expect(matchPreferenceLabels(preferences, options)).toEqual(['Discipline: Engineering', 'State: Maharashtra', 'City: Mumbai', 'Ownership: Government']);
    });

    it('requires explicit fee-source verification, a valid INR range and the editor verification flag', () => {
        const source = { isVerified: true, dataSourceNote: 'Annual tuition fee source verified: https://university.edu.in/admissions/fees', feeRange: { min: 0, max: 100000, currency: 'INR' } };
        expect(getVerifiedAnnualFee(source)).toEqual({ min: 0, max: 100000 });
        expect(getVerifiedAnnualFee({ ...source, dataSourceNote: 'NIRF ranking 2025 verified: https://ranking.test/' })).toBeNull();
        expect(getVerifiedAnnualFee({ ...source, dataSourceNote: 'Annual tuition fee source verified: https://example.com/fees' })).toBeNull();
        expect(getVerifiedAnnualFee({ ...source, dataSourceNote: 'Annual tuition fee source verified: https://university.edu.in/fees. Demonstration data' })).toBeNull();
        expect(getVerifiedAnnualFee({ ...source, isVerified: false })).toBeNull();
        expect(getVerifiedAnnualFee({ ...source, feeRange: { min: 0, currency: 'INR' } })).toBeNull();
        expect(getVerifiedAnnualFee({ ...source, feeRange: { min: 100000, max: 0, currency: 'INR' } })).toBeNull();
        expect(getVerifiedAnnualFee({ ...source, feeRange: { min: 0, max: 500, currency: 'USD' } })).toBeNull();
    });

    it('requires the same complete explicit tuition source token used for sorting and linking', () => {
        const base = { isVerified: true, feeRange: { min: 0, max: 0, currency: 'INR' } };
        const valid = 'Institution source reviewed.\nAnnual tuition fee source verified: https://official.edu.in/files/Fee%20Schedule.pdf\nOther source details.';
        expect(explicitAnnualTuitionSource(valid)).toBe('https://official.edu.in/files/Fee%20Schedule.pdf');
        expect(getVerifiedAnnualFee({ ...base, dataSourceNote: valid })).toEqual({ min: 0, max: 0 });
        for (const note of [
            'Annual fee source verified: https://official.edu.in/fees',
            'Annual tuition fee source verified: https://official.edu.in@other.edu.in/fees',
            'Annual tuition fee source verified: https://official.edu.in:8443/fees',
            'Annual tuition fee source verified: https://issuer.internal/fees',
            'Annual tuition fee source verified: https://issuer.test/fees',
            'Annual tuition fee source verified: https://official.edu.in/fees?token=opaque',
            'Annual tuition fee source verified: https://official.edu.in/fees#private',
            'Annual tuition fee source verified: https://official.edu.in%40other.edu.in/fees',
            'Annual tuition fee source verified: https://official.edu.in\\other.edu.in/fees',
            'Annual tuition fee source verified: https://official.edu.in/fees%zz',
            'Annual tuition fee source verified: https://official.edu.in/fees provisional',
            'No Annual tuition fee source verified: https://official.edu.in/fees',
            'Annual tuition fee source verified: https://official.edu.in/fees\nPer semester fees',
        ]) {
            expect(explicitAnnualTuitionSource(note)).toBeNull();
            expect(getVerifiedAnnualFee({ ...base, dataSourceNote: note })).toBeNull();
        }
    });

    it('never converts unverified fee ranges into budget fits or interprets no preference as a zero budget', () => {
        expect(budgetStatus(null, 100000)).toBe('unknown');
        expect(budgetStatus(null, null)).toBe('no-target');
        expect(budgetStatus({ min: 0, max: 0 }, 0)).toBe('within');
        expect(budgetStatus({ min: 80000, max: 100000 }, 100000)).toBe('within');
        expect(budgetStatus({ min: 80000, max: 150000 }, 100000)).toBe('partial');
        expect(budgetStatus({ min: 120000, max: 180000 }, 100000)).toBe('above');
    });
});
