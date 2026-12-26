import {
    BUDGET_STATUS_LABELS, collegeMatchHref, explicitAnnualTuitionSource, getVerifiedAnnualFee, budgetStatus,
    MATCH_MAX_ANNUAL_BUDGET, type BudgetStatus, type MatchCollege, type MatchPreferences,
} from './college-match';

/** UI validation matches the existing parser: blank or whole INR rupees in range. */
export function validBudgetDraft(value: string): boolean {
    return value === '' || (/^\d{1,8}$/.test(value) && Number(value) <= MATCH_MAX_ANNUAL_BUDGET);
}
export function exactAnnualRupees(value: number): string {
    return `₹ ${value.toLocaleString('en-IN', { maximumFractionDigits: 20 })}`;
}

/** Group the page in its existing result order; never rerank/filter the algorithm. */
export function matchPageGroups(colleges: readonly MatchCollege[], hasBudget: boolean): { status: BudgetStatus; colleges: MatchCollege[] }[] {
    const groups: { status: BudgetStatus; colleges: MatchCollege[] }[] = [];
    for (const college of colleges) {
        const status = hasBudget ? college.budgetStatus : 'no-target';
        const previous = groups.at(-1);
        if (previous?.status === status) previous.colleges.push(college);
        else groups.push({ status, colleges: [college] });
    }
    return groups;
}

export const BUDGET_GROUP_DESCRIPTIONS: Record<BudgetStatus, string> = {
    within: 'The full recorded annual tuition range falls within your target; additional expenses may be separate.',
    partial: 'The recorded range overlaps your target. Confirm the exact programme fee and other costs.',
    unknown: 'A complete explicitly verified annual tuition range is not recorded. These colleges remain in the shortlist.',
    above: 'The lower end of the recorded annual tuition range is above your target. These colleges are still shown.',
    'no-target': 'Alphabetical published institutions for the selected discipline, location and ownership.',
};
export function matchGroupLabel(status: BudgetStatus) {
    return status === 'no-target' ? 'Published institutions' : BUDGET_STATUS_LABELS[status];
}

/** Link only the fee citation already present in a verified annual range. This
 * is editor-recorded provenance, not a new independent verification claim. */
export function verifiedFeeSourceHref(college: MatchCollege): string | null {
    if (!college.annualFee) return null;
    return explicitAnnualTuitionSource(college.sourceNote);
}

/** Defense in depth for an inconsistent/stale serialized result: the amount
 * cannot be treated as annual tuition if its explicit source is no longer
 * acceptable. Keep the college visible and recompute the display status. */
export function validateMatchCollegeFee(college: MatchCollege, target: number | null): MatchCollege {
    const annualFee = college.annualFee ? getVerifiedAnnualFee({
        isVerified: true, dataSourceNote: college.sourceNote ?? undefined,
        feeRange: { ...college.annualFee, currency: 'INR' },
    }) : null;
    return { ...college, annualFee, budgetStatus: budgetStatus(annualFee, target) };
}

export function matchResultsHref(preferences: MatchPreferences, page = 1) {
    return collegeMatchHref(preferences, page) + '#match-results';
}
/** Budget is a sort preference and never restricts matches. Only widen actual
 * discipline/location/ownership filters that the student selected. */
export function broadenMatchChoices(preferences: MatchPreferences): { label: string; href: string }[] {
    const choices: { label: string; href: string }[] = [];
    if (preferences.city || preferences.state) choices.push({ label: 'Search any location', href: matchResultsHref({ ...preferences, city: '', state: '' }) });
    if (preferences.discipline) choices.push({ label: 'Search any discipline', href: matchResultsHref({ ...preferences, discipline: '' }) });
    if (preferences.ownership) choices.push({ label: 'Search any ownership', href: matchResultsHref({ ...preferences, ownership: '' }) });
    return choices;
}
