// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
const mocks = vi.hoisted(() => ({ list: vi.fn(), aggregate: vi.fn(), detail: vi.fn() }));
vi.mock('@/services/college.service', () => ({ getCollegeDetail: mocks.detail }));
vi.mock('@/db/repositories/content.repository', () => ({ listCollegeReviews: mocks.list, aggregateCollegeRating: mocks.aggregate }));
vi.mock('@/db/repositories/base.repository', () => ({ toPlain: (value: unknown) => value }));
vi.mock('@/services/review.service', () => ({ REVIEW_SUB_RATINGS: [], REVIEW_SORTS: [], resolveReviewFilters: (params: { page?: string; sort?: string }) => ({ page: Number(params.page ?? 1), pageSize: 10, sort: params.sort ?? 'recent' }) }));
vi.mock('@/components/colleges/review-form', () => ({ ReviewForm: () => <div>Review form</div> }));
vi.mock('@/components/shared/sort-select', () => ({ SortSelect: () => <div>Sort reviews</div> }));
vi.mock('@/components/ui/intent-link', () => ({ IntentLink: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a> }));
import CollegeReviewsPage from '@/app/(public)/colleges/[slug]/reviews/page';
import { markReadFailure } from '@/lib/db-read-context';
const page = (number = '1') => CollegeReviewsPage({ params: Promise.resolve({ slug: 'college' }), searchParams: Promise.resolve({ page: number }) });
const empty = { items: [], total: 0, page: 1, totalPages: 1, pageSize: 10 };
beforeEach(() => {
    vi.resetAllMocks();
    mocks.detail.mockResolvedValue({ college: { _id: '507f1f77bcf86cd799439011', slug: 'college', name: 'College', rating: { overall: 4.9, count: 500 } } });
    mocks.list.mockResolvedValue(empty);
    mocks.aggregate.mockResolvedValue(null);
});
afterEach(cleanup);
it('does not use stale college rating from denormalized legacy fields', async () => {
    render(await page());
    expect(screen.getByText('No rating yet')).toBeInTheDocument();
    expect(screen.getByText('No published reviews yet')).toBeInTheDocument();
    expect(screen.queryByText(/4\.9/)).not.toBeInTheDocument();
    expect(screen.queryByText(/500/)).not.toBeInTheDocument();
});
it('reports handled review read failure as unavailable, never zero reviews', async () => {
    mocks.list.mockImplementation(async () => { markReadFailure(); return empty; });
    render(await page());
    expect(screen.getByText('Reviews could not be loaded')).toBeInTheDocument();
    expect(screen.queryByText('No published reviews yet')).not.toBeInTheDocument();
    expect(screen.queryByText('No rating yet')).not.toBeInTheDocument();
});
it('distinguishes a page beyond published results from no reviews', async () => {
    mocks.list.mockResolvedValue({ ...empty, page: 4, total: 2 });
    render(await page('4'));
    expect(screen.getByText('This review page is no longer available')).toBeInTheDocument();
    expect(screen.queryByText('No published reviews yet')).not.toBeInTheDocument();
});
