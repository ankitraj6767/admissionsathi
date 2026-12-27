/** Source-native public tools, independent of legacy predictor dataset publication. */
const ENTRIES = {
    'jee-main-college-predictor': {
        exam: 'JEE Main',
        href: '/jee-main-historical-rank-match',
        source: 'JoSAA • 2026 Round 5',
        scope: 'Selected NIT, IIIT and GFTI programmes; compare the correct rank list, quota and seat pool.',
        action: 'Compare JoSAA historical ranks',
    },
    'jee-advanced-college-predictor': {
        exam: 'JEE Advanced',
        href: '/josaa-cutoffs',
        source: 'JoSAA • 2026 Round 5',
        scope: 'Selected IIT programmes; compare published opening and closing ranks for the exact rank list, seat type, gender pool and All India quota. Preparatory P ranks belong to a separate rank list.',
        action: 'Review IIT historical opening and closing ranks',
    },
    'neet-ug-college-predictor': {
        exam: 'NEET UG',
        href: '/neet-ug-mcc-historical-ranks',
        source: 'Medical Counselling Committee • 2026 Round 1',
        scope: 'MBBS, BDS and B.Sc. Nursing national counselling; compare recorded ranks for the exact allotted category and quota. Priority allotments are excluded.',
        action: 'Compare MCC UG historical ranks',
    },
    'neet-pg-college-predictor': {
        exam: 'NEET PG',
        href: '/neet-pg-mcc-historical-ranks',
        source: 'Medical Counselling Committee • 2026 Round 1',
        scope: 'National PG counselling; compare recorded ranks for the exact programme, allotted category and quota.',
        action: 'Compare MCC PG historical ranks',
    },
    'cuet-college-predictor': {
        exam: 'CUET UG',
        href: '/du-cuet-historical-scores',
        source: 'University of Delhi • 2026–27 Round 1',
        scope: 'Delhi University only; compare recorded minimum scores by programme and category. This is not a national CUET rank or all-university predictor.',
        action: 'Compare DU minimum scores',
    },
    'cat-college-predictor': {
        exam: 'CAT',
        href: '/cat-minimum-percentile-criteria',
        source: 'Eight IIMs • current 2027–29 policy evidence',
        scope: 'Check officially published overall and/or sectional percentile requirements for selected programmes. Separate historical policies are labelled by CAT year. Meeting minimum requirements does not establish shortlist or admission eligibility.',
        action: 'Check IIM minimum percentile criteria',
    },
    'clat-college-predictor': {
        exam: 'CLAT UG',
        href: '/clat-historical-ranks',
        source: 'Consortium of NLUs • 2026 first provisional list',
        scope: 'Compare published UG cutoff summaries using the same All India Rank or category rank and exact reservation type.',
        action: 'Compare CLAT UG historical ranks',
    },
} as const;

export type VerifiedPredictorSlug = keyof typeof ENTRIES;
export type VerifiedPredictorEntrypoint = (typeof ENTRIES)[VerifiedPredictorSlug];

export const VERIFIED_PREDICTOR_SLUGS = Object.freeze(Object.keys(ENTRIES) as VerifiedPredictorSlug[]);

export function getVerifiedPredictorEntrypoint(slug: string): VerifiedPredictorEntrypoint | undefined {
    // No normalization, alias guessing, prototype access or user-provided destination.
    return Object.hasOwn(ENTRIES, slug) ? ENTRIES[slug as VerifiedPredictorSlug] : undefined;
}

export function withVerifiedPredictorParams(published: readonly { slug: string }[]): { slug: string }[] {
    return [...new Set([...published.map(({ slug }) => slug), ...VERIFIED_PREDICTOR_SLUGS])].map(slug => ({ slug }));
}
