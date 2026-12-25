/** Pure EMI + amortisation maths shared by the UI, server actions and tests. */

export interface EmiInput {
    loanAmount: number;
    annualRatePercent: number;
    tenureMonths: number;
    /** Months before repayment starts. Interest accrues during this period. */
    moratoriumMonths?: number;
    processingFeePercent?: number;
    /** true = simple interest accrued during moratorium is added to principal */
    capitaliseMoratoriumInterest?: boolean;
}

export interface AmortisationRow {
    month: number;
    openingBalance: number;
    emi: number;
    interest: number;
    principal: number;
    closingBalance: number;
}

export interface EmiResult {
    emi: number;
    principal: number;
    moratoriumInterest: number;
    /** Interest charged in the repayment schedule, after the moratorium. */
    repaymentInterest: number;
    /** All interest including moratorium interest, capitalised or separately paid. */
    totalInterest: number;
    /** Cash paid by instalments during the repayment period. */
    repaymentPeriodPayments: number;
    /** Interest paid before repayment when not capitalised. */
    moratoriumInterestPaidSeparately: number;
    /** All principal/interest payments across both periods, excluding fees. */
    totalRepayment: number;
    processingFee: number;
    totalCost: number;
    schedule: AmortisationRow[];
    effectiveTenureMonths: number;
}

const round = (value: number) => Math.round(value * 100) / 100;

export function calculateEmi(input: EmiInput): EmiResult {
    const {
        loanAmount,
        annualRatePercent,
        tenureMonths,
        moratoriumMonths = 0,
        processingFeePercent = 0,
        capitaliseMoratoriumInterest = true,
    } = input;

    if (!Number.isFinite(loanAmount) || loanAmount <= 0 || loanAmount > 50_000_000
        || !Number.isFinite(annualRatePercent) || annualRatePercent < 0 || annualRatePercent > 30
        || !Number.isInteger(tenureMonths) || tenureMonths <= 0 || tenureMonths > 360
        || !Number.isInteger(moratoriumMonths) || moratoriumMonths < 0 || moratoriumMonths > 120
        || !Number.isFinite(processingFeePercent) || processingFeePercent < 0 || processingFeePercent > 10) {
        return {
            emi: 0,
            principal: 0,
            moratoriumInterest: 0,
            repaymentInterest: 0,
            totalInterest: 0,
            repaymentPeriodPayments: 0,
            moratoriumInterestPaidSeparately: 0,
            totalRepayment: 0,
            processingFee: 0,
            totalCost: 0,
            schedule: [],
            effectiveTenureMonths: 0,
        };
    }

    const monthlyRate = annualRatePercent / 12 / 100;

    // Simple interest accrued while the student is still studying.
    const moratoriumInterest = round(loanAmount * monthlyRate * moratoriumMonths);
    const principal = capitaliseMoratoriumInterest ? round(loanAmount + moratoriumInterest) : round(loanAmount);

    const emi =
        monthlyRate === 0
            ? round(principal / tenureMonths)
            : round(
                principal * monthlyRate / -Math.expm1(-tenureMonths * Math.log1p(monthlyRate)),
            );

    const schedule: AmortisationRow[] = [];
    let balance = principal;
    let repaymentInterest = 0;
    let repaymentPeriodPayments = 0;

    for (let month = 1; month <= tenureMonths; month += 1) {
        const interest = round(balance * monthlyRate);
        let principalPaid = Math.max(0, Math.min(round(balance), round(emi - interest)));
        if (month === tenureMonths) principalPaid = round(balance);
        const payment = round(principalPaid + interest);
        const closing = round(Math.max(0, balance - principalPaid));

        schedule.push({
            month,
            openingBalance: round(balance),
            emi: payment,
            interest,
            principal: principalPaid,
            closingBalance: closing,
        });

        repaymentInterest = round(repaymentInterest + interest);
        repaymentPeriodPayments = round(repaymentPeriodPayments + payment);
        balance = closing;
        if (balance <= 0) break;
    }

    const processingFee = round((loanAmount * processingFeePercent) / 100);
    const moratoriumInterestPaidSeparately = capitaliseMoratoriumInterest ? 0 : moratoriumInterest;
    const totalInterest = round(moratoriumInterest + repaymentInterest);
    const totalRepayment = round(repaymentPeriodPayments + moratoriumInterestPaidSeparately);

    return {
        emi,
        principal,
        moratoriumInterest,
        repaymentInterest,
        totalInterest,
        repaymentPeriodPayments,
        moratoriumInterestPaidSeparately,
        totalRepayment,
        processingFee,
        totalCost: round(totalRepayment + processingFee),
        schedule,
        effectiveTenureMonths: schedule.length + moratoriumMonths,
    };
}

export interface RepaymentBudgetInput {
    amount: number;
    monthlyPaymentBudget: number;
    annualRatePercent: number;
    tenureMonths: number;
    moratoriumMonths?: number;
}

export interface RepaymentBudgetResult {
    modelledEmi: number;
    monthlyPaymentBudget: number;
    budgetDifference: number;
    scenarioPrincipal: number;
    scenarioGap: number;
}

/** Fixed-input repayment arithmetic only. No lender-specific eligibility or affordability decision. */
export function estimateRepaymentBudget(input: RepaymentBudgetInput): RepaymentBudgetResult {
    const { amount, monthlyPaymentBudget, annualRatePercent, tenureMonths, moratoriumMonths = 0 } = input;
    if (!Number.isFinite(monthlyPaymentBudget) || monthlyPaymentBudget < 0 || monthlyPaymentBudget > 10_000_000
        || !Number.isFinite(amount) || amount <= 0 || amount > 50_000_000
        || !Number.isFinite(annualRatePercent) || annualRatePercent < 0 || annualRatePercent > 30
        || !Number.isInteger(tenureMonths) || tenureMonths < 6 || tenureMonths > 360
        || !Number.isInteger(moratoriumMonths) || moratoriumMonths < 0 || moratoriumMonths > 120) {
        throw new RangeError('Invalid repayment scenario inputs');
    }
    const result = calculateEmi({ loanAmount: amount, annualRatePercent, tenureMonths, moratoriumMonths });
    // Invert the same fixed-rate annuity, removing the simple capitalised moratorium factor.
    const monthlyRate = annualRatePercent / 1200;
    const budgetCents = Math.floor(monthlyPaymentBudget * 100 + 1e-8) / 100;
    const presentValue = monthlyRate === 0 ? budgetCents * tenureMonths
        : budgetCents * -Math.expm1(-tenureMonths * Math.log1p(monthlyRate)) / monthlyRate;
    let scenarioPrincipal = Math.floor(Math.min(50_000_000, presentValue / (1 + monthlyRate * moratoriumMonths)));
    // Safeguard against cent rounding in the actual EMI calculation.
    if (scenarioPrincipal > 0 && calculateEmi({ loanAmount: scenarioPrincipal, annualRatePercent, tenureMonths, moratoriumMonths }).emi > monthlyPaymentBudget) {
        let low = 0, high = scenarioPrincipal;
        while (low < high) {
            const candidate = Math.ceil((low + high) / 2);
            if (calculateEmi({ loanAmount: candidate, annualRatePercent, tenureMonths, moratoriumMonths }).emi <= monthlyPaymentBudget) low = candidate;
            else high = candidate - 1;
        }
        scenarioPrincipal = low;
    }
    return {
        modelledEmi: result.emi,
        monthlyPaymentBudget,
        budgetDifference: round(monthlyPaymentBudget - result.emi),
        scenarioPrincipal,
        scenarioGap: Math.max(0, round(amount - scenarioPrincipal)),
    };
}
