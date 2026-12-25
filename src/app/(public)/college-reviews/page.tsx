import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PenLine } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { FilterPanel } from '@/components/shared/filter-panel';
import { SortSelect } from '@/components/shared/sort-select';
import { ReviewCard } from '@/components/reviews/review-card';
import { ReviewSummaryBand } from '@/components/reviews/review-summary-band';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/primitives';
import { buildMetadata } from '@/lib/seo/metadata';
import { withHealthyReads } from '@/lib/db-read-context';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';
import {
    REVIEW_SORTS,
    buildReviewFilterGroups,
    getApprovedReviewSummary,
    resolveReviewFilters,
    searchApprovedReviews,
    type ReviewsHubSearchParams,
} from '@/services/review.service';

export async function generateMetadata({
    searchParams,
}: {
    searchParams: Promise<ReviewsHubSearchParams>;
}): Promise<Metadata> {
    const params = await searchParams;
    const page = resolveReviewFilters(params).page ?? 1;

    return buildMetadata({
        title: page > 1
                ? `College Reviews — Page ${page}`
                : 'College Reviews — Ratings, Pros & Cons',
        description:
            'Explore moderated college review submissions covering placements, faculty, infrastructure, campus life and value. Student status is not independently verified.',
        path: '/college-reviews',
    });
}

export default async function CollegeReviewsHubPage({
    searchParams,
}: {
    searchParams: Promise<ReviewsHubSearchParams>;
}) {
    const params = await searchParams;
    const filters = resolveReviewFilters(params);

    const [reviews, summary, filterGroups] = await Promise.all([
        withHealthyReads(() => searchApprovedReviews(filters)).catch(() => null),
        withHealthyReads(() => getApprovedReviewSummary()).catch(() => null),
        withHealthyReads(() => buildReviewFilterGroups()).catch(() => null),
    ]);

    const canonical = { college: filters.collegeSlug, rating: filters.minRating?.toString(), sort: filters.sort !== "recent" ? filters.sort : undefined };
    const outOfRange = reviews && reviews.page > reviews.totalPages;
    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'College Reviews', href: '/college-reviews' },
                    ]),
                    buildItemListJsonLd(
                        (reviews?.items ?? []).map((review) => ({
                            name: `${review.collegeName} — ${review.title}`,
                            url: `/colleges/${review.collegeSlug}/reviews`,
                        })),
                        'College reviews',
                    ),
                ]}
            />

            <PageHeader
                eyebrow="Student voices"
                title="College reviews"
                description="Browse moderated submissions about college experience. Moderation does not independently establish enrollment, identity or the accuracy of every claim."
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'College Reviews' }]}
                actions={
                    <Button asChild variant="primary" size="sm">
                        <Link href="/colleges">
                            <PenLine className="h-4 w-4" aria-hidden />
                            Review your college
                        </Link>
                    </Button>
                }
            />

            <div className="shell py-6">
                <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
                    <div>
                        <FilterPanel groups={filterGroups ?? []} basePath="/college-reviews" title="Filter reviews" />
                        {!filterGroups ? <p className="mt-2 text-xs text-ink-soft">Filter options are temporarily unavailable.</p> : null}
                    </div>

                    <div className="min-w-0 space-y-4">
                        {summary ? <ReviewSummaryBand summary={summary} /> : <p className="rounded-xl border border-line p-4 text-sm text-ink-soft">All-college rating summary temporarily unavailable.</p>}

                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p role="status" className="text-sm text-ink-soft">{reviews ? `${reviews.total.toLocaleString("en-IN")} review${reviews.total === 1 ? "" : "s"} match your filters` : "Reviews unavailable"}</p>
                            <SortSelect options={REVIEW_SORTS} basePath="/college-reviews" defaultValue="recent" />
                        </div>

                        {!reviews ? <EmptyState icon="Star" title="Reviews could not be loaded" description="The published count is temporarily unavailable. Try again later." action={<Link href="/college-reviews" className="font-semibold underline">Return to reviews</Link>} /> : outOfRange ? <EmptyState icon="Star" title="This review page is no longer available" description="Return to the first page to browse published submissions." action={<Link href="/college-reviews" className="font-semibold underline">Back to reviews</Link>} /> : reviews.items.length === 0 ? (
                            <EmptyState
                                icon="Star"
                                title={filters.collegeSlug || filters.minRating ? "No reviews match these filters" : "No published reviews yet"}
                                description={filters.collegeSlug || filters.minRating ? "Try a different college or lower the minimum rating." : "Submissions appear only after approval. Publication is not guaranteed."}
                                action={
                                    <Button asChild variant="outline" size="sm">
                                        <Link href="/college-reviews">Clear filters</Link>
                                    </Button>
                                }
                            />
                        ) : (
                            <ul className="space-y-3">
                                {reviews.items.map((review) => (
                                    <li key={String(review._id)}>
                                        <ReviewCard review={review} />
                                    </li>
                                ))}
                            </ul>
                        )}

                        {reviews && !outOfRange && reviews.items.length > 0 ? <Pagination
                            basePath="/college-reviews"
                            params={canonical}
                            page={reviews.page}
                            totalPages={reviews.totalPages}
                            total={reviews.total}
                            pageSize={reviews.pageSize}
                        /> : null}
                    </div>
                </div>
            </div>
        </>
    );
}
