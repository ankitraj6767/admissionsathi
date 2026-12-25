import { slugify, escapeRegex } from '@/lib/utils';

/** Exact identities from the explicitly illustrative original lender seed. */
export const DEMO_LENDER_IDENTITIES = [
    ['bharat-sampann-bank', 'Bharat Sampann Bank'],
    ['sethu-cooperative-bank', 'Sethu Cooperative Bank'],
    ['meridian-private-bank', 'Meridian Private Bank'],
    ['nexora-finance', 'Nexora Finance'],
    ['vidyakosh-capital', 'Vidyakosh Capital'],
    ['campuspay-fintech', 'CampusPay Fintech'],
    ['anantam-education-finance', 'Anantam Housing & Education Finance'],
    ['globaled-lenders', 'GlobalEd Lenders'],
] as const;

export const DEMO_LENDER_MARKER = 'Demonstration data — figures shown are illustrative samples for development and must be replaced with verified information before production use.';

type ProviderIdentity = { slug?: string; name?: string; detailsHtml?: string | null };
type ProductIdentity = { slug?: string; name?: string; providerName?: string; featuresHtml?: string | null };

export function isDemoLoanProvider(provider: ProviderIdentity): boolean {
    return DEMO_LENDER_IDENTITIES.some(([slug, name]) => provider.slug === slug && provider.name === name)
        || Boolean(provider.detailsHtml?.includes(DEMO_LENDER_MARKER));
}

const demoProductIdentities = DEMO_LENDER_IDENTITIES.flatMap(([, name]) =>
    ['Domestic Study', 'Study Abroad'].map((purpose) => ({
        providerName: name,
        name: name + ' ' + purpose + ' Loan',
        // Matches the repository's original slugify for all eight known seed names.
        slug: slugify(name + ' ' + purpose),
    })),
);

export function isDemoLoanProduct(product: ProductIdentity): boolean {
    return demoProductIdentities.some((identity) => product.name === identity.name && product.providerName === identity.providerName && product.slug === identity.slug)
        || Boolean(product.featuresHtml?.includes(DEMO_LENDER_MARKER));
}

const markerRegex = new RegExp(escapeRegex(DEMO_LENDER_MARKER));

/** Apply before public limits and sitemap projection; raw admin records remain intact. */
export const nonDemoLoanProviderFilter = {
    $nor: [
        ...DEMO_LENDER_IDENTITIES.map(([slug, name]) => ({ slug, name })),
        { detailsHtml: markerRegex },
    ],
};
export const nonDemoLoanProductFilter = {
    $nor: [...demoProductIdentities, { featuresHtml: markerRegex }],
};

const missing = 'Not recorded';
export function recordedLoanNumber(value?: number | null): value is number {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

const wholeInr = new Intl.NumberFormat('en-IN', {style:'currency',currency:'INR',maximumFractionDigits:0});
const paiseInr = new Intl.NumberFormat('en-IN', {style:'currency',currency:'INR',minimumFractionDigits:2,maximumFractionDigits:2});
/** Scenario arithmetic can include a negative budget difference. Preserve paise. */
export function loanScenarioMoney(value: number): string {
    return Number.isFinite(value) ? (Number.isInteger(value)?wholeInr:paiseInr).format(value) : missing;
}
export function recordedLoanMoney(value?: number | null): string {
    return recordedLoanNumber(value) ? loanScenarioMoney(value) : missing;
}
export function recordedLoanRate(value?: number | null): string {
    return recordedLoanNumber(value) && value <= 100 ? value.toLocaleString('en-IN', { maximumFractionDigits: 4 }) + '%' : missing;
}
export function recordedLoanRange(min?: number | null, max?: number | null, kind: 'money' | 'rate' = 'rate'): string {
    const format = kind === 'money' ? recordedLoanMoney : recordedLoanRate;
    const lower = format(min), upper = format(max);
    if (lower === missing && upper === missing) return missing;
    if (lower === missing) return 'Max recorded: ' + upper + '; min not recorded';
    if (upper === missing) return 'Min recorded: ' + lower + '; max not recorded';
    if (min! > max!) return 'Conflicting recorded bounds';
    return lower === upper ? lower : lower + ' – ' + upper;
}
export function recordedLoanDuration(value: number | null | undefined, unit: 'months' | 'years'): string {
    return recordedLoanNumber(value) ? value + ' ' + unit : missing;
}

export const LOAN_CATALOGUE_NOTICE = 'Editorial catalogue values only. Structured lender source and effective date are not recorded for financial terms, so these are not verified current offers, quotes or approval criteria. Ask the lender for written terms and the applicable Key Facts Statement.';
/** False is historically a schema default, not evidence that the product excludes this feature. */
export const recordedLoanPositiveFlag = (value?: boolean | null) => value === true ? 'Recorded: yes' : 'Not confirmed';
