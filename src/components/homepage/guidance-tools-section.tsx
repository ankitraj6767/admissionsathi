'use client';

import { IntentLink as Link } from '@/components/ui/intent-link';
import { ArrowRight } from 'lucide-react';
import { Card } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { replaceLegacyHomepageCopy } from '@/config/homepage-sources';
import type { GuidanceToolsConfig } from '@/schemas/homepage.schema';
import type { ResolvedSection } from '@/services/homepage.service';

const tone: Record<string, string> = {
    navy: 'bg-navy-50 text-navy-700',
    blue: 'bg-blue-50 text-blue',
    orange: 'bg-orange-50 text-orange-700',
    teal: 'bg-teal-50 text-teal-600',
    green: 'bg-green-50 text-navy-700',
    purple: 'bg-purple-50 text-purple',
    pink: 'bg-pink-50 text-pink',
};

/** An accessible tool directory using the homepage builder's existing groups and links. */
export function GuidanceToolsSection({ section }: { section: ResolvedSection<GuidanceToolsConfig> }) {
    const groups = section.config.groups;
    if (groups.length === 0) return null;

    return (
        <section aria-labelledby="guidance-tools-heading" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-navy-600">Decision tools</p>
                    <h2 id="guidance-tools-heading" className="mt-1 text-xl font-extrabold text-navy-900 sm:text-2xl">
                        {section.heading ?? 'Tools for every stage'}
                    </h2>
                    <p className="mt-1 text-sm text-ink-soft">
                        {section.description ?? 'Find the right resources, from exploring options to preparing for exams and paying for your education.'}
                    </p>
                </div>
                {section.ctaLabel && section.ctaUrl ? (
                    <Link href={section.ctaUrl} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-bold text-navy-700 hover:bg-navy-50">
                        {section.ctaLabel}
                        <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
                    </Link>
                ) : null}
            </div>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2 sm:gap-4">
                {groups.map((group) => (
                    <Card key={group.title} className="flex h-full min-w-0 flex-col overflow-hidden" padded={false}>
                        <div className={cn('flex items-center gap-3 border-b border-line p-4', tone[group.tone ?? 'navy'] ?? tone.navy)}>
                            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/80 shadow-xs">
                                <Icon name={group.items[0]?.icon ?? 'Compass'} className="h-5 w-5" />
                            </span>
                            <h3 className="min-w-0 break-words text-base font-extrabold leading-tight text-navy-900">{group.title}</h3>
                        </div>

                        <ul className="flex-1 divide-y divide-line px-3 sm:px-4">
                            {group.items.map((item) => (
                                <li key={item.title}>
                                    <Link
                                        href={item.url}
                                        className="group flex min-h-14 items-center gap-3 rounded-xl px-1.5 py-3 transition-colors hover:bg-muted"
                                    >
                                        <span
                                            className={cn(
                                                'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                                                tone[item.tone ?? group.tone ?? 'navy'] ?? tone.navy,
                                            )}
                                        >
                                            <Icon name={item.icon} className="h-4 w-4" />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block break-words text-sm font-bold leading-snug text-ink group-hover:text-navy-700">
                                                {item.title}
                                            </span>
                                            {item.subtitle ? (
                                                <span className="mt-1 block break-words text-xs leading-relaxed text-ink-soft">
                                                    {replaceLegacyHomepageCopy(item.subtitle)}
                                                </span>
                                            ) : null}
                                        </span>
                                        <ArrowRight className="h-4 w-4 shrink-0 text-navy-500 transition-colors group-hover:text-orange-700" aria-hidden />
                                    </Link>
                                </li>
                            ))}
                        </ul>

                        {group.ctaLabel && group.ctaUrl ? (
                            <div className="border-t border-line p-3">
                                <Link
                                    href={group.ctaUrl}
                                    className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy-50 px-3 text-center text-sm font-bold text-navy-800 transition-colors hover:bg-navy-100"
                                >
                                    {group.ctaLabel}
                                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
                                </Link>
                            </div>
                        ) : null}
                    </Card>
                ))}
            </div>
        </section>
    );
}
