'use client';

import Image from 'next/image';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { ArrowRight, CalendarDays, Compass, Search } from 'lucide-react';
import { SearchBox } from '@/components/search/search-box';
import { CounsellingForm } from '@/components/forms/counselling-form';
import { Icon } from '@/components/ui/icon';
import { HomepageSourceAttribution } from './source-attribution';
import { hasHomepageSource } from '@/config/homepage-sources';
import { toneStyles } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import type { HeroConfig, QuickActionsConfig } from '@/schemas/homepage.schema';
import type { ResolvedSection } from '@/services/homepage.service';
import type { SelectOption } from '@/types/common';

interface HeroSectionProps {
    hero: ResolvedSection<HeroConfig>;
    quickActions: ResolvedSection<QuickActionsConfig>;
    courses: SelectOption[];
    states: SelectOption[];
    consentText: string;
    showQuickActions: boolean;
}

const PHOTO_HERO_URL = '/brand/hero-students-photo.png';
const LEGACY_HERO_URLS = new Set([
    '/brand/hero-students.svg',
    '/brand/hero-students-mobile.svg',
]);

/** Respect custom editorial images; upgrade only the original seeded illustrations. */
function resolveHeroImage<T extends { url: string } | null | undefined>(image: T): T {
    if (!image || !LEGACY_HERO_URLS.has(image.url)) return image;
    return { ...image, url: PHOTO_HERO_URL } as T;
}

/**
 * Student-first entry point. Search and discovery are available without a lead
 * form; counselling remains an optional, independently configured next step.
 */
export function HeroSection({
    hero,
    quickActions,
    courses,
    states,
    consentText,
    showQuickActions,
}: HeroSectionProps) {
    const config = hero.config;
    const form = config.form;
    const image = resolveHeroImage(config.heroImage);
    const mobileImage = resolveHeroImage(config.heroImageMobile ?? image);
    const hasDesktopImage = Boolean(image?.url);
    const hasSameImage = image?.url === mobileImage?.url;
    const cards: QuickActionsConfig['cards'] = quickActions.config.cards.length
        ? quickActions.config.cards
        : [
            { title: 'Find courses', subtitle: 'Explore programmes and study pathways', icon: 'GraduationCap', url: '/courses', tone: 'blue' },
            { title: 'Find colleges', subtitle: 'Browse the institution directory', icon: 'Building2', url: '/colleges', tone: 'green' },
            { title: 'Compare colleges', subtitle: 'Review options side by side', icon: 'Target', url: '/compare-colleges', tone: 'purple' },
            { title: 'Get counselling', subtitle: 'Get help planning your next step', icon: 'Headphones', url: '/book-counselling', tone: 'orange' },
        ];
    const trustStats = config.trustStats.filter(hasHomepageSource);

    return (
        <section aria-labelledby="hero-heading" className="relative pb-7 pt-4 sm:pt-6 lg:pb-9 lg:pt-8">
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-96 bg-linear-to-b from-navy-50 via-white/40 to-transparent" />
            <div className="shell relative space-y-5 lg:space-y-6">
                <div className={cn(
                    'grid items-start gap-4 lg:gap-5',
                    form && 'lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.36fr)]',
                )}>
                    {/* Keep this surface unclipped so autocomplete results can extend beyond its bounds. */}
                    <div className="relative min-w-0 rounded-[24px] border border-navy-100 bg-white shadow-raised sm:rounded-[28px]">
                        <div className={cn(
                            'grid min-w-0 items-stretch',
                            hasDesktopImage && 'lg:grid-cols-[minmax(0,1fr)_minmax(160px,0.54fr)]',
                        )}>
                            <div className="relative min-w-0 p-4 sm:p-7 xl:p-8">
                                <div className="hero-title-col text-center lg:text-left">
                                    {config.eyebrow ? (
                                        <p className="inline-flex items-center gap-1.5 rounded-full bg-navy-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-navy-700">
                                            <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                            {config.eyebrow}
                                        </p>
                                    ) : null}
                                    <h1 id="hero-heading" className="hero-title mx-auto mt-4 font-display text-hero font-extrabold text-navy-900 lg:mx-0">
                                        {config.headingBeforeHighlight ?? hero.heading}{' '}
                                        <span className="text-orange-700">{config.highlightText ?? hero.subheading}</span>
                                    </h1>
                                    {hero.description ? (
                                        <p className="mx-auto mt-3 max-w-[46ch] text-sm leading-relaxed text-ink-soft sm:text-base lg:mx-0">
                                            {hero.description}
                                        </p>
                                    ) : null}
                                </div>

                                <div className="relative z-20 mt-5 rounded-[18px] border border-navy-100 bg-navy-50/50 p-3 sm:mt-7 sm:p-4">
                                    <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-navy-900">
                                        <Search className="h-4 w-4 shrink-0 text-navy-600" aria-hidden />
                                        {config.searchTitle ?? 'What do you want to study?'}
                                    </h2>
                                    <SearchBox placeholder={config.searchPlaceholder} size="lg" />
                                    {config.popularSearches.length > 0 ? (
                                        <div className="mt-4">
                                            <p className="mb-2 text-xs font-semibold text-ink-soft">
                                                {config.popularSearchesLabel ?? 'Popular searches'}
                                            </p>
                                            <div className="flex flex-wrap gap-2">
                                                {config.popularSearches.map((chip) => (
                                                    <Link
                                                        key={chip.label}
                                                        href={chip.url}
                                                        className="chip min-h-10 px-3 text-xs hover:border-navy-200 hover:bg-white hover:text-navy-800"
                                                    >
                                                        {chip.label}
                                                    </Link>
                                                ))}
                                            </div>
                                        </div>
                                    ) : null}
                                </div>
                            </div>

                            {/* Keep the separate mobile editorial image, when configured. A shared
                                source renders once, avoiding two priority requests. */}
                            {image?.url ? (
                                <div className={cn(
                                    'relative min-w-0 overflow-hidden rounded-b-[24px] bg-linear-to-br from-navy-50 to-orange-50 lg:m-2 lg:ml-0 lg:rounded-[22px]',
                                    hasSameImage ? 'h-40 sm:h-52 lg:h-auto' : 'hidden lg:block',
                                )}>
                                    {showQuickActions && image.url === PHOTO_HERO_URL ? (
                                        <div className="absolute inset-x-4 top-5 z-10 hidden space-y-2 lg:block">
                                            <p className="px-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-navy-700">Make your next decision</p>
                                            <Link href="/college-match" className="flex items-center gap-2 rounded-xl border border-white/80 bg-white/80 px-3 py-2 text-xs font-bold text-navy-900 shadow-sm transition hover:bg-white">
                                                <Compass className="h-4 w-4 shrink-0 text-orange-700" aria-hidden />
                                                <span className="flex-1">Find my college match</span>
                                                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                            </Link>
                                            <Link href="/admission-calendar" className="flex items-center gap-2 rounded-xl border border-white/80 bg-white/80 px-3 py-2 text-xs font-bold text-navy-900 shadow-sm transition hover:bg-white">
                                                <CalendarDays className="h-4 w-4 shrink-0 text-orange-700" aria-hidden />
                                                <span className="flex-1">Check official admission dates</span>
                                                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                            </Link>
                                        </div>
                                    ) : null}
                                    <Image
                                        src={image.url}
                                        alt={image.alt ?? ''}
                                        fill
                                        priority
                                        sizes="(min-width: 1024px) 28vw, (min-width: 640px) 80vw, 95vw"
                                        className="object-contain object-bottom"
                                    />
                                </div>
                            ) : null}
                            {!hasSameImage && mobileImage?.url ? (
                                <div className="relative h-40 overflow-hidden rounded-b-[24px] bg-linear-to-br from-navy-50 to-orange-50 sm:h-52 lg:hidden">
                                    <Image
                                        src={mobileImage.url}
                                        alt={mobileImage.alt ?? ''}
                                        fill
                                        sizes="(min-width: 640px) 90vw, 95vw"
                                        className="object-contain object-bottom"
                                    />
                                </div>
                            ) : null}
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
                        <section aria-labelledby="next-step-heading" className={cn('rounded-[22px] border border-line bg-white p-4 shadow-card sm:p-5 lg:p-6', form && 'lg:col-span-2')}>
                            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                                <div className="min-w-0">
                                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-navy-600">Your admission journey</p>
                                    <h2 id="next-step-heading" className="mt-1 text-xl font-extrabold text-navy-900 sm:text-2xl">
                                        {quickActions.heading ?? 'Choose your next step'}
                                    </h2>
                                    <p className="mt-1 max-w-xl text-sm text-ink-soft">
                                        {quickActions.description ?? 'Explore at your own pace, from choosing a course to building a shortlist and planning your application.'}
                                    </p>
                                </div>
                                <Link
                                    href={quickActions.ctaUrl || "/admission-planner"}
                                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-navy-200 bg-navy-50 px-4 text-sm font-bold text-navy-800 transition-colors hover:bg-navy-100 sm:self-end"
                                >
                                    <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
                                    {quickActions.ctaLabel || "Plan my applications"}
                                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
                                </Link>
                            </div>
                            {cards.length > 0 ? (
                                <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                                    {cards.map((card) => (
                                        <li key={card.title} className="min-w-0">
                                            <Link
                                                href={card.url}
                                                className="group flex h-full min-h-24 items-start gap-3 rounded-[16px] border border-line bg-white p-3 transition-colors hover:border-navy-200 hover:bg-navy-50/45 sm:p-4"
                                            >
                                                <span className={cn(
                                                    'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
                                                    toneStyles[card.tone ?? 'navy'] ?? toneStyles.navy,
                                                )}>
                                                    <Icon name={card.icon} className="h-5 w-5" />
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="block break-words text-sm font-bold leading-snug text-navy-900">{card.title}</span>
                                                    {card.subtitle ? (
                                                        <span className="mt-1 block break-words text-xs leading-relaxed text-ink-soft">{card.subtitle}</span>
                                                    ) : null}
                                                </span>
                                                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-navy-600 transition-colors group-hover:text-orange-700" aria-hidden />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            ) : null}
                        </section>
                    ) : null}
                    {form ? (
                        <div className="relative min-w-0 lg:col-start-2 lg:row-start-1">
                            <CounsellingForm
                                title={form.title}
                                subtitle={form.subtitle}
                                submitLabel={form.submitLabel}
                                badges={form.badges}
                                courses={courses}
                                states={states}
                                showEmail={form.showEmail}
                                showState={form.showState}
                                consentText={consentText}
                                source="homepage_counselling_form"
                                sourceDetail="hero"
                                variant="dark"
                                className="rounded-[24px] lg:rounded-[28px]"
                            />
                        </div>
                    ) : null}
                </div>
            </div>
        </section>
    );
}
