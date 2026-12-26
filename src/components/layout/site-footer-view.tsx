'use client';

import type { ComponentProps } from 'react';
import { FooterColumns, FooterDirectory } from './footer-directory';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { faFacebookF } from '@fortawesome/free-brands-svg-icons/faFacebookF';
import { faInstagram } from '@fortawesome/free-brands-svg-icons/faInstagram';
import { faLinkedinIn } from '@fortawesome/free-brands-svg-icons/faLinkedinIn';
import { faTelegram } from '@fortawesome/free-brands-svg-icons/faTelegram';
import { faXTwitter } from '@fortawesome/free-brands-svg-icons/faXTwitter';
import { faYoutube } from '@fortawesome/free-brands-svg-icons/faYoutube';
import { faApple } from '@fortawesome/free-brands-svg-icons/faApple';
import { faGooglePlay } from '@fortawesome/free-brands-svg-icons/faGooglePlay';
import type { IconDefinition } from '@fortawesome/free-brands-svg-icons';
import { ArrowRight, Mail, MapPin, Phone } from 'lucide-react';
import { BrandLogo } from './brand-logo';
import { NewsletterForm } from '@/components/forms/newsletter-form';
import { BrandIcon } from '@/components/ui/brand-icon';
import { LEGACY_ADDRESS, publicDestination, publicPhoneContact, publicEmailContact } from '@/lib/public-settings';
import { stripHtml } from '@/lib/utils';
import type { BrandingConfig } from '@/lib/branding';

const SOCIALS: { key: string; label: string; icon: IconDefinition }[] = [
    { key: 'social.facebook', label: 'Facebook', icon: faFacebookF },
    { key: 'social.instagram', label: 'Instagram', icon: faInstagram },
    { key: 'social.youtube', label: 'YouTube', icon: faYoutube },
    { key: 'social.linkedin', label: 'LinkedIn', icon: faLinkedinIn },
    { key: 'social.twitter', label: 'X', icon: faXTwitter },
    { key: 'social.telegram', label: 'Telegram', icon: faTelegram },
];

interface FooterProps extends ComponentProps<typeof FooterColumns>, ComponentProps<typeof FooterDirectory> {
    legal: { id: string; label: string; url: string }[];
    branding: BrandingConfig;
    about: string;
    phone: string;
    email: string;
    address: string;
    copyright: string;
    dataNotice: string;
    newsletterEnabled: boolean;
    newsletterAvailable?: boolean;
    androidUrl: string;
    iosUrl: string;
    socialUrls: Record<string, string>;
}

/** Full first-load HTML, with links and contact details drawn from the public settings. */
export function SiteFooterView({
    columns, states, cities, legal, branding, about, phone, email, address, copyright,
    dataNotice, newsletterEnabled, newsletterAvailable, androidUrl, iosUrl, socialUrls,
}: FooterProps) {
    const contactPhone = publicPhoneContact(phone);
    const mailbox=publicEmailContact(email);
    const contactAddress = address.trim() === LEGACY_ADDRESS ? '' : address;
    const android = publicDestination(androidUrl);
    const ios = publicDestination(iosUrl);
    const socials = SOCIALS.flatMap((social) => {
        const url = publicDestination(socialUrls[social.key]);
        return url ? [{ ...social, url }] : [];
    });

    return (
        <footer className="mt-10 border-t border-navy-800 bg-navy-900 text-white/85">
            <div className="shell py-8 sm:py-12">
                <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,2.5fr)]">
                    <div className="min-w-0">
                        <BrandLogo variant="dark" branding={branding} />
                        {about ? <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/80">{stripHtml(about)}</p> : null}
                        <Link href="/contact" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/5 px-4 text-sm font-bold text-white transition-colors hover:bg-white/10">
                            Contact support <ArrowRight className="h-4 w-4" aria-hidden />
                        </Link>

                        {contactPhone || mailbox || contactAddress ? (
                            <address className="mt-4 space-y-2 text-sm not-italic">
                                {contactPhone ? (
                                    <a href={contactPhone.href} className="flex min-h-9 items-center gap-2 text-white/80 hover:text-white hover:underline">
                                        <Phone className="h-4 w-4 shrink-0 text-orange-300" aria-hidden />
                                        {contactPhone.display}
                                    </a>
                                ) : null}
                                {mailbox ? (
                                    <a href={mailbox.href} className="flex min-h-9 items-center gap-2 text-white/80 hover:text-white hover:underline">
                                        <Mail className="h-4 w-4 shrink-0 text-orange-300" aria-hidden />
                                        <span className="min-w-0 break-words">{mailbox.display}</span>
                                    </a>
                                ) : null}
                                {contactAddress ? (
                                    <p className="flex items-start gap-2 text-white/80">
                                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange-300" aria-hidden />
                                        <span className="min-w-0 break-words">{contactAddress}</span>
                                    </p>
                                ) : null}
                            </address>
                        ) : null}

                        {socials.length > 0 ? (
                            <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Social profiles">
                                {socials.map((social) => (
                                    <a key={social.key} href={social.url} target="_blank" rel="noopener noreferrer" aria-label={social.label} className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/5 text-white transition-colors hover:border-orange-300 hover:bg-white/10">
                                        <BrandIcon icon={social.icon} className="h-4 w-4" />
                                    </a>
                                ))}
                            </div>
                        ) : null}

                        {android || ios ? (
                            <div className="mt-4 flex flex-wrap gap-2">
                                {android ? (
                                    <a href={android} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-3 text-sm font-semibold text-white hover:bg-white/10">
                                        <BrandIcon icon={faGooglePlay} className="h-4 w-4" /> Android app
                                    </a>
                                ) : null}
                                {ios ? (
                                    <a href={ios} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-3 text-sm font-semibold text-white hover:bg-white/10">
                                        <BrandIcon icon={faApple} className="h-4 w-4" /> iOS app
                                    </a>
                                ) : null}
                            </div>
                        ) : null}
                    </div>

                    <FooterColumns columns={columns} />
                </div>

                {newsletterEnabled ? (
                    <div className="mt-8 grid min-w-0 gap-4 rounded-[20px] border border-white/15 bg-white/5 p-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-center">
                        <div className="min-w-0">
                            <p className="text-lg font-extrabold text-white">Stay on top of admission updates</p>
                            <p className="mt-1 text-sm leading-relaxed text-white/80">
                                Browse current source-linked dates and choose whether to receive optional account alerts.
                            </p>
                        </div>
                        <NewsletterForm available={newsletterAvailable} />
                    </div>
                ) : null}

                <FooterDirectory states={states} cities={cities} />

                {dataNotice ? (
                    <p className="mt-6 rounded-xl border border-white/15 bg-white/5 p-4 text-xs leading-relaxed text-white/75">
                        {dataNotice}
                    </p>
                ) : null}
            </div>

            <div className="border-t border-white/15">
                <div className="shell flex flex-col items-center justify-between gap-3 py-4 text-sm text-white/75 md:flex-row">
                    {copyright ? <p>{copyright}</p> : null}
                    <nav aria-label="Legal">
                        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1">
                            {legal.map((item) => (
                                <li key={item.id}>
                                    <Link href={item.url} className="inline-flex min-h-10 items-center hover:text-white hover:underline">
                                        {item.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>
                </div>
            </div>
        </footer>
    );
}
