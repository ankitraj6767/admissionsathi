/** Manual education expense planning only. No assumed fees, aid, inflation,
 * salary, loan eligibility or borrowing recommendation. Amounts use integer
 * paise throughout; blank inputs are unknown, never zero. */

export const MAX_STUDY_YEARS = 8;
export const MAX_COST_RUPEES = 100_000_000;
export const COST_FIELDS = [
    { key: 'tuition', label: 'Tuition and compulsory academic fees', hint: 'Use the gross annual billed amount from the exact programme fee notice.' },
    { key: 'housing', label: 'Hostel or rent', hint: 'Enter this year’s accommodation cost; use zero only if none applies.' },
    { key: 'living', label: 'Food, utilities and living expenses', hint: 'Your year’s manual estimate; avoid counting hostel meal charges twice.' },
    { key: 'studyTravel', label: 'Books, travel and other study costs', hint: 'Yearly total for items not already included above.' },
    { key: 'oneTime', label: 'One-time non-refundable costs', hint: 'Admission, equipment or other non-refundable amounts billed this year. Keep refundable deposits separate.' },
] as const;
export const FUND_FIELDS = [
    { key: 'aid', label: 'Confirmed scholarship or grant', hint: 'Only a confirmed amount for this specific year; do not count pending or hoped-for aid.' },
    { key: 'available', label: 'Other funds available this year', hint: 'Funds you can allocate to this year, excluding the same aid counted above. No future salary assumed.' },
] as const;
export const PLANNING_FIELDS = [...COST_FIELDS, ...FUND_FIELDS] as const;
export type EducationCostField = (typeof PLANNING_FIELDS)[number]['key'];
export type EducationCostYear = Record<EducationCostField, string>;

export function blankEducationCostYear(): EducationCostYear {
    return { tuition: '', housing: '', living: '', studyTravel: '', oneTime: '', aid: '', available: '' };
}

type Amount = { state: 'missing' | 'invalid'; paise: null } | { state: 'entered'; paise: number };

export function parseEducationCostAmount(raw: unknown): Amount {
    if (typeof raw !== 'string' || raw.length > 32) return { state: 'invalid', paise: null };
    const value = raw.trim();
    if (!value) return { state: 'missing', paise: null };
    // Deliberately no exponent, currency symbols, grouping, negatives or
    // fractional paise. Explicit 0 is a real entered value.
    const parts = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(value);
    if (!parts) return { state: 'invalid', paise: null };
    const paise = Number(parts[1]) * 100 + Number((parts[2] ?? '').padEnd(2, '0'));
    return Number.isSafeInteger(paise) && paise <= MAX_COST_RUPEES * 100
        ? { state: 'entered', paise } : { state: 'invalid', paise: null };
}

function sumFields(amounts: Record<EducationCostField, Amount>, fields: readonly { key: EducationCostField }[]) {
    let knownPaise = 0, missing = 0, invalid = 0, entered = 0;
    for (const { key } of fields) {
        const amount = amounts[key];
        if (amount.state === 'entered') { knownPaise += amount.paise; entered++; }
        else if (amount.state === 'missing') missing++;
        else invalid++;
    }
    return { knownPaise, missing, invalid, entered, completePaise: !missing && !invalid ? knownPaise : null };
}

export function calculateEducationCostYear(year: EducationCostYear) {
    const amounts = Object.fromEntries(PLANNING_FIELDS.map(({ key }) => [key, parseEducationCostAmount(year[key])])) as Record<EducationCostField, Amount>;
    const costs = sumFields(amounts, COST_FIELDS);
    const funding = sumFields(amounts, FUND_FIELDS);
    const difference = costs.completePaise !== null && funding.completePaise !== null ? costs.completePaise - funding.completePaise : null;
    return {
        amounts, costs, funding,
        missing: costs.missing + funding.missing,
        invalid: costs.invalid + funding.invalid,
        entered: costs.entered + funding.entered,
        gapPaise: difference === null ? null : Math.max(0, difference),
        excessPaise: difference === null ? null : Math.max(0, -difference),
    };
}

export function calculateEducationCostPlan(years: readonly EducationCostYear[]) {
    if (years.length < 1 || years.length > MAX_STUDY_YEARS) throw new Error('Invalid planning year count');
    const results = years.map(calculateEducationCostYear);
    const sum = (selector: (year: (typeof results)[number]) => number) => results.reduce((total, year) => total + selector(year), 0);
    const completeCost = results.every(year => year.costs.completePaise !== null);
    const completeFunds = results.every(year => year.funding.completePaise !== null);
    const complete = completeCost && completeFunds;
    return {
        years: results,
        knownCostPaise: sum(year => year.costs.knownPaise),
        knownFundingPaise: sum(year => year.funding.knownPaise),
        enteredCosts: sum(year => year.costs.entered),
        enteredFunding: sum(year => year.funding.entered),
        missing: sum(year => year.missing), invalid: sum(year => year.invalid),
        totalCostPaise: completeCost ? sum(year => year.costs.knownPaise) : null,
        totalFundingPaise: completeFunds ? sum(year => year.funding.knownPaise) : null,
        // Keep funding timing separate. Excess in one year is not assumed to
        // be transferable to another, so a zero across-years shortfall cannot
        // be manufactured merely by comparing aggregate sums.
        totalGapPaise: complete ? sum(year => year.gapPaise ?? 0) : null,
        totalExcessPaise: complete ? sum(year => year.excessPaise ?? 0) : null,
    };
}

const moneyFormatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
export function educationCostMoney(paise: number) {
    return moneyFormatter.format(paise / 100);
}

const csvMoney = (paise: number | null) => paise === null ? '' : (paise / 100).toFixed(2);
/** Export only validated numbers and fixed editorial text. No free-text or
 * spreadsheet formula values, no IDs or personally identifiable fields. A
 * blank cell denotes missing, not zero. Invalid inputs block export. */
export function buildEducationCostCsv(years: readonly EducationCostYear[]): string {
    const plan = calculateEducationCostPlan(years);
    if (plan.invalid) throw new Error('Correct invalid amounts before exporting.');
    if (!plan.enteredCosts && !plan.enteredFunding) throw new Error('Enter at least one amount.');
    const header = ['Study year', 'Tuition INR', 'Hostel or rent INR', 'Living INR', 'Study and travel INR',
        'One-time non-refundable INR', 'Confirmed aid INR', 'Available other funds INR',
        'Known cost subtotal INR', 'Complete cost INR', 'Known funding subtotal INR', 'Complete funding INR',
        'Uncovered amount INR', 'Unallocated funding INR', 'Missing fields', 'Record status'];
    const rows = plan.years.map((year, index) => [
        index + 1,
        ...PLANNING_FIELDS.map(({ key }) => csvMoney(year.amounts[key].paise)),
        year.costs.entered ? csvMoney(year.costs.knownPaise) : '', csvMoney(year.costs.completePaise),
        year.funding.entered ? csvMoney(year.funding.knownPaise) : '', csvMoney(year.funding.completePaise),
        csvMoney(year.gapPaise), csvMoney(year.excessPaise), year.missing,
        year.missing ? 'Incomplete manual estimate - blank means unknown' : 'Complete manual estimate - not a lender quote',
    ].join(','));
    return [header.join(','), ...rows].join('\r\n') + '\r\n';
}

export function downloadEducationCostCsv(years: readonly EducationCostYear[]): void {
    const blob = new Blob([buildEducationCostCsv(years)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob), anchor = document.createElement('a');
    try {
        anchor.href = url;
        anchor.download = 'admission-sathi-manual-education-costs.csv';
        document.body.appendChild(anchor);
        anchor.click();
    } finally {
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
}
