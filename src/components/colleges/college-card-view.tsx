'use client';

import Image from 'next/image';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { SafeLink } from '@/components/shared/safe-link';
import { Badge, RatingStars } from '@/components/ui/primitives';
import { publicImageMode, publicMediaUrl } from '@/lib/media/public-gallery-media';
import { CollegeCardActions } from './college-card-actions';
import type { CollegeCardData } from './college-card';

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const nonnegative = (value?: number) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
function amount(value?: number, code = 'INR') {
    if (!nonnegative(value)) return 'Not recorded';
    if (!/^[A-Z]{3}$/.test(code)) return value!.toLocaleString('en-IN') + ' (currency not recorded)';
    if (code === 'INR') return currency.format(value!);
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: code, minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value!);
}
const validRank = (value?: number) => typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

/** One accessible profile destination and separate compare/save controls.
 * Numerical values are catalogue records, with unknowns distinct from zero. */
export function CollegeCard({ college }: { college: CollegeCardData }) {
    const hasReviews = typeof college.ratingCount === 'number' && Number.isSafeInteger(college.ratingCount) && college.ratingCount > 0;
    const validRating = typeof college.rating === 'number' && Number.isFinite(college.rating) && college.rating >= 1 && college.rating <= 5;
    const logo = publicMediaUrl(college.logoUrl);
    const logoMode = logo ? publicImageMode(logo) : 'source-only';
    const placementYear = Number.isInteger(college.placementYear) && college.placementYear! >= 1900 && college.placementYear! <= 2100 ? String(college.placementYear) : 'year not recorded';
    const rankCaption = validRank(college.nirfRank) ? `NIRF Overall #${college.nirfRank}`
        : validRank(college.nirfCategoryRank) && college.nirfCategoryName ? `NIRF ${college.nirfCategoryName} #${college.nirfCategoryRank}` : null;
    const hasPlacement = nonnegative(college.averagePackage) || nonnegative(college.placementPercentage) && college.placementPercentage! <= 100;
    const rankYear = Number.isInteger(college.nirfYear) && college.nirfYear! >= 1900 && college.nirfYear! <= 2100 ? String(college.nirfYear) : 'year not recorded';
    return (
        <article className="group min-w-0 rounded-panel border border-line bg-white p-3 shadow-card transition-colors hover:border-navy-200 sm:p-5">
            <div className="flex min-w-0 items-start gap-3">
                <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-navy-50">
                    {logo && logoMode !== 'source-only' ? (
                        <Image src={logo} unoptimized={logoMode === 'direct'} alt="" width={56} height={56} className="h-14 w-14 object-contain p-1" />
                    ) : (
                        // A fixed local decorative SVG needs no optimizer or
                        // per-card Next Image loading/decoding component work.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src="/brand/college-placeholder.svg" alt="" aria-hidden="true" width={56} height={56}
                            loading="lazy" decoding="async" className="h-14 w-14 object-contain p-1" />
                    )}
                </span>
                <div className="min-w-0 flex-1">
                    <h3 className="break-words font-display text-base font-extrabold leading-snug text-navy-900 sm:text-lg [overflow-wrap:anywhere]">
                        <Link href={`/colleges/${college.slug}`} className="inline-flex min-h-11 items-center gap-1.5 hover:underline focus-visible:outline-2 focus-visible:outline-navy-600">
                            {college.name}<span aria-hidden="true" className="shrink-0 text-sm text-navy-600">→</span>
                        </Link>
                    </h3>
                    <p className="text-sm leading-relaxed text-ink-soft">
                        {[college.cityName, college.stateName].filter(Boolean).join(', ') || 'Location not recorded'} · {college.ownership || 'Ownership not recorded'}
                        {college.establishedYear ? ` · Est. ${college.establishedYear}` : ''}
                    </p>
                    <div className="mt-2 flex min-w-0 flex-wrap items-center gap-2">
                        {college.reviewStatus === 'approved' && hasReviews && validRating ? <RatingStars value={college.rating!} count={college.ratingCount!} /> : <span className="text-xs text-ink-soft">{college.reviewStatus === 'approved' && college.ratingCount === 0 ? 'No published reviews' : 'Approved review summary unavailable'}</span>}
                        {rankCaption && <Badge tone="navy" className="break-words">{rankCaption} · {rankYear}</Badge>}
                    </div>
                </div>
            </div>
            {college.courseDirectoryEvidence ? <div className="mt-3 rounded-xl border border-navy-100 bg-navy-50/60 px-3 py-2 text-xs leading-relaxed text-navy-800">
                {college.courseDirectoryEvidence.kind==='active-programme'
                    ? <span className="font-semibold">Matching active catalogue programme record</span>
                    : <>
                        <span className="font-semibold">JoSAA 2026–27 programme reference</span>
                        <p>{college.courseDirectoryEvidence.programmeCount} distinct four-year B.Tech programme code{college.courseDirectoryEvidence.programmeCount===1?'':'s'} listed by the issuer in that cycle. Not a current admission or seat-availability claim.</p>
                        <SafeLink href={college.courseDirectoryEvidence.sourceUrl} className="inline-flex min-h-11 font-semibold underline">Official institution seat-matrix reference</SafeLink>
                    </>}
            </div> : null}
            {(college.isFeatured || college.approvals.length > 0 || college.accreditation.length > 0) && <div className="mt-3 flex flex-wrap gap-1.5">
                {college.isFeatured && <Badge tone="solidOrange">Featured</Badge>}
                {college.approvals.slice(0, 3).map((approval, index) => <Badge key={approval + index} tone="neutral">{approval}</Badge>)}
                {college.accreditation.slice(0, 1).map((item) => <Badge key={item} tone="neutral">{item}</Badge>)}
            </div>}
            <dl className="mt-3 grid min-w-0 grid-cols-2 gap-2 rounded-2xl border border-line bg-muted/35 p-3 text-xs sm:grid-cols-3">
                <div className="col-span-2 min-w-0 border-b border-line pb-2 sm:col-span-1 sm:border-0 sm:pb-0">
                    <dt className="break-words text-ink-soft">Recorded annual fee (from)</dt>
                    <dd className="mt-1 break-words text-sm font-extrabold tabular-nums text-ink sm:text-xs sm:font-bold">{amount(college.feeMin, college.feeCurrency ?? '')}</dd>
                </div>
                <div className="min-w-0">
                    <dt className="break-words text-ink-soft">Recorded average package</dt>
                    <dd className="mt-1 break-words font-bold tabular-nums text-ink">{amount(college.averagePackage)}</dd>
                </div>
                <div className="min-w-0">
                    <dt className="text-ink-soft">Recorded placement rate</dt>
                    <dd className="mt-1 font-bold tabular-nums text-ink">{nonnegative(college.placementPercentage) && college.placementPercentage! <= 100 ? `${college.placementPercentage}%` : 'Not recorded'}</dd>
                </div>
            </dl>
            {(rankCaption || hasPlacement) && <p className="mt-2 text-xs leading-relaxed text-ink-soft">Recorded figures, not independently verified by this card.{hasPlacement ? ` Placement reporting: ${placementYear}; exact salary period and cohort not stated here.` : ''}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <CollegeCardActions slug={college.slug} name={college.name} id={college.id} className="[&_button]:min-h-11" />
            </div>
        </article>
    );
}
