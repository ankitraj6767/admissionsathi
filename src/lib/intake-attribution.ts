import { safeAnalyticsReferrer } from '@/lib/search-privacy';

/** Retain campaign attribution without arbitrary terms, query strings,
 * referring paths, obvious contact details or credential URLs. */
const CAMPAIGN = /^[A-Za-z0-9][A-Za-z0-9_.~-]{0,159}$/;
const CLICK_ID = /^[A-Za-z0-9_-]{1,160}$/;
const PHONE = /(?:^|[^0-9])[6-9][0-9]{9}(?:$|[^0-9])/;
const LANDING_SECTIONS = new Set([
    'colleges', 'courses', 'exams', 'scholarships', 'predictors', 'education-loans',
    'education-funding', 'articles', 'news', 'resources', 'contact', 'counselling',
    'book-counselling', 'college-counselling', 'career-counselling', 'course-counselling',
    'ai-assistant', 'college-match', 'compare-colleges', 'admission-calendar', 'admission-planner',
    'counselling-authorities', 'scholarship-finder', 'college-reviews', 'guides', 'faqs',
]);

function safeLabel(value: unknown, pattern: RegExp): string | undefined {
    if (typeof value !== 'string' || !pattern.test(value) || /\s/.test(value) || PHONE.test(value) ||
        /^(?:int1_|pred1_|c1_|r1_)/.test(value)) return undefined;
    return value;
}

function landingSection(value: unknown): string | undefined {
    if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || /[\\%\s]/.test(value)) return undefined;
    const path = value.split(/[?#]/, 1)[0];
    if (path === '/') return '/';
    const section = path.split('/')[1];
    return LANDING_SECTIONS.has(section) ? '/' + section : undefined;
}

export function safeLeadAttribution(value: unknown): Record<string, string> | undefined {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    const data = value as Record<string, unknown>;
    const output: Record<string, string> = {};
    for (const key of ['source', 'medium', 'campaign', 'content']) {
        const label = safeLabel(data[key], CAMPAIGN);
        if (label) output[key] = label;
    }
    for (const key of ['gclid', 'fbclid']) {
        const label = safeLabel(data[key], CLICK_ID);
        if (label) output[key] = label;
    }
    const referrer = safeAnalyticsReferrer(data.referrer);
    const landingPage = landingSection(data.landingPage);
    if (referrer) output.referrer = referrer;
    if (landingPage) output.landingPage = landingPage;
    return Object.keys(output).length ? output : undefined;
}

export function safeBrowserIntakeAttribution(value: unknown): Record<string, string> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    const data = value as Record<string, unknown>;
    const safe = safeLeadAttribution({
        source: data.utm_source, medium: data.utm_medium, campaign: data.utm_campaign,
        content: data.utm_content, gclid: data.gclid, fbclid: data.fbclid,
        referrer: data.referrer, landingPage: data.landing_page,
    }) ?? {};
    return Object.fromEntries(Object.entries(safe).map(([key, item]) => [
        key === 'landingPage' ? 'landing_page' : ['source', 'medium', 'campaign', 'content'].includes(key) ? 'utm_' + key : key,
        item,
    ]));
}
