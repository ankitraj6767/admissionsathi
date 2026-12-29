import { IntentLink as Link } from '@/components/ui/intent-link';
import { CalendarDays, Compass, Search } from 'lucide-react';
import { SearchBox } from '@/components/search/search-box';
import { Icon } from '@/components/ui/icon';
import { HomeArrow } from './home-arrow';
import { BUNDLED_HERO_IMAGE, HeroArtwork, resolveHeroImage } from './hero-art';
import { HomepageSourceAttribution } from './source-attribution';
import { hasHomepageSource } from '@/config/homepage-sources';
import { toneStyles } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import type { HeroConfig, QuickActionsConfig } from '@/schemas/homepage.schema';
import type { ResolvedSection } from '@/services/homepage.service';
import type { ReactNode } from 'react';

interface HeroSectionProps {
    hero: ResolvedSection<HeroConfig>;
    quickActions: ResolvedSection<QuickActionsConfig>;
    formContent?: ReactNode;
    showQuickActions: boolean;
}

/**
 * Student-first entry point. Search and discovery are available without a lead
 * form; counselling remains an optional, independently configured next step.
 */
export function HeroSection({
    hero,
    quickActions,
    formContent,
    showQuickActions,
}: HeroSectionProps) {
    const config = hero.config;
    const form = config.form;
    const image = resolveHeroImage(config.heroImage);
    const mobileImage = resolveHeroImage(config.heroImageMobile ?? image);
    const hasDesktopImage = Boolean(image?.url);
    const cards: QuickActionsConfig['cards'] = quickActions.config.cards.length
        ? quickActions.config.cards
        : [
            { title: 'Find courses', subtitle: 'Explore programmes and study pathways', icon: 'GraduationCap', url: '/courses', tone: 'blue' },
            { title: 'Find colleges', subtitle: 'Browse the institution directory', icon: 'Building2', url: '/colleges', tone: 'green' },
            { title: 'Compare colleges', subtitle: 'Review options side by side', icon: 'Target', url: '/compare-colleges', tone: 'purple' },
            { title: 'Get counselling', subtitle: 'Get help planning your next step', icon: 'Headphones', url: '/book-counselling', tone: 'orange' },
        ];
    const trustStats = config.trustStats.filter(hasHomepageSource);
    const existingPaths = new Set([...cards.map((card) => card.url), ...config.popularSearches.map((chip) => chip.url), quickActions.ctaUrl]);
    const guideLinks = showQuickActions && image?.url === BUNDLED_HERO_IMAGE ? [
        { url: '/college-match', title: 'Find my college match' },
        { url: '/exams', title: 'Explore entrance exams' },
        { url: '/admission-calendar', title: 'Check official admission dates' },
    ].filter((link) => !existingPaths.has(link.url)) : [];

    return (
        <section aria-labelledby="hero-heading" className="relative pb-7 pt-4 sm:pt-5 lg:pb-9 lg:pt-6">
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-linear-to-b from-navy-100/70 via-navy-50/40 to-transparent" />
            <div className="shell relative space-y-5 lg:space-y-6">
                <div className={cn(
                    'grid min-w-0 items-start gap-3 lg:gap-4',
                    form && 'lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.43fr)]',
                    form && showQuickActions && 'lg:grid-rows-[auto_1fr]',
                )}>
                    {/* Keep this surface unclipped so autocomplete results can extend beyond its bounds. */}
                    <div data-home-hero-card className="relative min-w-0 rounded-[24px] border border-navy-800 bg-linear-to-br from-navy-900 via-navy-800 to-navy-700 shadow-raised sm:rounded-[28px]">
                        <div className={cn(
                            'grid min-w-0 items-stretch',
                            hasDesktopImage && 'lg:grid-cols-[minmax(0,1fr)_minmax(150px,0.42fr)]',
                        )}>
                            <div className="relative min-w-0 px-4 pt-5 sm:px-6 sm:pt-6 xl:px-8 xl:pt-7">
                                <div className="hero-title-col text-center lg:text-left">
                                    {config.eyebrow ? (
                                        <p className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.09em] text-navy-50">
                                            <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                            {config.eyebrow}
                                        </p>
                                    ) : null}
                                    <h1 id="hero-heading" className="mx-auto mt-3 max-w-[17ch] break-words font-display text-[clamp(1.75rem,5vw,2.85rem)] leading-[1.12] font-extrabold tracking-tight text-white [overflow-wrap:anywhere] lg:mx-0">
                                        {config.headingBeforeHighlight ?? hero.heading}{' '}
                                        <span className="text-orange-200">{config.highlightText ?? hero.subheading}</span>
                                    </h1>
                                    {hero.description ? (
                                        <p className="mx-auto mt-3 max-w-[46ch] break-words text-sm leading-relaxed text-navy-50 sm:text-base lg:mx-0">
                                            {hero.description}
                                        </p>
                                    ) : null}
                                </div>
                            </div>

                            <div className={cn('relative z-20 mx-3 my-4 min-w-0 rounded-[18px] border border-white/30 bg-white p-3 shadow-card sm:mx-5 sm:p-4 xl:mx-7', hasDesktopImage && 'lg:col-span-2 lg:row-start-2')}>
                                <div>
                                    <h2 className="mb-2.5 flex items-center gap-2 text-sm font-extrabold text-navy-900 sm:text-base">
                                        <Search className="h-4 w-4 shrink-0 text-navy-600" aria-hidden />
                                        {config.searchTitle ?? 'What do you want to study?'}
                                    </h2>
                                    <SearchBox placeholder={config.searchPlaceholder} size="lg" />
                                    {config.popularSearches.length > 0 ? (
                                        <div className="mt-3">
                                            <p className="mb-1.5 text-xs font-semibold text-ink-soft">
                                                {config.popularSearchesLabel ?? 'Popular searches'}
                                            </p>
                                            <div className="flex flex-wrap gap-1.5">
                                                {config.popularSearches.map((chip) => (
                                                    <Link
                                                        key={chip.label}
                                                        href={chip.url}
                                                        className="chip min-h-11 px-3 text-xs hover:border-navy-200 hover:bg-navy-50 hover:text-navy-800"
                                                    >
                                                        {chip.label}
                                                    </Link>
                                                ))}
                                            </div>
                                        </div>
                                    ) : null}
                                    {guideLinks.length > 0 && <nav aria-label="Admission decision tools" className={cn('mt-2.5 grid gap-1.5 border-t border-line pt-2', guideLinks.length > 1 && 'grid-cols-2', guideLinks.length === 3 && 'sm:grid-cols-3')}>
                                        {guideLinks.map((link, index) => <Link key={link.url} href={link.url} className={cn('inline-flex min-h-11 min-w-0 items-center justify-between gap-1.5 rounded-lg bg-navy-50 px-2.5 py-1.5 text-xs font-bold leading-snug text-navy-800 hover:bg-navy-100', guideLinks.length === 3 && index === 2 && 'col-span-2 sm:col-span-1')}><span className="min-w-0 break-words [overflow-wrap:anywhere]">{link.title}</span><HomeArrow className="text-navy-600" /></Link>)}
                                    </nav>}
                                </div>
                            </div>

                            <HeroArtwork desktop={image} mobile={mobileImage} withForm={Boolean(form)} compact />
                        </div>

                        {trustStats.length > 0 ? (
                            <ul aria-label="Admission Sathi statistics" className="grid grid-cols-2 gap-px overflow-hidden rounded-b-[24px] border-t border-line bg-line sm:grid-cols-4">
                                {trustStats.map((stat) => (
                                    <li key={stat.label} className="flex min-w-0 items-center gap-2 bg-white px-3 py-3 sm:px-4">
                                        <span className={cn(
                                            'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                                            toneStyles[stat.tone ?? 'navy'] ?? toneStyles.navy,
                                        )}>
                                            <Icon name={stat.icon} className="h-4 w-4" />
                                        </span>
                                        <div className="min-w-0">
                                            <p className="break-words text-sm font-extrabold leading-tight text-navy-900">{stat.value}</p>
                                            <p className="mt-0.5 break-words text-xs leading-snug text-ink-soft">{stat.label}</p>
                                            <HomepageSourceAttribution sourceUrl={stat.sourceUrl} asOf={stat.asOf} />
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        ) : null}
                    </div>

                    {showQuickActions ? (
                        <section aria-labelledby="next-step-heading" className={cn('rounded-[22px] border border-line bg-white p-3.5 shadow-card sm:p-5 lg:p-5', form && 'lg:col-start-1 lg:row-start-2')}>
                            <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between">
                                <div className="min-w-0">
                                    <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-navy-600">Your admission journey</p>
                                    <h2 id="next-step-heading" className="mt-1 text-xl font-extrabold leading-tight text-navy-900 sm:text-2xl">
                                        {quickActions.heading ?? 'Choose your next step'}
                                    </h2>
                                    <p className="mt-1 max-w-xl break-words text-sm leading-snug text-ink-soft">
                                        {quickActions.description ?? 'Explore at your own pace, from choosing a course to building a shortlist and planning your application.'}
                                    </p>
                                </div>
                                <Link
                                    href={quickActions.ctaUrl || "/admission-planner"}
                                    className="inline-flex min-h-11 max-w-full shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-navy-800 px-3 text-sm font-bold text-white transition-colors hover:bg-navy-700 sm:self-end"
                                >
                                    <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
                                    {quickActions.ctaLabel || "Plan my applications"}
                                    <HomeArrow className="h-4 w-4 shrink-0" />
                                </Link>
                            </div>
                            {cards.length > 0 ? (
                                <ul className={cn("grid grid-cols-2 gap-2.5", !form && "lg:grid-cols-4")}>
                                    {cards.map((card) => (
                                        <li key={card.title} className="min-w-0">
                                            <Link
                                                href={card.url}
                                                className="group relative flex h-full min-h-24 min-w-0 flex-col items-start gap-2 rounded-[16px] border border-line bg-muted/45 p-2.5 transition-colors hover:border-navy-300 hover:bg-navy-50 sm:flex-row sm:items-center sm:gap-3 sm:p-3"
                                            >
                                                <span className={cn(
                                                    'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11',
                                                    toneStyles[card.tone ?? 'navy'] ?? toneStyles.navy,
                                                )}>
                                                    <Icon name={card.icon} className="h-5 w-5" />
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="block break-words text-sm font-bold leading-tight text-navy-900 [overflow-wrap:anywhere]">{card.title}</span>
                                                    {card.subtitle ? (
                                                        <span className="mt-1 block break-words text-xs leading-snug text-ink-soft [overflow-wrap:anywhere]">{card.subtitle}</span>
                                                    ) : null}
                                                </span>
                                                <HomeArrow className="absolute right-2.5 top-3 h-4 w-4 text-navy-600 transition-colors group-hover:text-orange-700 sm:static sm:self-center" />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            ) : null}
                        </section>
                    ) : null}
                    {form ? (
                        <div data-home-callback-form className={cn("relative min-w-0 lg:col-start-2 lg:row-start-1", showQuickActions && "lg:row-span-2")}>
                            {formContent}
                        </div>
                    ) : null}
                </div>
            </div>
        </section>
    );
}
