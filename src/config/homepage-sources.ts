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
]);

export function replaceLegacyHomepageCopy(text: string): string;
export function replaceLegacyHomepageCopy(text: undefined): undefined;
export function replaceLegacyHomepageCopy(text: string | undefined): string | undefined;
export function replaceLegacyHomepageCopy(text: string | undefined): string | undefined {
    return text === undefined ? undefined : LEGACY_COPY.get(text) ?? text;
}
