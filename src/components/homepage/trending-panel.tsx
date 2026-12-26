'use client';

import { IntentLink as Link } from '@/components/ui/intent-link';
import { ArrowRight, ArrowUpRight, Flame } from 'lucide-react';
import { Card, EmptyState } from '@/components/ui/primitives';
import { SafeLink } from '@/components/shared/safe-link';
import { TRENDING_CATEGORY_LABELS, type TrendingCategory } from '@/config/constants';
import { siteConfig } from '@/config/site';
import { formatDate } from '@/lib/utils';
import { displayHost } from '@/lib/url';
import { publicNewsInternalPath, publicNewsSource } from '@/lib/news-destination';
import type { NewsPostDoc } from '@/db/models/content.model';
import type { ResolvedSection } from '@/services/homepage.service';
import type { TrendingConfig } from '@/schemas/homepage.schema';

/** Published notices. Editorial badge values alone do not establish a current live deadline. */
export function TrendingPanel({ section, updates }: {
    section: Pick<ResolvedSection<TrendingConfig>, 'heading' | 'ctaLabel' | 'ctaUrl'>;
    updates: Pick<NewsPostDoc, 'slug' | 'title' | 'category' | 'badge' | 'publishDate' | 'internalUrl' | 'externalUrl'>[];
}) {
    const ctaPath = publicNewsInternalPath(section.ctaUrl, siteConfig.url);
    const ctaSource = ctaPath ? null : publicNewsSource(section.ctaUrl, siteConfig.url);
    const ctaClass = 'flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-muted px-2 text-xs font-bold text-navy-700 transition-colors hover:bg-navy-50';

    return (
        <Card as="section" aria-labelledby="trending-heading" className="flex h-full min-w-0 flex-col" padded={false}>
            <div className="border-b border-line px-3.5 py-3">
                <div className="flex items-center gap-1.5">
                    <Flame className="h-4 w-4 shrink-0 text-orange" aria-hidden />
                    <h2 id="trending-heading" className="break-words text-sm font-extrabold text-navy-800">
                        {section.heading ?? 'Published updates'}
                    </h2>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">Published notices. Check their current status with the issuer.</p>
            </div>

            {updates.length === 0 ? (
                <div className="p-3">
                    <EmptyState
                        icon="Newspaper"
                        title="No published updates yet"
                        description="Check the official admission calendar and exam websites for current notices."
                        className="px-3 py-6"
                        action={<Link href="/admission-calendar" className="inline-flex min-h-11 items-center rounded-xl bg-navy px-3 text-xs font-bold text-white">Admission calendar →</Link>}
                    />
                </div>
            ) : (
                <ul className="min-w-0 flex-1 divide-y divide-line">
                    {updates.map((update) => {
                        const path = publicNewsInternalPath(update.internalUrl, siteConfig.url);
                        const source = publicNewsSource(update.externalUrl, siteConfig.url) ?? (path ? null : publicNewsSource(update.internalUrl, siteConfig.url));
                        const destination = path ?? (source ? null : `/news/${update.slug}`);
                        const rowClass = 'group block min-w-0 px-3.5 py-3 transition-colors hover:bg-navy-50/60';
                        const row = (
                            <span className="block min-w-0">
                                <span className="flex min-w-0 items-start justify-between gap-2">
                                    <span className="line-clamp-2 min-w-0 break-words text-sm font-bold leading-snug text-ink group-hover:text-navy-700">{update.title}</span>
                                    {!destination && source ? <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-navy-600" aria-hidden /> : null}
                                </span>
                                <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-ink-soft">
                                    <span className="font-semibold text-navy-700">{TRENDING_CATEGORY_LABELS[update.category as TrendingCategory] ?? update.category}</span>
                                    {update.publishDate ? <span>· Published {formatDate(update.publishDate)}</span> : <span>· Publication date not recorded</span>}
                                </span>
                                {source ? <span className="mt-1 block break-all text-[10.5px] text-ink-soft">Linked source: {displayHost(source)}</span> : null}
                            </span>
                        );
                        return (
                            <li key={update.slug}>
                                {destination ? (
                                    <Link href={destination} className={rowClass}>{row}</Link>
                                ) : (
                                    <SafeLink href={source} showIcon={false} className={rowClass}>{row}<span className="sr-only"> (opens in a new tab)</span></SafeLink>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}

            {section.ctaLabel && (ctaPath || ctaSource) ? (
                <div className="border-t border-line p-2">
                    {ctaPath ? (
                        <Link href={ctaPath} className={ctaClass}>{section.ctaLabel}<ArrowRight className="h-3.5 w-3.5" aria-hidden /></Link>
                    ) : (
                        <SafeLink href={ctaSource} className={ctaClass}>{section.ctaLabel}</SafeLink>
                    )}
                </div>
            ) : null}
        </Card>
    );
}
