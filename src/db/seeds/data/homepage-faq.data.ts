export interface HomepageFaqSeed {
    question: string;
    answerHtml: string;
    category: string;
}

/**
 * FAQs for the homepage section, scoped `homepage` rather than `global`.
 *
 * Kept separate from the `/faqs` list on purpose. These answer the objections that
 * end a first visit — is it actually free, how accurate is the predictor, what
 * happens to my phone number — and they feed the homepage `FAQPage` structured
 * data. Reusing the same wording in both places would have the two pages compete
 * for the same result.
 *
 * Answers are deliberately specific and admit limits, because a page that claims a
 * predictor is accurate is less trustworthy than one that explains what it can and
 * cannot tell you.
 */
export const HOMEPAGE_FAQ_SEEDS: HomepageFaqSeed[] = [
    {
        question: 'Is the counselling really free, or is there a catch?',
        answerHtml:
            '<p>Use the counselling booking form to request guidance. Review the session details and any charges shown before confirming. Contact support if you need clarification.</p>',
        category: 'Counselling',
    },
    {
        question: 'How accurate is the college predictor?',
        answerHtml:
            '<p>Historical cutoffs can help you research a choice list when verified data exists for the selected exam, category, quota and round. Availability varies. Past ranks are not a guaranteed admission outcome; verify current rules with the counselling authority.</p>',
        category: 'Predictors',
    },
    {
        question: 'Where do your fees, cut-offs and placement figures come from?',
        answerHtml:
            '<p>Source-linked records identify the institution or issuing authority and the relevant year when available. Missing figures are not treated as zero. Confirm current fees, cutoffs and placement details with the official source before acting.</p>',
        category: 'Data',
    },
    {
        question: 'Do colleges pay to appear higher in the listings?',
        answerHtml:
            '<p>Use the filters and sort controls to compare the records available. A displayed listing is not an endorsement or a guarantee of admission. Check the source, course and admission requirements before making your shortlist.</p>',
        category: 'Platform',
    },
    {
        question: 'Can you help with education loans and scholarships too?',
        answerHtml:
            '<p>Explore recorded scholarships, lender information and the EMI calculator. Eligibility, deadlines and financial terms depend on the issuing organization; confirm them directly before applying or borrowing.</p>',
        category: 'Finance',
    },
    {
        question: 'What happens to my phone number after I submit a form?',
        answerHtml:
            '<p>Submit contact information only when you agree to the stated contact consent. Review the privacy notice and use account settings or contact support for data and account requests.</p>',
        category: 'Privacy',
    },
];
