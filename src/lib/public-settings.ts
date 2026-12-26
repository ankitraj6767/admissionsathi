import { safeCollegePhone, safeCollegeMailbox } from '@/lib/college-contact-safety';

/** Public-only hygiene for known legacy seed placeholders. Stored admin rows are not changed. */
export const LEGACY_PHONE_DIGITS = new Set(['919155555555', '9155555555']);
export const LEGACY_ADDRESS = 'Admission Sathi, 4th Floor, Education Hub, Patna, Bihar 800001';
export const LEGACY_TRUST_MESSAGE = "India's Most Trusted Admission & Career Guidance Platform";
export const DEFAULT_UTILITY_MESSAGE = 'Explore colleges, courses and admission guidance';
export const DEFAULT_FOOTER_ABOUT = 'Explore colleges and courses, compare options, plan applications and request admission guidance.';

const LEGACY_FOOTER_ABOUT = 'Admission Sathi is an independent education discovery and counselling platform. We help students shortlist courses and colleges, understand entrance exams, estimate admission chances and plan education finance - with free expert guidance at every step.';

/** Site support shares the same single-contact parser as college records. */
export function publicPhoneContact(value:unknown){
    const contact=safeCollegePhone(value);
    if(!contact||LEGACY_PHONE_DIGITS.has(contact.href.split(';',1)[0]!.replace(/\D/g,'')))return null;
    return contact;
}
export function publicPhone(value:unknown):string{return publicPhoneContact(value)?.display??'';}
export function publicEmailContact(value:unknown){return safeCollegeMailbox(value);}
export function publicEmail(value:unknown):string{return publicEmailContact(value)?.display??'';}

/** A WhatsApp channel requires an explicitly configured international number;
 * no default-country conversion, extension or fallback to support phone. */
export function publicWhatsappContact(value:unknown){
    const contact=publicPhoneContact(value);
    if(!contact||contact.href.includes(';'))return null;
    const dial=contact.href.slice('tel:'.length);
    const digits=dial.replace(/^\+/,'');
    if(!/^[1-9]\d{6,14}$/.test(digits))return null;
    // Bare wa.me digits are already international only when sufficiently long.
    // A local 10-digit Indian number cannot be treated as global without +91.
    if(!dial.startsWith('+')&&digits.length<11)return null;
    return {display:contact.display,href:'https://wa.me/'+digits};
}
/** Defend the rendered chat affordance too: generated wa.me number, at
 * most the optional public prefill, never an arbitrary destination. */
export function publicWhatsappUrl(value:unknown):string{
    const safe=publicDestination(value);
    if(!safe)return '';
    try{
        const url=new URL(safe);
        const number=/^\/([1-9]\d{6,14})$/.exec(url.pathname)?.[1];
        if(url.protocol!=='https:'||url.hostname!=='wa.me'||url.port||url.hash||!number
            ||[...url.searchParams.keys()].some(key=>key!=='text')||!publicWhatsappContact('+'+number))return '';
        return safe;
    }catch{return '';}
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
    if ('contact.phone' in next) next['contact.phone']=publicPhone(next['contact.phone']);
    if ('contact.email' in next) next['contact.email']=publicEmail(next['contact.email']);
    if ('contact.whatsappNumber' in next) next['contact.whatsappNumber']=publicWhatsappContact(next['contact.whatsappNumber'])?.display??'';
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
