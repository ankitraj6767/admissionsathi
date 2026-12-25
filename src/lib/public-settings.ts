/** Public-only hygiene for known legacy seed placeholders. Stored admin rows are not changed. */
export const LEGACY_PHONE_DIGITS = new Set(['919155555555', '9155555555']);
export const LEGACY_ADDRESS = 'Admission Sathi, 4th Floor, Education Hub, Patna, Bihar 800001';
export const LEGACY_TRUST_MESSAGE = "India's Most Trusted Admission & Career Guidance Platform";
export const DEFAULT_UTILITY_MESSAGE = 'Explore colleges, courses and admission guidance';
export const DEFAULT_FOOTER_ABOUT = 'Explore colleges and courses, compare options, plan applications and request admission guidance.';

const LEGACY_FOOTER_ABOUT = 'Admission Sathi is an independent education discovery and counselling platform. We help students shortlist courses and colleges, understand entrance exams, estimate admission chances and plan education finance - with free expert guidance at every step.';

export function publicPhone(value: unknown): string {
    if (typeof value !== 'string') return '';
    const trimmed = value.trim();
    const digits = trimmed.replace(/\D/g, '');
    if (!digits || LEGACY_PHONE_DIGITS.has(digits)) return '';
    // Preserve valid administrator formatting rather than rewriting the display number.
    return trimmed;
}

/** Keep the original configured URL only if it can go to a real destination. */
export function publicDestination(value: unknown): string {
    if (typeof value !== 'string') return '';
    const trimmed = value.trim();
    if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')) return trimmed;
    try {
        const url = new URL(trimmed);
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
        const host = url.hostname.toLowerCase().replace(/^www\./, '');
        const path = url.pathname.toLowerCase().replace(/\/+$/, '') || '/';
        const providerRoot = [
            'facebook.com', 'instagram.com', 'youtube.com', 'linkedin.com', 'x.com',
            'twitter.com', 't.me', 'telegram.me', 'chat.whatsapp.com', 'whatsapp.com',
            'wa.me', 'play.google.com', 'apple.com', 'apps.apple.com',
        ].includes(host) && path === '/';
        const genericStore =
            (host === 'play.google.com' && ['/store', '/store/apps'].includes(path)) ||
            (host === 'apple.com' && /^\/(?:[a-z]{2}\/)?app-store$/.test(path));
        const contactNumber = host === 'wa.me' ? path.replace(/\D/g, '') : host === 'api.whatsapp.com' ? (url.searchParams.get('phone') ?? '').replace(/\D/g, '') : '';
        return providerRoot || genericStore || LEGACY_PHONE_DIGITS.has(contactNumber) ? '' : trimmed;
    } catch {
        return '';
    }
}

const DESTINATION_KEYS = [
    'app.androidUrl', 'app.iosUrl', 'social.facebook', 'social.instagram',
    'social.youtube', 'social.linkedin', 'social.twitter', 'social.telegram', 'whatsapp.groupUrl',
] as const;

/** Sanitize only display values; the raw settings editor and stored records retain exact content. */
export function sanitizePublicSettings(settings: Record<string, unknown>): Record<string, unknown> {
    const next = { ...settings };
    for (const key of ['contact.phone', 'contact.whatsappNumber']) {
        if (key in next) next[key] = publicPhone(next[key]);
    }
    for (const key of DESTINATION_KEYS) {
        if (key in next) next[key] = publicDestination(next[key]);
    }

    if (typeof next['contact.address'] === 'string' && next['contact.address'].trim() === LEGACY_ADDRESS) {
        next['contact.address'] = '';
    }
    if (typeof next['utility.message'] === 'string' && next['utility.message'].trim() === LEGACY_TRUST_MESSAGE) {
        next['utility.message'] = DEFAULT_UTILITY_MESSAGE;
    }
    if (typeof next['site.footerAbout'] === 'string' && next['site.footerAbout'].trim().replace(/[\u2013\u2014]/g, '-') === LEGACY_FOOTER_ABOUT) {
        next['site.footerAbout'] = DEFAULT_FOOTER_ABOUT;
    }
    // The packaged SVG is decorative sample artwork, not a configured invite.
    if (next['whatsapp.qrImageUrl'] === '/brand/whatsapp-qr.svg') next['whatsapp.qrImageUrl'] = '';
    return next;
}
