import { IntentLink as Link } from '@/components/ui/intent-link';
import { HomeArrow } from './home-arrow';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { replaceLegacyHomepageCopy } from '@/config/homepage-sources';
import { getVerifiedPredictorEntrypoint } from '@/lib/verified-predictor-entrypoints';
import type { PredictorDoc } from '@/db/models/predictor.model';
import type { ResolvedSection } from '@/services/homepage.service';
import type { CollegePredictorConfig } from '@/schemas/homepage.schema';

const iconTone: Record<string, string> = {
    navy: 'bg-navy-50 text-navy-700',
    blue: 'bg-blue-50 text-blue',
    orange: 'bg-orange-50 text-orange-600',
    teal: 'bg-teal-50 text-teal-600',
    green: 'bg-green-50 text-green',
    purple: 'bg-purple-50 text-purple',
    pink: 'bg-pink-50 text-pink',
};

const sourceTools = [
    { href: '/rank-evidence', title: 'JEE Advanced rank evidence', detail: 'Historical score–CRL planning range', icon: 'BarChart3' },
    { href: '/neet-ug-score-evidence', title: 'NEET UG score evidence', detail: 'NTA historical score and AIR bounds', icon: 'Activity' },
    { href: '/historical-admission-ranks', title: 'Compare college cutoffs', detail: 'Official exam and state counselling guides', icon: 'GraduationCap' },
] as const;

/** Published CMS profiles remain optional; official evidence routes are
 * independent of their datasets and appear when this section is enabled. */
export function PredictorStrip({
    section,
    predictors,
}: {
    section: ResolvedSection<CollegePredictorConfig>;
    predictors: Pick<PredictorDoc, 'slug' | 'name' | 'examShortName' | 'icon' | 'themeColor' | 'ctaLabel'>[];
}) {
    if (!section.isEnabled) return null;
    const config = section.config;
    const moreHref = section.ctaUrl || '/predictors';
    const selected = new Set<string>([moreHref]);
    const cards = predictors.slice(0, config.limit).filter(predictor => {
        const href = `/predictors/${predictor.slug}`;
        if (selected.has(href)) return false;
        selected.add(href);
        return true;
    });
    const guides = sourceTools.filter(tool => !selected.has(tool.href));

    return (
        <section
            aria-labelledby="predictor-heading"
            className="rounded-panel border border-navy-700 bg-linear-to-br from-navy-900 to-navy-700 p-4 text-white shadow-raised sm:p-5"
        >
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
                <div className="min-w-0 sm:flex-1">
                    <p className="text-xs font-bold uppercase tracking-wide text-orange-200">Plan with official evidence</p>
                    <h2 id="predictor-heading" className="mt-1 break-words font-display text-xl font-extrabold leading-tight text-white sm:text-2xl">
                        {section.heading ?? 'Rank & college predictors'}
                    </h2>
                    {section.description ? (
                        <p className="mt-2 text-sm leading-relaxed text-navy-50">{replaceLegacyHomepageCopy(section.description)}</p>
                    ) : null}
                </div>
                <Link href={moreHref} className="inline-flex min-h-11 max-w-full items-center gap-2 self-start rounded-xl border border-white/30 bg-white/10 px-3 py-2 text-sm font-bold text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                    <span className="break-words">{section.ctaLabel || config.moreCardLabel}{!section.ctaLabel && config.moreCardCtaLabel ? <span className="block text-xs text-navy-50">{config.moreCardCtaLabel}</span> : null}</span><HomeArrow />
                </Link>
            </div>
            {guides.length > 0 && <ul aria-label="Official evidence shortcuts" className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {guides.map(tool => <li key={tool.href} className="min-w-0">
                    <Link href={tool.href} className="flex min-h-11 h-full min-w-0 items-center gap-3 rounded-xl border border-white/25 bg-white p-3 text-navy-900 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700"><Icon name={tool.icon} className="h-5 w-5"/></span>
                        <span className="min-w-0 flex-1">
                            <span className="block break-words text-sm font-extrabold leading-snug">{tool.title}</span>
                            <span className="mt-1 block break-words text-xs leading-relaxed text-ink-soft">{tool.detail}</span>
                        </span>
                        <HomeArrow className="text-navy-700"/>
                    </Link>
                </li>)}
            </ul>}
            {cards.length > 0 && <div className="mt-4 border-t border-white/20 pt-3">
                <h3 className="text-sm font-bold text-white">Featured admission tools</h3>
                <ul className="mt-2 grid gap-2.5 sm:grid-cols-2">
                    {cards.map(predictor => {
                        const evidence = getVerifiedPredictorEntrypoint(predictor.slug);
                        return <li key={predictor.slug} className="min-w-0">
                            <Link href={`/predictors/${predictor.slug}`} className="flex min-h-11 h-full min-w-0 items-center gap-3 rounded-xl border border-white/25 bg-white/10 p-3 text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                                <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', iconTone[predictor.themeColor] ?? iconTone.navy)}>
                                    <Icon name={predictor.icon} className="h-5 w-5"/>
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block break-words text-sm font-extrabold leading-snug">{evidence?.exam ?? predictor.examShortName ?? predictor.name}</span>
                                    <span className="mt-1 block break-words text-xs leading-relaxed text-navy-50">{evidence ? 'Official admission evidence' : 'Dataset-based comparison profile'}</span>
                                    <span className="mt-1 block text-xs font-semibold text-orange-200">{evidence ? 'Open source guide' : predictor.ctaLabel ?? 'View tool'}</span>
                                </span>
                                <HomeArrow />
                            </Link>
                        </li>;
                    })}
                </ul>
            </div>}
            <p className="mt-3 text-xs leading-relaxed text-navy-50">Historical evidence is not an admission probability or guarantee. A comparison needs a matching source, metric and counselling scope.</p>
        </section>
    );
}
