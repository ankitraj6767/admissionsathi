'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { CalendarCheck, ChevronDown, ChevronUp, MessageCircle, Phone } from 'lucide-react';
import { track } from '@/lib/analytics/client';
import { ANALYTICS_EVENTS } from '@/lib/analytics/events';
import { publicDestination, publicPhoneContact, publicWhatsappUrl } from '@/lib/public-settings';
import { cn } from '@/lib/utils';

function safeAction(value?: string): string {
    return value && !/[\\\u0000-\u001f\u007f]/.test(value) ? publicDestination(value) : '';
}

/** Homepage-only support shortcut. Visitors can compact it while exploring,
 * and the measured offset keeps footer links and keyboard focus unobscured. */
export function StickyCta({
    heading, description, ctaLabel, ctaUrl, phone, whatsappUrl, showCall, showWhatsapp, callLabel, whatsappLabel, whatsappSubLabel,
}: {
    heading: string;
    description?: string;
    ctaLabel: string;
    ctaUrl: string;
    phone?: string;
    whatsappUrl?: string;
    showCall: boolean;
    showWhatsapp: boolean;
    callLabel: string;
    whatsappLabel: string;
    whatsappSubLabel: string;
}) {
    const contactPhone = publicPhoneContact(phone);
    const contactWhatsapp = publicWhatsappUrl(whatsappUrl);
    const configuredCta = safeAction(ctaUrl);
    const [expanded, setExpanded] = useState(false);
    const [formInView, setFormInView] = useState(false);
    const [focusWithin, setFocusWithin] = useState(false);
    const suppressed = formInView && !focusWithin;
    const controlsId = useId();
    const regionRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const form = document.querySelector('[data-home-callback-form]');
        if (!form || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver(entries => {
            setFormInView(entries.some(entry => entry.isIntersecting));
        });
        observer.observe(form);
        return () => observer.disconnect();
    }, []);
    useEffect(() => {
        const region = regionRef.current;
        if (!region) return;
        const root = document.documentElement;
        const previous = root.style.getPropertyValue('--home-sticky-cta-height');
        const resize = () => {
            root.style.setProperty('--home-sticky-cta-height', `${suppressed ? 0 : Math.ceil(region.getBoundingClientRect().height)}px`);
        };
        resize();
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
        observer?.observe(region);
        window.addEventListener('resize', resize);
        return () => {
            observer?.disconnect();
            window.removeEventListener('resize', resize);
            if (previous) root.style.setProperty('--home-sticky-cta-height', previous);
            else root.style.removeProperty('--home-sticky-cta-height');
        };
    }, [expanded, suppressed]);

    return (
        <div ref={regionRef} hidden={suppressed}
            onFocusCapture={() => setFocusWithin(true)}
            onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocusWithin(false); }}
            className={cn('fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]',
                expanded ? 'border-t border-navy-900/40 bg-navy-800/98 backdrop-blur' : 'pointer-events-none')}
            role="region" aria-label="Counselling call to action" data-home-sticky-cta data-expanded={expanded}
        >
            <div className={cn('shell flex min-w-0 items-center gap-2', expanded ? 'py-2 sm:gap-3' : 'justify-end py-1')}>
                {expanded && (
                    <div className="hidden min-w-0 flex-1 md:block">
                        <p className="line-clamp-2 break-words text-sm font-extrabold text-white">{heading}</p>
                        {description ? <p className="line-clamp-2 break-words text-xs text-white/80">{description}</p> : null}
                    </div>
                )}
                <div id={controlsId} hidden={!expanded} className={cn('min-w-0 flex-1 flex-wrap items-center gap-1.5 sm:gap-2 md:flex-none', expanded ? 'flex' : 'hidden')}>
                    {showCall && contactPhone ? (
                        <a href={contactPhone.href} aria-label={callLabel + ': ' + contactPhone.display}
                            onClick={() => track({ name: ANALYTICS_EVENTS.phoneClick, properties: { placement: 'sticky_cta' } })}
                            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white/10 px-2 text-white focus-visible:outline-2 focus-visible:outline-white">
                            <Phone className="h-4 w-4 shrink-0" aria-hidden />
                            <span className="hidden max-w-[8rem] break-words text-xs leading-tight lg:block">{callLabel}<span className="block font-bold">{contactPhone.display}</span></span>
                        </a>
                    ) : null}
                    {showWhatsapp && contactWhatsapp ? (
                        <a href={contactWhatsapp} aria-label={whatsappLabel + ': ' + whatsappSubLabel} target="_blank" rel="noopener noreferrer"
                            onClick={() => track({ name: ANALYTICS_EVENTS.whatsappClick, properties: { placement: 'sticky_cta' } })}
                            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white/10 px-2 text-white focus-visible:outline-2 focus-visible:outline-white">
                            <MessageCircle className="h-4 w-4 shrink-0 text-green" aria-hidden />
                            <span className="hidden max-w-[8rem] break-words text-xs leading-tight lg:block">{whatsappLabel}<span className="block font-bold">{whatsappSubLabel}</span></span>
                        </a>
                    ) : null}
                    <Link href={configuredCta || '/book-counselling'}
                        className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl bg-orange-700 px-2.5 py-2 text-center text-xs font-bold leading-tight text-white shadow-sm transition-colors hover:bg-orange-600 focus-visible:outline-2 focus-visible:outline-white sm:px-4 sm:text-sm md:max-w-[19rem]">
                        <span className="min-w-0 break-words [overflow-wrap:anywhere]">{configuredCta ? ctaLabel : 'Request counselling'}</span>
                        <CalendarCheck className="h-4 w-4 shrink-0" aria-hidden />
                    </Link>
                </div>
                <button type="button" onClick={() => setExpanded((wasExpanded) => !wasExpanded)} aria-expanded={expanded} aria-controls={controlsId}
                    aria-label={expanded ? 'Compact counselling shortcuts' : 'Show counselling shortcuts'}
                    className={cn('inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange',
                        expanded ? 'bg-white/10' : 'pointer-events-auto bg-navy-800 px-4 text-sm shadow-raised')}>
                    {expanded ? <ChevronDown className="h-5 w-5" aria-hidden /> : <><ChevronUp className="h-4 w-4" aria-hidden /><span>Counselling</span></>}
                </button>
            </div>
        </div>
    );
}
