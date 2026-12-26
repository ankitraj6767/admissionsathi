/**
 * The matcher describes catalogue preferences, not admission chances, academic
 * rankings, eligibility, or likelihood of an offer.
 */
export const MATCH_PAGE_SIZE = 12;
export const MATCH_MAX_PAGE = 1000;
export const MATCH_MAX_ANNUAL_BUDGET = 10_000_000;

export interface MatchOption {
    value: string;
    label: string;
}

export interface MatchCityOption extends MatchOption {
    state: string;
    stateLabel: string;
}

export interface MatchOptions {
    disciplines: MatchOption[];
    states: MatchOption[];
    cities: MatchCityOption[];
    ownership: string[];
}

export interface MatchPreferences {
    discipline: string;
    state: string;
    city: string;
    ownership: string;
    annualBudget: number | null;
}

export const EMPTY_MATCH_PREFERENCES: MatchPreferences = {
    discipline: '', state: '', city: '', ownership: '', annualBudget: null,
};

export const EMPTY_MATCH_OPTIONS: MatchOptions = {
    disciplines: [], states: [], cities: [], ownership: [],
};

export interface MatchQuery {
    preferences: MatchPreferences;
    page: number;
    submitted: boolean;
    issues: string[];
}

export type MatchQueryParams = Record<string, string | string[] | undefined>;

export function parseCollegeMatchQuery(params: MatchQueryParams): MatchQuery {
    const issues: string[] = [];
    const preferences = { ...EMPTY_MATCH_PREFERENCES };
    function single(key: string, label: string): string {
        const value = params[key];
        if (Array.isArray(value)) {
            issues.push(`Choose just one ${label}.`);
            return '';
        }
        return typeof value === 'string' ? value.trim() : '';
    }
    function slug(key: string, label: string): string {
        const value = single(key, label);
        if (!value) return '';
        if (!/^[a-z0-9][a-z0-9-]{0,139}$/.test(value)) {
            issues.push(`The ${label} preference is invalid.`);
            return '';
        }
        return value;
    }
    preferences.discipline = slug('discipline', 'discipline');
    preferences.state = slug('state', 'state');
    preferences.city = slug('city', 'city');
    const ownership = single('ownership', 'ownership type');
    if (ownership.length > 80) issues.push('The ownership preference is invalid.');
    else preferences.ownership = ownership;

    const budget = single('budget', 'annual budget');
    if (budget !== '') {
        if (!/^\d{1,8}$/.test(budget) || Number(budget) > MATCH_MAX_ANNUAL_BUDGET) {
            issues.push('Enter an annual budget from ₹0 to ₹1 crore, or leave it blank.');
        } else preferences.annualBudget = Number(budget);
    }
    const pageValue = single('page', 'page');
    const page = /^\d{1,4}$/.test(pageValue) ? Math.min(MATCH_MAX_PAGE, Math.max(1, Number(pageValue))) : 1;
    const submitted = ['run', 'discipline', 'state', 'city', 'ownership', 'budget', 'page']
        .some((key) => params[key] !== undefined);
    return { preferences, page, submitted, issues };
}

export function validateCollegeMatchPreferences(preferences: MatchPreferences, options: MatchOptions): string[] {
    const issues: string[] = [];
    const { discipline, state, city, ownership } = preferences;
    if (discipline && !options.disciplines.some((choice) => choice.value === discipline)) {
        issues.push('This discipline is not currently available in the published catalogue.');
    }
    if (state && !options.states.some((choice) => choice.value === state)) {
        issues.push('This state is not currently available in the published catalogue.');
    }
    const cityChoice = options.cities.find((choice) => choice.value === city);
    if (city && !cityChoice) issues.push('This city is not currently available in the published catalogue.');
    else if (cityChoice && state && cityChoice.state !== state) issues.push('Choose a city in the selected state.');
    if (ownership && !options.ownership.includes(ownership)) issues.push('Choose an available ownership type.');
    return issues;
}

export function matchPreferenceLabels(preferences: MatchPreferences, options: MatchOptions): string[] {
    const labels: string[] = [];
    const discipline = options.disciplines.find((choice) => choice.value === preferences.discipline);
    const state = options.states.find((choice) => choice.value === preferences.state);
    const city = options.cities.find((choice) => choice.value === preferences.city);
    if (discipline) labels.push(`Discipline: ${discipline.label}`);
    if (state) labels.push(`State: ${state.label}`);
    if (city) labels.push(`City: ${city.label}`);
    if (preferences.ownership && options.ownership.includes(preferences.ownership)) labels.push(`Ownership: ${preferences.ownership}`);
    return labels;
}

export function collegeMatchHref(preferences: MatchPreferences, page = 1): string {
    const query = new URLSearchParams({ run: '1' });
    if (preferences.discipline) query.set('discipline', preferences.discipline);
    if (preferences.state) query.set('state', preferences.state);
    if (preferences.city) query.set('city', preferences.city);
    if (preferences.ownership) query.set('ownership', preferences.ownership);
    if (preferences.annualBudget !== null) query.set('budget', String(preferences.annualBudget));
    if (page > 1) query.set('page', String(page));
    return `/college-match?${query.toString()}`;
}

/** Preserve the existing directory filter vocabulary. Budget evidence is not
 * passed to the directory's raw fee filter, which has different semantics. */
export function directoryHrefFromMatch(preferences: MatchPreferences): string {
    const query = new URLSearchParams();
    if (preferences.discipline) query.set('category', preferences.discipline);
    if (preferences.state) query.set('state', preferences.state);
    if (preferences.city) query.set('city', preferences.city);
    if (preferences.ownership) query.set('ownership', preferences.ownership);
    return query.size ? `/colleges?${query.toString()}` : '/colleges';
}

/**
 * The college model has one coarse isVerified field and no per-metric audit
 * record. Never treat this flag or a ranking citation alone as fee validation.
 * Until structured fee provenance is added, require an explicit editor-written
 * annual fee source verification marker with an HTTPS citation.
 */
// This exact standalone marker and URL grammar is also used in Mongo
// budget ordering. A hostname prefix is not a valid source URL. Do not
// interpret generic “annual fee” markers as annual tuition.
export const ANNUAL_FEE_VERIFICATION = /(?:^|[\r\n])[ \t]*annual tuition fees?(?: source)? verified:[ \t]*(https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){1,10}[a-z]{2,63}(?:\/(?:[a-z0-9._~!$&'()*+,;=:-]|%[0-9a-f]{2}|\/)*)?)[ \t]*(?=$|[\r\n])/i;
export const FEE_SOURCE_REJECTION = /demonstration|illustrative|synthetic|placeholder|example\.(?:com|org|net)|https:\/\/[^\s/]+\.(?:local|localhost|internal|invalid|test|example)(?=\/|[ \t\r\n]|$)|not verified|unverified|provisional|tentative|per semester|semester fees?|total (?:programme|program|course) (?:fees?|cost)/i;

/** Use exactly the recorded token. Do not normalize a malformed URL into a
 * different authority or expose query/fragment credentials as source links. */
export function explicitAnnualTuitionSource(note: unknown): string | null {
    if (typeof note !== 'string' || FEE_SOURCE_REJECTION.test(note)) return null;
    const source = ANNUAL_FEE_VERIFICATION.exec(note)?.[1];
    return source ?? null;
}

export interface FeeEvidence {
    isVerified?: boolean;
    dataSourceNote?: string;
    feeRange?: { min?: number; max?: number; currency?: string };
}

export interface VerifiedAnnualFee {
    min: number;
    max: number;
}

export type BudgetStatus = 'within' | 'partial' | 'unknown' | 'above' | 'no-target';

export function getVerifiedAnnualFee(evidence: FeeEvidence): VerifiedAnnualFee | null {
    const note = evidence.dataSourceNote ?? '';
    const range = evidence.feeRange;
    if (!evidence.isVerified || !explicitAnnualTuitionSource(note)
        || range?.currency !== 'INR') return null;
    if (typeof range.min !== 'number' || typeof range.max !== 'number'
        || !Number.isFinite(range.min) || !Number.isFinite(range.max)
        || range.min < 0 || range.max < range.min || range.max > Number.MAX_SAFE_INTEGER) return null;
    return { min: range.min, max: range.max };
}

export function budgetStatus(fees: VerifiedAnnualFee | null, target: number | null): BudgetStatus {
    if (target === null) return 'no-target';
    if (!fees) return 'unknown';
    if (fees.max <= target) return 'within';
    if (fees.min <= target) return 'partial';
    return 'above';
}

export const BUDGET_STATUS_LABELS: Record<BudgetStatus, string> = {
    within: 'Recorded range within target',
    partial: 'Recorded range overlaps target',
    unknown: 'Budget fit not confirmed',
    above: 'Recorded range above target',
    'no-target': 'No budget preference',
};

export interface MatchCollege {
    slug: string;
    name: string;
    city: string;
    state: string;
    ownership: string;
    sourceNote: string | null;
    annualFee: VerifiedAnnualFee | null;
    budgetStatus: BudgetStatus;
}

export interface MatchResults {
    colleges: MatchCollege[];
    page: number;
    total: number;
    totalPages: number;
    capped: boolean;
}
