import { describe, expect, it } from 'vitest';
import { SETTING_DEFAULTS } from '@/config/settings-schema';
import { DEFAULT_UTILITY_MESSAGE, LEGACY_ADDRESS, LEGACY_TRUST_MESSAGE, publicDestination, publicPhone, publicPhoneContact, publicEmailContact, publicWhatsappContact, publicWhatsappUrl, sanitizePublicSettings } from '@/lib/public-settings';
import { buildOrganizationJsonLd } from '@/lib/seo/json-ld';

describe('public contact/link settings', () => {
    it('does not seed placeholders as functioning contacts or destinations', () => {
        for (const key of ['contact.phone', 'contact.whatsappNumber', 'contact.address', 'app.androidUrl', 'app.iosUrl', 'social.facebook', 'social.instagram', 'social.linkedin', 'social.telegram', 'whatsapp.groupUrl', 'whatsapp.qrImageUrl']) {
            expect(SETTING_DEFAULTS[key], key).toBe('');
        }
        expect(SETTING_DEFAULTS['utility.message']).toBe(DEFAULT_UTILITY_MESSAGE);
    });

    it('suppresses legacy placeholders without mutating the raw admin configuration', () => {
        const raw = {
            'contact.phone': '+91 91555 55555',
            'contact.whatsappNumber': '919155555555',
            'contact.address': LEGACY_ADDRESS,
            'app.androidUrl': 'https://play.google.com/',
            'app.iosUrl': 'https://www.apple.com/app-store/',
            'social.facebook': 'https://www.facebook.com/',
            'whatsapp.groupUrl': 'https://chat.whatsapp.com/',
            'whatsapp.qrImageUrl': '/brand/whatsapp-qr.svg',
            'utility.message': LEGACY_TRUST_MESSAGE,
        };
        const result = sanitizePublicSettings(raw);
        expect(result).toEqual(Object.fromEntries(Object.keys(raw).map(key => [
            key, key === 'utility.message' ? DEFAULT_UTILITY_MESSAGE : '',
        ])));
        expect(raw['contact.phone']).toBe('+91 91555 55555');
        expect(raw['whatsapp.groupUrl']).toBe('https://chat.whatsapp.com/');
    });

    it('retains genuine administrator values and custom domains', () => {
        const raw = {
            'contact.phone': '+91 91234 56789',
            'contact.whatsappNumber': '+91 91111 22222',
            'contact.address': 'A configured office address',
            'app.androidUrl': 'https://play.google.com/store/apps/details?id=org.example.app',
            'app.iosUrl': 'https://apps.apple.com/in/app/example/id123456789',
            'social.facebook': 'https://facebook.com/examplepage',
            'social.youtube': 'https://www.youtube.com/@example',
            'social.linkedin': 'https://www.linkedin.com/company/example/',
            'social.telegram': 'https://t.me/example',
            'whatsapp.groupUrl': 'https://chat.whatsapp.com/ExampleInvite',
            'whatsapp.qrImageUrl': 'https://example.com/qr.png',
            'utility.message': 'Custom editorial message',
        };
        expect(sanitizePublicSettings(raw)).toEqual(raw);
        expect(publicDestination('https://example.com/')).toBe('https://example.com/');
        expect(publicDestination('/app')).toBe('/app');
        expect(publicDestination('//example.com')).toBe('');
        expect(publicPhone('+91 91234 56789')).toBe('+91 91234 56789');
    });

    it('rejects unsafe or root-only destinations including the legacy WhatsApp number', () => {
        for (const url of ['#', 'javascript:alert(1)', 'https://www.instagram.com/', 'https://x.com', 'https://t.me/', 'https://play.google.com/store/apps', 'https://www.apple.com/in/app-store/', 'https://wa.me/919155555555']) {
            expect(publicDestination(url), url).toBe('');
        }
    });

    it('keeps one safe callable and mailbox, independently validates explicit WhatsApp and suppresses injected settings',()=>{
        expect(publicPhoneContact('+91 (11) 2659-1234 ext 23')).toEqual({display:'+91 (11) 2659-1234 ext 23',href:'tel:+911126591234;ext=23'});
        expect(publicEmailContact('support+admissions@college.edu')?.href).toBe('mailto:support%2Badmissions@college.edu');
        expect(publicWhatsappContact('+91 98765 43210')?.href).toBe('https://wa.me/919876543210');
        expect(publicWhatsappContact('919876543210')?.href).toBe('https://wa.me/919876543210');
        expect(publicWhatsappContact('9876543210')).toBeNull();
        expect(publicWhatsappContact('+91 98765 43210 ext 23')).toBeNull();
        expect(publicWhatsappUrl('https://wa.me/919876543210?text=hello')).toBe('https://wa.me/919876543210?text=hello');
        expect(publicWhatsappUrl('https://wa.me/919876543210?token=private')).toBe('');
        expect(publicWhatsappUrl('https://unrelated.edu/919876543210')).toBe('');
        expect(sanitizePublicSettings({'contact.phone':'*123#','contact.email':'office@college.edu?bcc=other','contact.whatsappNumber':'9876543210'})).toEqual({'contact.phone':'','contact.email':'','contact.whatsappNumber':''});
    });
    it('keeps placeholders out of organization structured data', () => {
        const json = buildOrganizationJsonLd({
            'contact.phone': '+91 91555 55555',
            'social.facebook': 'https://facebook.com/',
        });
        expect(json.contactPoint).toBeUndefined();
        expect(json.sameAs).toEqual([]);
        const genuine = buildOrganizationJsonLd({
            'contact.phone': '+91 91234 56789',
            'contact.email': 'help@example.edu',
            'social.facebook': 'https://facebook.com/examplepage',
        });
        expect(genuine.sameAs).toEqual(['https://facebook.com/examplepage']);
        expect(genuine.contactPoint).toEqual([expect.objectContaining({ telephone: '+91 91234 56789', email: 'help@example.edu' })]);
    });
});
