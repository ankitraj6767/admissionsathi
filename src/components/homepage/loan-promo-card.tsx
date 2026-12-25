'use client';

import { IntentLink as Link } from '@/components/ui/intent-link';
import { ArrowRight } from 'lucide-react';
import { Icon } from '@/components/ui/icon';
import { hasHomepageSource } from '@/config/homepage-sources';
import { HomepageSourceAttribution } from './source-attribution';
import { cn } from '@/lib/utils';
import type { LoanPromoConfig } from '@/schemas/homepage.schema';

/**
 * Compact promo card for the homepage right rail.
 *
 * Sits beneath the AI and WhatsApp panels, where the column was previously running
 * short of the taller trending feed and leaving dead space. Deliberately a solid
 * tinted block rather than another white card, so the rail reads as three distinct
 * calls to action instead of one long list.
 */
const TONE_CLASSES: Record<string, string> = {
    teal: 'from-[#075a55] to-[#075d59]',
    green: 'from-[#176146] to-[#075a55]',
    navy: 'from-navy-700 to-navy-900',
    purple: 'from-purple to-navy-800',
    orange: 'from-orange-700 to-[#8f3309]',
    pink: 'from-[#a62262] to-purple',
    blue: 'from-blue to-navy-700',
};

export function LoanPromoCard({
    heading,
    description,
    ctaLabel,
    ctaUrl,
    config,
}: {
    heading: string;
    description?: string;
    ctaLabel: string;
    ctaUrl: string;
    config: LoanPromoConfig;
}) {
    const highlights = config.highlights.filter(hasHomepageSource);
    return (
        <section
            aria-labelledby="loan-promo-heading"
            className={cn(
                'relative overflow-hidden rounded-panel bg-gradient-to-br p-5 text-white shadow-card',
                TONE_CLASSES[config.tone] ?? TONE_CLASSES.teal,
            )}
        >
            {/* Decorative bloom; aria-hidden so it never reaches assistive tech. */}
            <span
                aria-hidden
                className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-white/10"
            />

            <div className="relative flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-white/20">
                    <Icon name={config.icon} className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                    <h2 id="loan-promo-heading" className="text-lg font-extrabold leading-tight text-white">
                        {heading}
                    </h2>
                    {description ? (
                        <p className="mt-2 text-sm leading-relaxed text-white/95">{description}</p>
                    ) : null}
                </div>
            </div>

            {highlights.length > 0 ? (
                <dl className="relative mt-3 grid gap-2 sm:grid-cols-2">
                    {highlights.map((item) => (
                        <div key={item.label} className="rounded-[10px] bg-white/12 px-2.5 py-1.5">
                            <dt className="text-[10px] uppercase tracking-wide text-white/70">{item.label}</dt>
                            <dd className="text-sm font-extrabold">
                                {item.value}
                                <HomepageSourceAttribution sourceUrl={item.sourceUrl} asOf={item.asOf} className="mt-1 block text-xs font-medium text-white" />
                            </dd>
                        </div>
                    ))}
                </dl>
            ) : null}

            <Link
                href={ctaUrl}
                className="relative mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-navy-800 transition-colors hover:bg-navy-50"
            >
                {ctaLabel}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
        </section>
    );
}
