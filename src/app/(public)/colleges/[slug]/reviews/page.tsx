import { notFound } from 'next/navigation';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { SectionCard } from '@/components/shared/content-blocks';
import { EmptyState, RatingStars } from '@/components/ui/primitives';
import { ReviewForm } from '@/components/colleges/review-form';
import { ReviewCard } from '@/components/reviews/review-card';
import { Pagination } from '@/components/shared/pagination';
import { SortSelect } from '@/components/shared/sort-select';
import { getCollegeDetail } from '@/services/college.service';
import { aggregateCollegeRating, listCollegeReviews } from '@/db/repositories/content.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { withHealthyReads } from '@/lib/db-read-context';
import { validPublicReviewRating } from '@/lib/review-privacy';
import { RATING_FIELDS } from '@/schemas/review.schema';
import { REVIEW_SORTS, resolveReviewFilters } from '@/services/review.service';

export const dynamic = 'force-dynamic';

export default async function CollegeReviewsPage({ params, searchParams }: {
    params: Promise<{ slug: string }>;
    searchParams: Promise<{ page?: string; sort?: string }>;
}) {
    const [{ slug }, query] = await Promise.all([params, searchParams]);
    const detail = await getCollegeDetail(slug);
    if (!detail || 'redirectTo' in detail) notFound();
    const { college } = detail;
    const basePath = `/colleges/${college.slug}/reviews`;
    const filters = resolveReviewFilters({ page: query.page, sort: query.sort });
    const canonical = { sort: filters.sort !== 'recent' ? filters.sort : undefined };
    const collegeId = String(college._id);
    const [reviews, summary] = await Promise.all([
        withHealthyReads(async () => toPlain(await listCollegeReviews(collegeId, filters))).catch(() => null),
        withHealthyReads(() => aggregateCollegeRating(collegeId)).then(value => ({ value })).catch(() => null),
    ]);
    const rating = summary?.value;
    const outOfRange = reviews && reviews.page > reviews.totalPages;

    return (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
            <div className="min-w-0 space-y-4">
                <SectionCard title="College reviews" icon="Star" description="Moderated experiences, not independently verified student status">
                    <div className="mb-4 rounded-xl border border-line bg-muted/40 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <h3 className="font-bold text-ink">Published review summary</h3>
                                {rating && reviews?.total === rating.count && validPublicReviewRating(rating.overall) ? <>
                                    <p className="mt-2 text-3xl font-extrabold text-navy-800">{rating.overall.toFixed(1)} <span className="text-sm font-semibold text-ink-soft">/ 5</span></p>
                                    <RatingStars value={rating.overall} showValue={false} />
                                    <p className="text-sm text-ink-soft">{rating.count.toLocaleString('en-IN')} approved reviews</p>
                                </> : <p className="mt-2 text-sm text-ink-soft">{summary && reviews?.total === 0 && !rating ? 'No rating yet' : 'Rating summary currently unavailable'}</p>}
                            </div>
                            <a href="#write-review" className="inline-flex min-h-11 items-center rounded-xl bg-navy-800 px-4 text-sm font-semibold text-white">Write a review</a>
                        </div>
                        {rating && reviews?.total === rating.count ? <dl className="mt-4 grid gap-2 sm:grid-cols-2">
                            {RATING_FIELDS.filter(f => f.key !== 'overall').map(field => {
                                const value = rating[field.key];
                                return <div key={field.key} className="flex items-center justify-between gap-2 rounded-lg bg-white p-2 text-sm">
                                    <dt className="min-w-0 text-ink-soft">{field.label}</dt>
                                    <dd className="shrink-0 font-bold text-ink">{validPublicReviewRating(value) ? `${value.toFixed(1)} / 5` : 'Not recorded'}</dd>
                                </div>;
                            })}
                        </dl> : null}
                        <p className="mt-3 text-xs leading-relaxed text-ink-soft">Individual opinions are not institutional evidence or admission guarantees. Check <Link href={`/colleges/${college.slug}/fees`} className="font-semibold underline">fees</Link> and <Link href={`/colleges/${college.slug}/placements`} className="font-semibold underline">placement information</Link> separately.</p>
                    </div>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <p role="status" className="text-sm font-semibold text-ink">{reviews ? `${reviews.total.toLocaleString('en-IN')} published review${reviews.total === 1 ? '' : 's'}` : 'Reviews unavailable'}</p>
                        <SortSelect options={REVIEW_SORTS} basePath={basePath} defaultValue="recent" />
                    </div>
                    {!reviews ? <EmptyState icon="Star" title="Reviews could not be loaded" description="Try again later. We cannot confirm the published count right now." action={<Link href={basePath} className="font-semibold underline">Return to first page</Link>} />
                        : outOfRange ? <EmptyState icon="Star" title="This review page is no longer available" description="Review counts can change after moderation." action={<Link href={basePath} className="font-semibold underline">Back to first page</Link>} />
                        : reviews.items.length === 0 ? <EmptyState icon="Star" title="No published reviews yet" description="Share your own experience to help other applicants." action={<a href="#write-review" className="font-semibold underline">Write a review</a>} />
                        : <>
                            <ul className="space-y-3">{reviews.items.map(review => <li key={String(review._id)}><ReviewCard review={review} full /></li>)}</ul>
                            <Pagination className="mt-5" basePath={basePath} params={canonical} page={reviews.page} totalPages={reviews.totalPages} total={reviews.total} pageSize={reviews.pageSize} />
                        </>}
                </SectionCard>
            </div>
            <aside id="write-review" className="min-w-0 scroll-mt-28">
                <SectionCard title="Write a review" icon="Pencil" description="Your submission will be reviewed before publication.">
                    <ReviewForm key={collegeId} collegeId={collegeId} collegeSlug={college.slug} collegeName={college.shortName ?? college.name} />
                </SectionCard>
            </aside>
        </div>
    );
}
