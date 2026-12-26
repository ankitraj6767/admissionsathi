import { describe, expect, it } from 'vitest';
import { blankEducationCostYear, parseEducationCostAmount, calculateEducationCostPlan, calculateEducationCostYear, buildEducationCostCsv, MAX_STUDY_YEARS, type EducationCostYear } from '@/lib/finance/education-cost-planner';

const fullyEntered = (overrides: Partial<EducationCostYear> = {}): EducationCostYear => ({
    tuition: '0', housing: '0', living: '0', studyTravel: '0', oneTime: '0', aid: '0', available: '0', ...overrides,
});

describe('manual multi-year education cost arithmetic', () => {
    it('blank fields are unknown, explicit zero is entered, and exact currency uses integer paise', () => {
        expect(parseEducationCostAmount('')).toEqual({ state: 'missing', paise: null });
        expect(parseEducationCostAmount('   ')).toEqual({ state: 'missing', paise: null });
        expect(parseEducationCostAmount('0')).toEqual({ state: 'entered', paise: 0 });
        expect(parseEducationCostAmount('12.34')).toEqual({ state: 'entered', paise: 1234 });
        expect(parseEducationCostAmount('100000000')).toEqual({ state: 'entered', paise: 10000000000 });
    });

    it.each(['-1', '100000000.01', '12.345', '1e3', 'Infinity', '1,200', '=1+1', '@formula', '₹12', '1'.repeat(40)])('rejects invalid amount %s rather than treating it as zero', value => {
        expect(parseEducationCostAmount(value)).toEqual({ state: 'invalid', paise: null });
    });

    it('computes entered partial subtotals but never a fabricated full total or gap', () => {
        const first = { ...blankEducationCostYear(), tuition: '1000.25', housing: '20.05', aid: '0' };
        const plan = calculateEducationCostPlan([first, blankEducationCostYear()]);
        expect(plan).toMatchObject({ knownCostPaise: 102030, enteredCosts: 2, knownFundingPaise: 0, enteredFunding: 1,
            totalCostPaise: null, totalFundingPaise: null, totalGapPaise: null, missing: 11 });
        expect(plan.years[0]).toMatchObject({ costs: { completePaise: null }, funding: { completePaise: null }, gapPaise: null });
        expect(calculateEducationCostPlan([fullyEntered()])).toMatchObject({ totalCostPaise: 0, totalFundingPaise: 0, totalGapPaise: 0, missing: 0 });
    });

    it('computes exact cash amounts and preserves separate year shortfalls/excess, not an inferred transfer', () => {
        const first = fullyEntered({ tuition: '100.10', housing: '20.20', living: '30.30', studyTravel: '40.40', oneTime: '10.10', aid: '50.05', available: '20.02' });
        expect(calculateEducationCostYear(first)).toMatchObject({ costs: { completePaise: 20110 }, funding: { completePaise: 7007 }, gapPaise: 13103, excessPaise: 0 });
        const plan = calculateEducationCostPlan([first, fullyEntered({ tuition: '100', available: '500' })]);
        expect(plan.totalCostPaise).toBe(30110);
        expect(plan.totalFundingPaise).toBe(57007);
        expect(plan.totalGapPaise).toBe(13103);
        expect(plan.totalExcessPaise).toBe(40000);
    });

    it('bounds years and exports blank unknowns, explicit zeros and only validated numeric values', () => {
        expect(() => calculateEducationCostPlan([])).toThrow();
        expect(() => calculateEducationCostPlan(Array.from({ length: MAX_STUDY_YEARS + 1 }, blankEducationCostYear))).toThrow();
        expect(() => buildEducationCostCsv([blankEducationCostYear()])).toThrow('Enter at least one');
        expect(() => buildEducationCostCsv([{ ...blankEducationCostYear(), tuition: '=HYPERLINK("https://bad")' }])).toThrow('Correct invalid amounts');
        const csv = buildEducationCostCsv([{ ...blankEducationCostYear(), tuition: '100.25', housing: '0' }, fullyEntered({ aid: '1' })]);
        const lines = csv.split('\r\n');
        expect(lines[1]?.split(',').slice(0, 4)).toEqual(['1', '100.25', '0.00', '']);
        expect(lines[1]?.split(',')[9]).toBe('');
        expect(lines[1]).toContain('Incomplete manual estimate');
        expect(lines[2]).toContain('Complete manual estimate');
        expect(csv).not.toMatch(/HYPERLINK|https?:\/\//);
        expect(csv).not.toContain('undefined');
    });
});
