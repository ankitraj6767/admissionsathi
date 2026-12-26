/** Public, query-free route shapes used by catalogue retrieval and reviewed
 * guide navigation. A slash prefix alone is not a safe URL check. */
const PUBLIC_ROUTES = new Set([
    '/colleges', '/courses', '/exams', '/scholarships', '/predictors', '/articles',
    '/news', '/resources', '/education-loans', '/faqs', '/contact', '/book-counselling',
    '/admission-calendar', '/admission-planner', '/counselling-authorities', '/scholarship-finder',
    '/college-match', '/college-decision', '/education-cost-planner', '/official-exam-resources', '/institution-admission-notices',
    '/institution-verification', '/historical-admission-ranks', '/josaa-cutoffs', '/neet-historical-ranks', '/maharashtra-cap-cutoffs',
    '/maharashtra-health-historical-cutoffs',
    '/josaa-iiit-gfti-historical-ranks',
    '/josaa-nit-historical-ranks',
    '/wbjee-historical-ranks', '/telangana-eapcet-cutoffs', '/gujarat-acpc-cutoffs',
    '/karnataka-pgcet-historical-ranks', '/karnataka-kcet-cutoffs', '/kerala-keam-cutoffs', '/odisha-ojee-cutoffs',
    '/kerala-architecture-historical-ranks',
    '/kerala-pharmacy-historical-ranks',
    '/jenpas-ug-historical-ranks',
    '/jeca-mca-historical-ranks',
    '/wbjee-pharmacy-historical-ranks',
    '/anm-gnm-historical-ranks',
    '/jemscn-historical-ranks',
    '/jelet-lateral-entry-historical-ranks',
    '/tamil-nadu-mba-historical-ranks',
    '/tamil-nadu-mca-historical-ranks',
    '/tamil-nadu-mca-historical-marks',
    '/maharashtra-ug-management-historical-merit',
    '/maharashtra-bca-historical-merit',
    '/maharashtra-ug-management-state-historical-merit',
    '/maharashtra-bca-state-historical-merit',
    '/kerala-ayush-allied-historical-ranks',
    '/kerala-medical-historical-ranks',
    '/kerala-pg-medical-historical-ranks',
    '/kerala-pg-dental-historical-ranks',
    '/kerala-llm-historical-ranks',
    '/kerala-pg-nursing-historical-ranks',
    '/bihar-ugeac-cutoffs', '/mp-dte-cutoffs', '/ap-eapcet-cutoffs', '/tnea-vocational-cutoffs',
    '/chhattisgarh-dte-cutoffs', '/punjab-ptu-cutoffs', '/haryana-hstes-cutoffs',
    '/himachal-hpcet-cutoffs', '/ipu-mba-historical-ranks', '/ipu-btech-historical-ranks', '/jac-delhi-cutoffs', '/nift-ug-historical-ranks',
    '/nift-pg-historical-ranks',
    '/uceed-bdes-historical-ranks', '/ccmt-gate-historical-scores', '/ccmn-jam-historical-results',
    '/mba-admission-policies', '/law-admission-policies', '/medical-admission-routes',
    '/teacher-pharmacy-admission-routes', '/design-agriculture-admission-routes',
]);
const PUBLIC_DETAIL = /^\/(?:colleges|courses|exams|scholarships|predictors|articles|news|resources|education-loans)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PUBLIC_LOCATION = /^\/colleges\/(?:city|state)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HELP_ROUTES = new Set(['/book-counselling', '/contact']);
export interface AssistantCitation { label: string; url: string }
export const ASSISTANT_ANSWER_MODES = [
    'reviewed-guide', 'conversation', 'unavailable', 'source-model', 'source-fallback', 'general-model', 'general-fallback',
] as const;
export type AssistantAnswerMode = typeof ASSISTANT_ANSWER_MODES[number];
export function isAssistantAnswerMode(value: unknown): value is AssistantAnswerMode {
    return typeof value === 'string' && ASSISTANT_ANSWER_MODES.includes(value as AssistantAnswerMode);
}
export function isPublicAssistantPath(value: unknown): value is string {
    return typeof value === 'string' && value.length <= 240 &&
        (PUBLIC_ROUTES.has(value) || PUBLIC_DETAIL.test(value) || PUBLIC_LOCATION.test(value)) &&
        !/[\s\\%?#]/.test(value);
}

/** Do not turn arbitrary model-written destinations into links, even if they
 * happen to resemble public paths. Only actual retrieved sources and two static
 * help destinations can be activated. */
export function assistantInlineHref(value: unknown, sources: readonly AssistantCitation[]): string | null {
    return isPublicAssistantPath(value) &&
        (HELP_ROUTES.has(value) || sources.some(source => source.url === value)) ? value : null;
}

export function safeAssistantCitations(value: unknown): AssistantCitation[] {
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    const result: AssistantCitation[] = [];
    for (const raw of value.slice(0, 20)) {
        if (!raw || typeof raw !== 'object' || !isPublicAssistantPath(raw.url) || seen.has(raw.url) ||
            typeof raw.label !== 'string' || !raw.label.trim()) continue;
        const label = redactAssistantSecrets(raw.label).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 120);
        if (!label) continue;
        seen.add(raw.url);
        result.push({ label, url: raw.url });
        if (result.length === 10) break;
    }
    return result;
}

/** Keep common account capability material out of model prompts and browser
 * history. It is never needed for admissions guidance. This is a narrow
 * recognizable-secret safeguard, not a general personal-data detector. */
export function redactAssistantSecrets(text: string): string {
    return text
        .replace(/(?<![A-Za-z0-9_-])\d{13}\.[A-Za-z0-9_-]{43}(?![A-Za-z0-9_-])/g, '[private session proof removed]')
        .replace(/\b(Bearer)\s+[A-Za-z0-9._~+\/-]{12,}={0,2}/gi, '$1 [private credential removed]')
        .replace(/([?#&](?:token|proof|sessionProof|resetToken|verificationToken|code|access_token|refresh_token)=)[^\s&#<>"')]+/gi, '$1[REDACTED]');
}

export function assistantAnswerMode(provider: string, grounded: boolean): AssistantAnswerMode {
    if (provider === 'source-navigation') return 'reviewed-guide';
    if (provider === 'conversation-router') return 'conversation';
    if (provider === 'disabled' || provider === 'moderation') return 'unavailable';
    if (provider === 'mock') return grounded ? 'source-fallback' : 'general-fallback';
    return grounded ? 'source-model' : 'general-model';
}

/** Stream completed whitespace-delimited segments, retaining an unfinished
 * word or Bearer prefix across chunks so a split capability is never echoed.
 * Bound the complete answer, including an unbroken token, to storage limits. */
export async function* safeAssistantTextStream(chunks: AsyncIterable<string>): AsyncIterable<string> {
    let pending = '';
    let total = 0;
    for await (const chunk of chunks) {
        total += chunk.length;
        if (total > 8_000) throw new Error('Assistant answer exceeded limit.');
        pending += chunk;
        let cut = pending.search(/\s+[^\s]*$/);
        if (cut < 0) continue;
        // Keep trailing whitespace + unfinished word. If the previous
        // complete word is Bearer, keep that prefix with its next token.
        const bearer = /\bBearer$/i.exec(pending.slice(0, cut));
        if (bearer) cut = bearer.index;
        if (cut === 0) continue;
        yield redactAssistantSecrets(pending.slice(0, cut));
        pending = pending.slice(cut);
    }
    if (pending) yield redactAssistantSecrets(pending);
}
