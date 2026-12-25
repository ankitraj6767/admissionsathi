/**
 * Hide undated or unsourced marketing figures from public views. Old records
 * remain editable in the builder, but are never silently represented as truth.
 * A source is attributed, not independently verified by the application.
 */
export interface HomepageSource {
    sourceUrl?: string;
    asOf?: string;
}

export function hasHomepageSource<T extends HomepageSource>(item: T): item is T & Required<HomepageSource> {
    if (!item.sourceUrl || !item.asOf || !/^\d{4}-\d{2}-\d{2}$/.test(item.asOf)) return false;
    try {
        const url = new URL(item.sourceUrl);
        const date = new Date(item.asOf);
        return url.protocol === 'https:' &&
            !url.username && !url.password &&
            Number.isFinite(date.getTime()) &&
            date.toISOString().slice(0, 10) === item.asOf &&
            item.asOf <= new Date().toISOString().slice(0, 10);
    } catch {
        return false;
    }
}

/**
 * Prior packaged copy included unsubstantiated claims. Only these exact legacy
 * values are replaced; admin-authored descriptions remain under editorial control.
 */
const LEGACY_COPY = new Map<string, string>([
    ['No commission-driven shortlists. No hidden fees. Just verified information and guidance.',
        'Compare options, ask questions and make decisions using the information available to you.'],
    ['Free, unbiased counselling', 'Personal guidance'],
    ['Our counsellors are salaried, not commissioned, so a shortlist is built around you.',
        'Request a counselling session to talk through your interests and admission options.'],
    ['Every fee, cut-off and placement figure names its source and the year it applies to.',
        'Use published sources where available and check important details with the institution before applying.'],
    ['Predictors show a probability band from historical cut-offs, never a guaranteed seat.',
        'Use historical cut-offs as a guide; they cannot guarantee a seat or an admission outcome.'],
    ['Moderated reviews from students who actually studied there.',
        'Read student perspectives to inform your own research. Check each review’s verification label.'],
    ["Top Colleges Students Are Shortlisting", "Explore featured colleges"],
    ["Use our advanced predictors to check the best colleges you can get based on your score.", "Explore available historical admission data. Estimates are not guarantees; results depend on verified data coverage."],
    ["Download past 10 years papers", "Explore available previous-year papers"],
    ["Take full length mock tests", "Browse available mock tests"],
    ["Detailed syllabus & pattern", "Check recorded syllabus and exam pattern"],
    ["Topper tips & study material", "Explore available preparation guidance"],
    ["Check how much loan you can get", "Review lender eligibility information"],
    ["Compare banks & interest rates", "Compare available lender information"],
    ["Rule based college predictions", "Explore historical admission estimates"],
    ["Find best course for you", "Explore course options"],
    ["Scholarships Closing Soon", "Explore scholarships"],
    ["Get instant answers to all your admission & career related questions.", "Ask questions about admissions and careers; confirm important details with official sources."],
]);

export function replaceLegacyHomepageCopy(text: string): string;
export function replaceLegacyHomepageCopy(text: undefined): undefined;
export function replaceLegacyHomepageCopy(text: string | undefined): string | undefined;
export function replaceLegacyHomepageCopy(text: string | undefined): string | undefined {
    return text === undefined ? undefined : LEGACY_COPY.get(text) ?? text;
}

/** Exact packaged FAQ answers only; custom admin content remains untouched. */
const LEGACY_FAQ_ANSWERS = new Map<string, string>([
    ["<p>The first one-to-one session is genuinely free, and you are not asked for card details to book it. Our counsellors are salaried rather than paid per admission, so nobody has a reason to push you towards a particular college. Longer paid sessions with senior counsellors exist, and their price is shown before you book.</p>", "<p>Use the counselling booking form to request guidance. Review the session details and any charges shown before confirming. Contact support if you need clarification.</p>"],
    ["<p>It compares your rank or percentile against imported previous-year closing data for the category, quota and round you select, then reports a probability band. It is an estimate built on past cycles, not a guaranteed seat — seat matrices, reservation splits and applicant numbers all move each year. Treat it as a way to order your choice list, then confirm with a counsellor.</p>", "<p>Historical cutoffs can help you research a choice list when verified data exists for the selected exam, category, quota and round. Availability varies. Past ranks are not a guaranteed admission outcome; verify current rules with the counselling authority.</p>"],
    ["<p>From public sources: institute disclosures, NIRF submissions and counselling authority documents. Every record shows the year it applies to, and where we could not verify something we leave it blank rather than guess. Always confirm the final fee with the institute before you pay.</p>", "<p>Source-linked records identify the institution or issuing authority and the relevant year when available. Missing figures are not treated as zero. Confirm current fees, cutoffs and placement details with the official source before acting.</p>"],
    ["<p>No. Ranking and sort order come from the data you choose to sort by. Sponsored placements, where they exist, are labelled as such, and they never affect predictor output or review moderation.</p>", "<p>Use the filters and sort controls to compare the records available. A displayed listing is not an endorsement or a guarantee of admission. Check the source, course and admission requirements before making your shortlist.</p>"],
    ["<p>Yes. You can compare lender interest rates, check eligibility, and model the EMI including the moratorium period before you commit. Scholarships are listed with their eligibility and deadline, and a finance counsellor can help you sequence a scholarship application alongside a loan.</p>", "<p>Explore recorded scholarships, lender information and the EMI calculator. Eligibility, deadlines and financial terms depend on the issuing organization; confirm them directly before applying or borrowing.</p>"],
    ["<p>It goes to the counsellor assigned to your enquiry so they can call you back, and it is used to send the acknowledgement and any reminders you agreed to. We do not sell it. You can ask us to delete your account and data from your dashboard at any time.</p>", "<p>Submit contact information only when you agree to the stated contact consent. Review the privacy notice and use account settings or contact support for data and account requests.</p>"],
]);

export function replaceLegacyHomepageFaq(answerHtml: string): string {
    return LEGACY_FAQ_ANSWERS.get(answerHtml) ?? answerHtml;
}
