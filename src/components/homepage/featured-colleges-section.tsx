'use client';

import { IntentLink as Link } from '@/components/ui/intent-link';
import Image from 'next/image';
import { IndianRupee, MapPin, TrendingUp } from 'lucide-react';
import { Badge, Card, RatingStars, SectionHeader } from '@/components/ui/primitives';
import { validPublicReviewRating } from '@/lib/review-privacy';
import type { FeaturedCollegesConfig } from '@/schemas/homepage.schema';

function recordedMoney(value?: number, currency?: string): string {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 'Not recorded';
    if (!currency || !/^[A-Z]{3}$/.test(currency)) return 'Currency not recorded';
    try { return new Intl.NumberFormat('en-IN', {style: 'currency', currency, maximumFractionDigits: 2}).format(value); }
    catch { return 'Currency not recorded'; }
}

/**
 * Featured colleges grid.
 *
 * The homepage previously showcased courses, predictors and tools but never a
 * single college, which is the thing most visitors arrive looking for. Each card is
 * a compact version of the college listing card so the two read consistently.
 */
export function FeaturedCollegesSection({
    heading,
    description,
    ctaLabel,
    ctaUrl,
    colleges,
    config,
}: {
    heading: string;
    description?: string;
    ctaLabel?: string;
    ctaUrl?: string;
    colleges: {
        slug: string;
        name: string;
        cityName: string;
        stateName: string;
        ownership: string;
        logoUrl?: string;
        logoAlt?: string;
        nirfRank?: number;
        nirfYear?: number;
        rating?: number;
        ratingCount?: number;
        feeMin?: number;
        feeCurrency?: string;
        averagePackage?: number;
        placementYear?: number;
    }[];
    config: FeaturedCollegesConfig;
}) {
    if (colleges.length === 0) return null;

    return (
        <Card as="section" aria-labelledby="featured-colleges-heading">
            <SectionHeader
                headingId="featured-colleges-heading"
                title={heading}
                description={description}
                ctaLabel={ctaLabel}
                ctaUrl={ctaUrl}
                compact
            />

            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {colleges.map((college) => (
                    <li key={college.slug}>
                        <article className="flex h-full flex-col rounded-[14px] border border-line bg-white p-3.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-navy-200 hover:shadow-card">
                            <div className="flex items-start gap-2.5">
                                {college.logoUrl ? (
                                    <Image
                                        src={college.logoUrl}
                                        alt={college.logoAlt ?? `${college.name} logo`}
                                        width={40}
                                        height={40}
                                        className="h-10 w-10 shrink-0 rounded-[9px] border border-line object-contain p-0.5"
                                    />
                                ) : (
                                    <span
                                        aria-hidden
                                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] bg-navy-50 text-[13px] font-extrabold text-navy-700"
                                    >
                                        {college.name.slice(0, 2).toUpperCase()}
                                    </span>
                                )}

                                <div className="min-w-0 flex-1">
                                    <h3 className="break-words text-[13px] font-extrabold leading-snug text-ink">
                                        <Link href={`/colleges/${college.slug}`} className="inline-flex min-h-11 items-center hover:text-navy-700 hover:underline focus-visible:outline-2 focus-visible:outline-navy-600">
                                            {college.name}<span className="sr-only"> — college profile</span>
                                        </Link>
                                    </h3>
                                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-soft">
                                        <MapPin className="h-3 w-3 shrink-0" aria-hidden />
                                        <span className="truncate">
                                            {college.cityName}
                                            {college.stateName ? `, ${college.stateName}` : ''}
                                        </span>
                                    </p>
                                </div>
                            </div>

                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                <Badge tone={college.ownership === 'Government' ? 'navy' : 'purple'}>
                                    {college.ownership}
                                </Badge>
                                {college.nirfRank ? (
                                    <Badge tone="orange">NIRF overall #{college.nirfRank}{college.nirfYear ? ` · ${college.nirfYear}` : ' · year not recorded'}</Badge>
                                ) : null}
                                {config.showRating && validPublicReviewRating(college.rating) && (college.ratingCount ?? 0) > 0 ? (
                                    <RatingStars value={college.rating} size="sm" count={college.ratingCount} />
                                ) : null}
                            </div>

                            {config.showFees || config.showPlacement ? <dl className="mt-2.5 grid grid-cols-2 gap-2 border-t border-line pt-2.5 text-xs">
                                {config.showFees ? (
                                    <div>
                                        <dt className="flex items-center gap-1 text-ink-soft">
                                            <IndianRupee className="h-3 w-3" aria-hidden />
                                            Recorded fee (from)
                                        </dt>
                                        <dd className="mt-0.5 font-bold text-ink">
                                            <Link href={`/colleges/${college.slug}/fees`} className="break-words underline decoration-line underline-offset-2 hover:decoration-navy-700">{recordedMoney(college.feeMin, college.feeCurrency)}<span className="sr-only"> — fee information</span></Link>
                                        </dd>
                                    </div>
                                ) : null}
                                {config.showPlacement ? (
                                    <div>
                                        <dt className="flex items-center gap-1 text-ink-soft">
                                            <TrendingUp className="h-3 w-3" aria-hidden />
                                            Recorded avg package
                                        </dt>
                                        <dd className="mt-0.5 font-bold text-ink">
                                            <Link href={`/colleges/${college.slug}/placements`} className="break-words underline decoration-line underline-offset-2 hover:decoration-navy-700">{recordedMoney(college.averagePackage, 'INR')}<span className="sr-only"> — placement information</span></Link>
                                            {typeof college.averagePackage === 'number' && Number.isFinite(college.averagePackage) && college.averagePackage >= 0 ? <span className="block text-[10px] font-normal text-ink-soft">{college.placementYear ?? 'Year not recorded'}</span> : null}
                                        </dd>
                                    </div>
                                ) : null}
                            </dl> : null}

                            <div className="mt-auto pt-2.5">
                                <Link
                                    href={`/colleges/${college.slug}/courses`}
                                    className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-xs font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600"
                                >
                                    Courses & fees
                                </Link>
                            </div>
                        </article>
                    </li>
                ))}
            </ul>
        </Card>
    );
}
