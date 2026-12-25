import { IntentLink as Link } from '@/components/ui/intent-link';
import { GraduationCap } from 'lucide-react';
import { Badge, RatingStars } from '@/components/ui/primitives';
import { REVIEW_SUB_RATINGS } from '@/services/review.service';
import { formatDate, truncate } from '@/lib/utils';
import { validPublicReviewRating, type PublicReview } from '@/lib/review-privacy';

/** Length at which the review body is trimmed on the hub (full text lives on the college page). */
const EXCERPT_LENGTH = 420;

/**
 * One approved review, rendered for the cross-college hub.
 * Takes an already-projected plain object (no `email`/`ipHash`), so this component
 * cannot leak reviewer PII even if a caller passes a wider document.
 */
export function ReviewCard({ review, full = false }: { review: PublicReview; full?: boolean }) {
    const excerpt = full ? review.reviewText : truncate(review.reviewText, EXCERPT_LENGTH);

    return (
        <article id={full ? `review-${String(review._id)}` : undefined} className="min-w-0 scroll-mt-28 break-words rounded-panel border border-line bg-white p-4 shadow-card transition-shadow hover:shadow-raised">
            <div className="flex flex-wrap items-start justify-between gap-2">
                {!full ? <div className="min-w-0">
                    <p className="text-[10.5px] font-bold uppercase tracking-wide text-ink-soft">College</p>
                    <h3 className="mt-0.5 text-[14px] font-extrabold leading-snug text-navy-800">
                        <Link href={`/colleges/${review.collegeSlug}`} className="hover:text-orange">
                            {review.collegeName}
                        </Link>
                    </h3>
                </div> : null}
                <div className="flex flex-wrap items-center gap-2">
                    {review.isFeatured ? <Badge tone="orange">Featured</Badge> : null}
                    {validPublicReviewRating(review.ratings.overall) ? <RatingStars value={review.ratings.overall} showValue /> : <span className="text-xs text-ink-soft">Rating not recorded</span>}
                </div>
            </div>

            <h3 className="mt-2.5 text-base font-extrabold text-ink">{review.title}</h3>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">{excerpt}</p>

            {review.pros || review.cons ? (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {review.pros ? (
                        <div className="rounded-[9px] border border-green/25 bg-green-50 px-2.5 py-2">
                            <p className="text-[10.5px] font-bold uppercase tracking-wide text-green">Pros</p>
                            <p className="mt-0.5 text-[12px] leading-relaxed text-ink">{full ? review.pros : truncate(review.pros, 200)}</p>
                        </div>
                    ) : null}
                    {review.cons ? (
                        <div className="rounded-[9px] border border-orange-100 bg-orange-50 px-2.5 py-2">
                            <p className="text-[10.5px] font-bold uppercase tracking-wide text-orange-700">Cons</p>
                            <p className="mt-0.5 text-[12px] leading-relaxed text-ink">{full ? review.cons : truncate(review.cons, 200)}</p>
                        </div>
                    ) : null}
                </div>
            ) : null}

            <dl className="mt-3 grid gap-1.5 rounded-[10px] border border-line bg-muted/50 p-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {REVIEW_SUB_RATINGS.map((field) => {
                    const value = review.ratings[field.key];
                    const recorded = validPublicReviewRating(value);
                    return (
                        <div key={field.key} className="flex items-center justify-between gap-2">
                            <dt className="min-w-0 text-[11px] text-ink-soft">{field.label}</dt>
                            <dd className="flex shrink-0 items-center gap-1.5">
                                <span aria-hidden className="hidden h-1.5 w-14 sm:block overflow-hidden rounded-full bg-line">
                                    <span
                                        className="block h-full rounded-full bg-navy-600"
                                        style={{ width: recorded ? `${(value / 5) * 100}%` : '0%' }}
                                    />
                                </span>
                                <span aria-label={recorded ? `${value.toFixed(1)} out of 5` : "Not recorded"} className="w-6 text-[11px] font-bold text-ink">{recorded ? value.toFixed(1) : '—'}</span>
                            </dd>
                        </div>
                    );
                })}
            </dl>

            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-soft">
                <span className="font-semibold text-ink">
                    {review.isAnonymous ? 'Anonymous reviewer' : review.authorName}
                </span>
                <span className="rounded-pill bg-muted px-1.5 py-0.5">Moderated submission</span>
                {!review.isAnonymous && review.courseName ? (
                    <span className="inline-flex items-center gap-1">
                        <GraduationCap className="h-3 w-3" aria-hidden />
                        {review.courseName} (self-reported)
                    </span>
                ) : null}
                {!review.isAnonymous && review.passingYear ? <span>• Self-reported batch of {review.passingYear}</span> : null}
                <span>• {formatDate(review.createdAt)}</span>
            </div>
            {!full ? <Link href={`/colleges/${review.collegeSlug}/reviews`} className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-navy-800 underline underline-offset-4">Read college reviews <span className="sr-only">for {review.collegeName}</span></Link> : null}
        </article>
    );
}
