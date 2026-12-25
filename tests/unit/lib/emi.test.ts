import { describe, expect, it } from 'vitest';
import { calculateEmi, estimateRepaymentBudget } from '@/lib/finance/emi';

describe('calculateEmi', () => {
    it('computes the standard EMI for a plain loan', () => {
        const result = calculateEmi({
            loanAmount: 1_000_000,
            annualRatePercent: 10,
            tenureMonths: 84,
        });

        // Textbook EMI for 10L @ 10% over 84 months ≈ ₹16,601
        expect(result.emi).toBeGreaterThan(16_590);
        expect(result.emi).toBeLessThan(16_615);
        expect(result.principal).toBe(1_000_000);
        expect(result.moratoriumInterest).toBe(0);
        expect(result.processingFee).toBe(0);
        expect(result.schedule).toHaveLength(84);
        expect(result.effectiveTenureMonths).toBe(84);
    });

    it('keeps total repayment = principal + total interest and total cost includes the fee', () => {
        const result = calculateEmi({
            loanAmount: 800_000,
            annualRatePercent: 11.25,
            tenureMonths: 60,
            processingFeePercent: 1,
        });

        expect(result.totalRepayment).toBeCloseTo(result.principal + result.totalInterest, 2);
        expect(result.processingFee).toBeCloseTo(8_000, 2);
        expect(result.totalCost).toBeCloseTo(result.totalRepayment + result.processingFee, 2);
        expect(result.totalInterest).toBeGreaterThan(0);
    });

    it('amortises fully — the final closing balance is zero', () => {
        const result = calculateEmi({
            loanAmount: 450_000,
            annualRatePercent: 9.5,
            tenureMonths: 36,
        });

        const last = result.schedule.at(-1);
        expect(last?.month).toBe(36);
        expect(last?.closingBalance).toBe(0);
    });

    it('produces a schedule whose interest sums to totalInterest and principal sums to the principal', () => {
        const result = calculateEmi({
            loanAmount: 250_000,
            annualRatePercent: 12,
            tenureMonths: 24,
        });

        const interestSum = result.schedule.reduce((acc, row) => acc + row.interest, 0);
        const principalSum = result.schedule.reduce((acc, row) => acc + row.principal, 0);

        expect(interestSum).toBeCloseTo(result.totalInterest, 1);
        expect(principalSum).toBeCloseTo(result.principal, 1);
    });

    it('opening balance of each row equals the previous closing balance', () => {
        const { schedule } = calculateEmi({
            loanAmount: 300_000,
            annualRatePercent: 8.75,
            tenureMonths: 18,
        });

        for (let i = 1; i < schedule.length; i += 1) {
            expect(schedule[i]!.openingBalance).toBeCloseTo(schedule[i - 1]!.closingBalance, 2);
        }
    });

    describe('moratorium handling', () => {
        it('accrues simple interest and capitalises it into the principal by default', () => {
            const loanAmount = 600_000;
            const annualRatePercent = 10;
            const moratoriumMonths = 12;
            const result = calculateEmi({
                loanAmount,
                annualRatePercent,
                tenureMonths: 60,
                moratoriumMonths,
            });

            const expectedMoratoriumInterest =
                loanAmount * (annualRatePercent / 12 / 100) * moratoriumMonths;

            expect(result.moratoriumInterest).toBeCloseTo(expectedMoratoriumInterest, 2);
            expect(result.principal).toBeCloseTo(loanAmount + expectedMoratoriumInterest, 2);
            expect(result.effectiveTenureMonths).toBe(result.schedule.length + moratoriumMonths);
        });

        it('does not capitalise when capitaliseMoratoriumInterest is false', () => {
            const result = calculateEmi({
                loanAmount: 600_000,
                annualRatePercent: 10,
                tenureMonths: 60,
                moratoriumMonths: 12,
                capitaliseMoratoriumInterest: false,
            });

            expect(result.moratoriumInterest).toBeGreaterThan(0);
            expect(result.principal).toBe(600_000);
        });

        it('a moratorium raises the EMI when interest is capitalised', () => {
            const base = { loanAmount: 600_000, annualRatePercent: 10, tenureMonths: 60 };
            const withoutMoratorium = calculateEmi(base);
            const withMoratorium = calculateEmi({ ...base, moratoriumMonths: 12 });

            expect(withMoratorium.emi).toBeGreaterThan(withoutMoratorium.emi);
        });

        it('zero moratorium months accrue no moratorium interest', () => {
            const result = calculateEmi({
                loanAmount: 600_000,
                annualRatePercent: 10,
                tenureMonths: 60,
                moratoriumMonths: 0,
            });

            expect(result.moratoriumInterest).toBe(0);
            expect(result.principal).toBe(600_000);
        });
    });

    describe('edge cases', () => {
        it('handles a zero-interest loan as a straight principal split', () => {
            const result = calculateEmi({
                loanAmount: 120_000,
                annualRatePercent: 0,
                tenureMonths: 12,
            });

            expect(result.emi).toBe(10_000);
            expect(result.totalInterest).toBe(0);
            expect(result.moratoriumInterest).toBe(0);
            expect(result.totalRepayment).toBe(120_000);
            expect(result.schedule).toHaveLength(12);
            expect(result.schedule.every((row) => row.interest === 0)).toBe(true);
            expect(result.schedule.at(-1)?.closingBalance).toBe(0);
        });

        it('returns an empty result for a non-positive loan amount', () => {
            const result = calculateEmi({ loanAmount: 0, annualRatePercent: 10, tenureMonths: 60 });

            expect(result).toMatchObject({
                emi: 0,
                principal: 0,
                totalInterest: 0,
                totalRepayment: 0,
                totalCost: 0,
                effectiveTenureMonths: 0,
            });
            expect(result.schedule).toEqual([]);
        });

        it('returns an empty result for a non-positive tenure', () => {
            const result = calculateEmi({ loanAmount: 500_000, annualRatePercent: 10, tenureMonths: 0 });

            expect(result.emi).toBe(0);
            expect(result.schedule).toHaveLength(0);
        });

        it('handles a single-month tenure', () => {
            const result = calculateEmi({
                loanAmount: 100_000,
                annualRatePercent: 12,
                tenureMonths: 1,
            });

            expect(result.schedule).toHaveLength(1);
            expect(result.schedule[0]!.closingBalance).toBe(0);
            expect(result.totalInterest).toBeCloseTo(1_000, 2);
        });
    });
});

describe('full-period cost', () => {
    it.each([true, false])('includes moratorium interest exactly once with capitalisation=%s', (capitaliseMoratoriumInterest) => {
        const input = { loanAmount: 600_000, annualRatePercent: 10, tenureMonths: 60, moratoriumMonths: 12, processingFeePercent: 1, capitaliseMoratoriumInterest };
        const result = calculateEmi(input);
        const schedulePayments = result.schedule.reduce((sum, row) => sum + row.emi, 0);
        expect(result.moratoriumInterest).toBe(60_000);
        expect(result.totalInterest).toBeCloseTo(result.repaymentInterest + result.moratoriumInterest, 2);
        expect(result.repaymentPeriodPayments).toBeCloseTo(schedulePayments, 2);
        expect(result.moratoriumInterestPaidSeparately).toBe(capitaliseMoratoriumInterest ? 0 : 60_000);
        expect(result.totalRepayment).toBeCloseTo(input.loanAmount + result.totalInterest, 2);
        expect(result.totalRepayment).toBeCloseTo(schedulePayments + result.moratoriumInterestPaidSeparately, 2);
        expect(result.totalCost).toBeCloseTo(result.totalRepayment + result.processingFee, 2);
        expect(result.schedule.at(-1)?.closingBalance).toBe(0);
    });

    it('rejects invalid input rather than generating an unbounded schedule or non-finite result', () => {
        const base = { loanAmount: 500000, annualRatePercent: 10, tenureMonths: 60 };
        for (const patch of [{ loanAmount: Infinity }, { annualRatePercent: NaN }, { annualRatePercent: -1 }, { tenureMonths: 361 }, { tenureMonths: 12.5 }, { moratoriumMonths: 121 }, { processingFeePercent: -1 }]) {
            expect(calculateEmi({ ...base, ...patch }).schedule).toEqual([]);
        }
    });

    it('handles a very small positive rate without unstable denominator', () => {
        const result = calculateEmi({ loanAmount: 120000, annualRatePercent: 0.00000001, tenureMonths: 12 });
        expect(result.emi).toBeCloseTo(10000, 2);
        expect(result.schedule.at(-1)?.closingBalance).toBe(0);
    });
});

describe('estimateRepaymentBudget', () => {
    const base = { amount: 500000, monthlyPaymentBudget: 10000, annualRatePercent: 10, tenureMonths: 84, moratoriumMonths: 12 };
    it('uses the same EMI formula and includes capitalised moratorium interest in the scenario', () => {
        const result = estimateRepaymentBudget(base);
        expect(result.modelledEmi).toBe(calculateEmi({ loanAmount: base.amount, annualRatePercent: base.annualRatePercent, tenureMonths: base.tenureMonths, moratoriumMonths: base.moratoriumMonths }).emi);
        const model = calculateEmi({ loanAmount: result.scenarioPrincipal, annualRatePercent: base.annualRatePercent, tenureMonths: base.tenureMonths, moratoriumMonths: base.moratoriumMonths });
        expect(model.emi).toBeLessThanOrEqual(base.monthlyPaymentBudget);
        expect(result.budgetDifference).toBeCloseTo(base.monthlyPaymentBudget - result.modelledEmi, 2);
        expect(estimateRepaymentBudget({ ...base, moratoriumMonths: 0 }).scenarioPrincipal).toBeGreaterThan(result.scenarioPrincipal);
    });

    it('does not return sanction amounts, collateral decisions or credit bands', () => {
        const result = estimateRepaymentBudget(base);
        for (const forbidden of ['maxEligibleAmount', 'requiresCollateral', 'recommendedAmount', 'band', 'affordableEmi']) expect(result).not.toHaveProperty(forbidden);
    });

    it('handles zero budget/rate and does not pretend a funding gap is covered', () => {
        const zero = estimateRepaymentBudget({ ...base, monthlyPaymentBudget: 0 });
        expect(zero.scenarioPrincipal).toBe(0); expect(zero.scenarioGap).toBe(base.amount);
        const interestFree = estimateRepaymentBudget({ ...base, annualRatePercent: 0, tenureMonths: 60, monthlyPaymentBudget: 5000 });
        expect(interestFree.scenarioPrincipal).toBe(300000);
        expect(interestFree.scenarioGap).toBe(200000);
    });

    it('uses the selected assumptions rather than provider thresholds and rejects invalid inputs', () => {
        expect(estimateRepaymentBudget({ ...base, annualRatePercent: 15 }).scenarioPrincipal).toBeLessThan(estimateRepaymentBudget(base).scenarioPrincipal);
        expect(estimateRepaymentBudget({ ...base, monthlyPaymentBudget: 20000 }).scenarioPrincipal).toBeGreaterThan(estimateRepaymentBudget(base).scenarioPrincipal);
        expect(() => estimateRepaymentBudget({ ...base, monthlyPaymentBudget: NaN })).toThrow();
        expect(() => estimateRepaymentBudget({ ...base, tenureMonths: 500 })).toThrow();
        expect(() => estimateRepaymentBudget({ ...base, annualRatePercent: -1 })).toThrow();
    });
});
