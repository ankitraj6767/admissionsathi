'use client';

import { Compass, Mail, Phone, Smartphone } from 'lucide-react';
import { LiveClock } from './live-clock';
import { publicDestination, publicPhoneContact, publicEmailContact } from '@/lib/public-settings';

interface UtilityBarProps {
    message: string;
    showApp: boolean;
    androidUrl: string;
    iosUrl: string;
    email: string;
    phone: string;
}

/** Compact utility bar; never renders links without actual configured destinations. */
export function UtilityBarView({ message, showApp, androidUrl, iosUrl, email, phone }: UtilityBarProps) {
    const android = showApp ? publicDestination(androidUrl) : '';
    const ios = showApp ? publicDestination(iosUrl) : '';
    const contact = publicPhoneContact(phone);
    const mailbox=publicEmailContact(email);

    return (
        <div className="border-b border-line bg-navy-50">
            <div className="header-shell flex min-h-8 flex-wrap items-center justify-center gap-x-4 gap-y-1 py-1.5 text-xs text-ink-soft md:justify-between">
                {message ? (
                    <p className="flex min-w-0 max-w-full items-center gap-1.5 text-center font-medium leading-snug text-navy-900 md:text-left">
                        <Compass className="h-3.5 w-3.5 shrink-0 text-navy-600" aria-hidden />
                        <span className="min-w-0 break-words [overflow-wrap:anywhere]">{message}</span>
                    </p>
                ) : null}
                <LiveClock className="hidden items-center justify-center gap-1.5 whitespace-nowrap xl:flex" />

                {(android || ios || mailbox || contact) ? (
                    <div className="hidden min-w-0 flex-wrap items-center gap-x-3 gap-y-1 md:flex xl:gap-x-4">
                        {android || ios ? (
                            <div className="flex items-center gap-2">
                                <Smartphone className="h-4 w-4 text-navy-600" aria-hidden />
                                {android ? <a href={android} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy-800 hover:underline">Android app</a> : null}
                                {ios ? <a href={ios} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy-800 hover:underline">iOS app</a> : null}
                            </div>
                        ) : null}
                        {mailbox ? (
                            <a href={mailbox.href} className="flex min-w-0 items-center gap-1.5 hover:underline">
                                <Mail className="h-3.5 w-3.5 shrink-0 text-navy-600" aria-hidden />
                                <span className="min-w-0 break-words">{mailbox.display}</span>
                            </a>
                        ) : null}
                        {contact ? (
                            <a href={contact.href} className="flex items-center gap-1.5 whitespace-nowrap font-semibold text-navy-800 hover:underline" data-analytics="phone_click">
                                <Phone className="h-3.5 w-3.5 shrink-0 text-navy-600" aria-hidden />
                                <span>{contact.display}</span>
                            </a>
                        ) : null}
                    </div>
                ) : null}
            </div>
        </div>
    );
}
