import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { SiteFooterView } from '@/components/layout/site-footer-view';
import { UtilityBarView } from '@/components/layout/utility-bar-view';
import { StickyCta } from '@/components/homepage/sticky-cta';
import { WhatsappPanel } from '@/components/homepage/whatsapp-panel';
import { DEFAULT_BRANDING } from '@/lib/branding';
import { LEGACY_ADDRESS } from '@/lib/public-settings';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/components/forms/newsletter-form', () => ({ NewsletterForm: () => null }));

const footer = {
    columns: [], states: [], cities: [], legal: [],
    branding: DEFAULT_BRANDING, about: 'Explore admission guidance.',
    phone: '+91 91555 55555', email: '', address: LEGACY_ADDRESS,
    copyright: '', dataNotice: '', newsletterEnabled: false,
    androidUrl: 'https://play.google.com/', iosUrl: 'https://www.apple.com/app-store/',
    socialUrls: { 'social.instagram': 'https://instagram.com/' },
};
const sticky = {
    heading: 'Counselling', ctaLabel: 'Book counselling', ctaUrl: '/book-counselling',
    phone: '+91 91555 55555', whatsappUrl: 'https://wa.me/919155555555',
    showCall: true, showWhatsapp: true, callLabel: 'Call now', whatsappLabel: 'WhatsApp', whatsappSubLabel: 'Chat',
};

describe('public contact controls', () => {
    it('hides legacy seed contact, social and app links while keeping support reachable', () => {
        const html = renderToStaticMarkup(<SiteFooterView {...footer} />);
        expect(html).not.toContain('91555');
        expect(html).not.toContain(LEGACY_ADDRESS);
        expect(html).not.toContain('href="https://play.google.com/"');
        expect(html).not.toContain('href="https://www.apple.com/app-store/"');
        expect(html).not.toContain('href="https://instagram.com/"');
        expect(html).toContain('href="/contact"');
        expect(html).toContain('href="/colleges/state"');
    });

    it('retains configured contact channels and genuine social profile icons', () => {
        const html = renderToStaticMarkup(<SiteFooterView {...footer}
            phone="+91 91234 56789" email="help@example.com" address="Configured office"
            androidUrl="https://play.google.com/store/apps/details?id=org.example.app"
            socialUrls={{ 'social.instagram': 'https://instagram.com/example', 'social.youtube': 'https://youtube.com/@example' }}
        />);
        expect(html).toContain('href="tel:+919123456789"');
        expect(html).toContain('href="mailto:help@example.com"');
        expect(html).toContain('Configured office');
        expect(html).toContain('data-brand-icon="instagram"');
        expect(html).toContain('href="https://instagram.com/example"');
        expect(html).toContain('href="https://youtube.com/@example"');
        expect(html).toContain('href="https://play.google.com/store/apps/details?id=org.example.app"');
    });

    it('does not render generic app destinations in the utility bar', () => {
        const html = renderToStaticMarkup(<UtilityBarView message="Explore" showApp
            androidUrl="https://play.google.com/" iosUrl="https://www.apple.com/app-store/"
            email="" phone="+91 91555 55555"
        />);
        expect(html).not.toContain('href="https://play.google.com/"');
        expect(html).not.toContain('91555');
    });

    it('retains the booking action without offering a fake phone or WhatsApp contact', () => {
        const html = renderToStaticMarkup(<StickyCta {...sticky} />);
        expect(html).toContain('href="/book-counselling"');
        expect(html).not.toContain('tel:');
        expect(html).not.toContain('wa.me');
    });

    it('hides an unconfigured community invite rather than publishing a provider root', () => {
        expect(renderToStaticMarkup(<WhatsappPanel title="Join" ctaLabel="Join" groupUrl="https://chat.whatsapp.com/" showQr />)).toBe('');
        expect(renderToStaticMarkup(<WhatsappPanel title="Join" ctaLabel="Join" groupUrl="https://chat.whatsapp.com/ExampleInvite" showQr />)).toContain('href="https://chat.whatsapp.com/ExampleInvite"');
    });
});
