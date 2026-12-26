// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NewsPage from '@/app/(public)/news/(index)/page';
import NewsDetailPage from '@/app/(public)/news/[slug]/page';
import ArticlesPage from '@/app/(public)/filtered/articles/page';
import PublicError from '@/app/(public)/error';
import { NotFoundContent } from '@/components/layout/not-found-content';
import { ResourceListing } from '@/components/resources/resource-listing';
import { TrendingPanel } from '@/components/homepage/trending-panel';
import { DiscoverySearchForm } from '@/components/shared/discovery-search-form';
import { ListPageSkeleton } from '@/components/shared/list-page-skeleton';
import { siteConfig } from '@/config/site';
import { publicNewsInternalPath, publicNewsSource } from '@/lib/news-destination';

const mocks = vi.hoisted(() => ({
    searchNews: vi.fn(), searchArticles: vi.fn(), articleCategories: vi.fn(), listResources: vi.fn(), listPublishedExamOptions: vi.fn(), findResourceExamOptionBySlug: vi.fn(), getNewsBySlug: vi.fn(), listTrendingUpdates: vi.fn(), reportClientError: vi.fn(),
}));
vi.mock('@/services/editorial.service', () => ({ searchNews: mocks.searchNews, searchArticles: mocks.searchArticles, getArticleCategoryOptions:mocks.articleCategories }));
vi.mock('@/db/repositories/content.repository', () => ({ listResources: mocks.listResources, getNewsBySlug: mocks.getNewsBySlug, listTrendingUpdates: mocks.listTrendingUpdates }));
vi.mock('@/db/repositories/exam.repository', () => ({ listPublishedExamOptions: mocks.listPublishedExamOptions, findResourceExamOptionBySlug: mocks.findResourceExamOptionBySlug }));
vi.mock('@/db/repositories/base.repository', () => ({ toPlain: (value: unknown) => value }));
vi.mock('@/lib/cache', () => ({ cached: (fn: unknown) => fn, CACHE_TAGS: { exams: 'exams', resources: 'resources' }, CACHE_TTL: { long: 60, medium: 60 } }));
vi.mock('@/lib/observability/report-client', () => ({ reportClientError: mocks.reportClientError }));
vi.mock('@/components/search/search-box', () => ({
    SearchBox: ({ ariaLabel, initialQuery }: { ariaLabel: string; initialQuery: string }) => <input aria-label={ariaLabel} defaultValue={initialQuery} />,
}));

const result = (items: unknown[], total = items.length, page = 1) => ({ items, total, page, pageSize: 15, totalPages: Math.max(1, Math.ceil(total / 15)) });
const publication = new Date('2026-12-20T12:00:00Z');
const news = {
    _id: 'news-1', title: 'Fixture application notice', slug: 'fixture-notice', category: 'registration', badge: 'Closing Soon' as const,
    publishDate: publication, externalUrl: 'https://issuer.example/notices/notice.pdf', summary: 'Read the notice.',
};
const malformed = {
    ...news, _id: 'news-2', title: 'Malformed link notice', slug: 'malformed', externalUrl: 'javascript:alert(1)', internalUrl: '/\\external.example', badge: 'Live',
};

beforeEach(() => {
    mocks.searchNews.mockResolvedValue(result([]));
    mocks.searchArticles.mockResolvedValue(result([]));
    mocks.articleCategories.mockResolvedValue(['Exam Preparation','Admission Guidance']);
    mocks.listResources.mockResolvedValue(result([]));
    mocks.listPublishedExamOptions.mockResolvedValue([{ slug:'fixture-exam', shortName: 'Fixture exam' }]);
    mocks.findResourceExamOptionBySlug.mockResolvedValue(null);
    mocks.listTrendingUpdates.mockResolvedValue([]);
    mocks.getNewsBySlug.mockResolvedValue({ ...malformed, contentHtml: '<p>Previously published notice text.</p>' });
});

describe('resource and editorial discovery', () => {
    it('validates real in-site paths and safe labelled source URLs, rejecting lookalike external paths and credentials', () => {
        expect(publicNewsSource('https://issuer.example/notice.pdf')).toBe('https://issuer.example/notice.pdf');
        expect(publicNewsSource('javascript:alert(1)')).toBeNull();
        expect(publicNewsSource('https://user:password@issuer.example/notice')).toBeNull();
        expect(publicNewsSource('https:')).toBeNull();
        expect(publicNewsInternalPath('/exams/fixture?year=2027')).toBe('/exams/fixture?year=2027');
        expect(publicNewsInternalPath('https://site.example/colleges/fixture', 'https://site.example')).toBe('/colleges/fixture');
        expect(publicNewsInternalPath('https://external.example/notice', 'https://site.example')).toBeNull();
        expect(publicNewsInternalPath('//external.example')).toBeNull();
        expect(publicNewsInternalPath('/\\external.example')).toBeNull();
    });

    it('blocks private/capability destinations and same-site absolute source fallback without breaking public issuer links',()=>{
        const canonical='https://site.example';
        for(const path of ['/dashboard','/account/close','/newsletter/confirm?token=canary','/resource-access/study-guide','/%64ashboard','/colleges/../newsletter/unsubscribe','/verify-email','/directory-view/1','/compare-colleges?share=canary','/news/fixture?%74oken=canary','/colleges?q=good&callbackUrl=%2Fdashboard','/search?x=canary','/search?q=biology#access_token=canary']) {
            expect(publicNewsInternalPath(path,canonical)).toBeNull();
            expect(publicNewsInternalPath(canonical+path,canonical)).toBeNull();
            expect(publicNewsSource(canonical+path,canonical)).toBeNull();
            expect(publicNewsSource('http://www.site.example'+path,canonical)).toBeNull();
        }
        expect(publicNewsSource('https://issuer.example/notice.pdf?access_token=canary',canonical)).toBeNull();
        expect(publicNewsSource('https://issuer.example/notice.pdf#access_token=canary',canonical)).toBeNull();
        expect(publicNewsSource('https://issuer.example/notice.pdf?year=2027#page=3',canonical)).toBe('https://issuer.example/notice.pdf?year=2027#page=3');
        expect(publicNewsInternalPath('/colleges?state=bihar&sort=rank',canonical)).toBe('/colleges?state=bihar&sort=rank');
        expect(publicNewsInternalPath('/compare-colleges?colleges=one,two',canonical)).toBe('/compare-colleges?colleges=one,two');
        expect(publicNewsInternalPath('/exams/jee-main/application#registration',canonical)).toBe('/exams/jee-main/application#registration');
        expect(publicNewsInternalPath('https://www.site.example/official-exam-resources',canonical)).toBe('/official-exam-resources');
    });

    it('never exposes capability URL canaries across news list, detail, and homepage trending',async()=>{
        const unsafe={...news,title:'Private capability fixture',slug:'private-capability-fixture',internalUrl:siteConfig.url+'/newsletter/confirm?token=PUBLIC-LEAK-CANARY',externalUrl:siteConfig.url+'/resource-access/PRIVATE-CANARY'};
        mocks.searchNews.mockResolvedValue(result([unsafe]));
        const list=render(await NewsPage({searchParams:Promise.resolve({})}));
        expect(screen.getByRole('link',{name:unsafe.title})).toHaveAttribute('href','/news/private-capability-fixture');
        expect(list.container.innerHTML).not.toContain('CANARY');
        list.unmount();
        mocks.getNewsBySlug.mockResolvedValue({...unsafe,contentHtml:'<p>Public notice body.</p>'});
        const detail=render(await NewsDetailPage({params:Promise.resolve({slug:unsafe.slug})}));
        expect(screen.getByText('Public notice body.')).toBeTruthy();
        expect(screen.queryByRole('link',{name:/Open linked source/})).toBeNull();
        expect(detail.container.innerHTML).not.toContain('CANARY');
        detail.unmount();
        const home=render(<TrendingPanel section={{heading:'Published news',ctaLabel:'Private CTA',ctaUrl:unsafe.internalUrl}} updates={[unsafe]}/>);
        expect(screen.getByRole('link',{name:new RegExp(unsafe.title)})).toHaveAttribute('href','/news/private-capability-fixture');
        expect(screen.queryByRole('link',{name:'Private CTA'})).toBeNull();
        expect(home.container.innerHTML).not.toContain('CANARY');
    });

    it('native search preserves active type and year without preserving stale pagination', () => {
        const { container } = render(<DiscoverySearchForm action="/resources" query="biology" label="Search resources" placeholder="Topic" hidden={{ type: 'guide' }} year="2026" />);
        const form = container.querySelector('form')!;
        expect(form).toHaveAttribute('action', '/resources');
        expect(form).toHaveAttribute('method', 'get');
        expect(screen.getByLabelText('Search resources')).toHaveValue('biology');
        expect(screen.getByLabelText('Year (optional)')).toHaveValue(2026);
        expect(form.querySelector('[name="type"]')).toHaveValue('guide');
        expect(form.querySelector('[name="page"]')).toBeNull();
        expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument();
    });

    it('news search/filter/status links preserve the query, never present unsafe URLs or editorial labels as current', async () => {
        mocks.searchNews.mockResolvedValue(result([news, malformed]));
        const { container } = render(await NewsPage({ searchParams: Promise.resolve({ q: 'exam', category: 'registration', page: '2' }) }));
        expect(screen.getByLabelText('Search news')).toHaveValue('exam');
        expect(mocks.searchNews).toHaveBeenCalledWith({ q: 'exam', category: 'registration', page: 2, pageSize: 15 });
        const nav = screen.getByRole('navigation', { name: 'News topics' });
        expect(within(nav).getByRole('link', { name: 'Registration' })).toHaveAttribute('aria-current', 'page');
        expect(within(nav).getByRole('link', { name: 'Result' })).toHaveAttribute('href', '/news?q=exam&category=result');
        expect(screen.getByText('Editorial label: Closing Soon (check current status)')).toBeInTheDocument();
        expect(screen.getByText(/Linked source:/)).toHaveTextContent('issuer.example');
        expect(screen.getByRole('link', { name: /Open linked source/ })).toHaveAttribute('href', news.externalUrl);
        expect(screen.getByRole('link', { name: 'Malformed link notice' })).toHaveAttribute('href', '/news/malformed');
        expect(screen.getByText('External source not recorded')).toBeInTheDocument();
        expect(container.innerHTML).not.toContain('javascript:');
        expect(container.innerHTML).not.toContain('href="/\\external.example"');
    });

    it('homepage notice panel hides unverified live badges and rejects unsafe CMS destinations', () => {
        const { container, rerender } = render(<TrendingPanel section={{ heading: 'Published news', ctaLabel: 'More news', ctaUrl: '/news' }} updates={[]} />);
        expect(screen.getByText('No published updates yet')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Admission calendar/ })).toHaveAttribute('href', '/admission-calendar');
        expect(screen.queryByText(/Publish news items from the admin/)).not.toBeInTheDocument();
        rerender(<TrendingPanel section={{ heading: 'Published news', ctaLabel: 'Unsafe CTA', ctaUrl: 'javascript:alert(1)' }} updates={[{ ...news, badge: 'Closing Soon' }, { ...malformed, badge: 'Live' }]} />);
        expect(screen.getByRole('link', { name: /Fixture application notice/ })).toHaveAttribute('href', news.externalUrl);
        expect(screen.getByRole('link', { name: /Fixture application notice/ })).toHaveAttribute('target', '_blank');
        expect(screen.getByRole('link', { name: /Malformed link notice/ })).toHaveAttribute('href', '/news/malformed');
        expect(screen.queryByText('Closing Soon')).not.toBeInTheDocument();
        expect(screen.queryByText('Live')).not.toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Unsafe CTA' })).not.toBeInTheDocument();
        expect(container.innerHTML).not.toContain('javascript:');
    });

    it('notice detail preserves stored editorial text without unsafe source links', async () => {
        const { container } = render(await NewsDetailPage({ params: Promise.resolve({ slug: 'malformed' }) }));
        expect(screen.getByRole('heading', { level: 1, name: 'Malformed link notice' })).toBeInTheDocument();
        expect(screen.getByText('Previously published notice text.')).toBeInTheDocument();
        expect(screen.getByText('External source not recorded')).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: /Open linked source/ })).not.toBeInTheDocument();
        expect(container.innerHTML).not.toContain('javascript:');
    });

    it('resource results preserve year/topic filters and show unknown access separately from paid', async () => {
        mocks.listResources.mockResolvedValue(result([
            { _id: '1', slug: 'fixture-paper', title: 'Fixture paper', type: 'previous_year_paper', isFree: true, requiresLogin: false, year: 2026 },
            { _id: '2', slug: 'paid-paper', title: 'Paid paper', type: 'previous_year_paper', isFree: false },
            { _id: '3', slug: 'unknown-paper', title: 'Unknown access', type: 'previous_year_paper' },
            { _id: '4', slug: 'legacy-paper', title: 'Unknown login requirement', type: 'previous_year_paper', isFree: true },
        ]));
        render(await ResourceListing({ basePath: '/resources', title: 'Study resources', description: 'Published records', searchParams: { q: 'fixture', type: 'previous_year_paper', year: '2026', page: '3' } }));
        expect(mocks.listResources).toHaveBeenCalledWith({ q: 'fixture', type: 'previous_year_paper', year: 2026, page: 3, pageSize: 15 });
        const nav = screen.getByRole('navigation', { name: 'Resource types' });
        expect(within(nav).getByRole('link', { name: 'Previous Year Papers' })).toHaveAttribute('aria-current', 'page');
        expect(within(nav).getByRole('link', { name: 'Mock Tests' })).toHaveAttribute('href', '/resources?q=fixture&type=mock_test&year=2026');
        expect(screen.getByText('Free')).toBeInTheDocument();
        expect(screen.getByText('Paid')).toBeInTheDocument();
        expect(screen.getAllByText('Check access terms')).toHaveLength(2);
        expect(screen.getByRole('link', { name: 'Fixture paper' })).toHaveAttribute('href', '/previous-year-papers/fixture-paper');
    });

    it('resource empty catalogue provides genuine alternatives rather than linking back to the same empty list', async () => {
        render(await ResourceListing({ basePath: '/resources', title: 'Study resources', description: 'Published records', searchParams: {} }));
        expect(screen.getByRole('heading', { name: 'No resources published here yet' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Browse exams' })).toHaveAttribute('href', '/exams');
    });

    it('article out-of-range page offers first page with active topic and keyword intact', async () => {
        mocks.searchArticles.mockResolvedValue(result([], 30, 3));
        render(await ArticlesPage({ searchParams: Promise.resolve({ q: 'physics', category: 'Exam Preparation', page: '3' }) }));
        expect(screen.getByRole('heading', { name: 'No articles on this page' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'First page' })).toHaveAttribute('href', '/articles?q=physics&category=Exam+Preparation');
        const topics = screen.getByRole('navigation', { name: 'Article topics' });
        expect(within(topics).getByRole('link', { name: 'Exam Preparation' })).toHaveAttribute('aria-current', 'page');
    });

    it('loading and error recovery have meaningful accessible status and actionable routes', () => {
        const { container, rerender } = render(<ListPageSkeleton withFilters={false} label="articles" layout="tiles-3" />);
        expect(screen.getByRole('status')).toHaveTextContent('Loading articles…');
        expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
        const reset = vi.fn();
        rerender(<PublicError error={Object.assign(new Error('internal details'), { digest: 'public-reference' })} reset={reset} />);
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.getByText('public-reference')).toBeInTheDocument();
        expect(screen.queryByText('internal details')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
        expect(reset).toHaveBeenCalledOnce();
        expect(screen.getByRole('link', { name: 'Contact support' })).toHaveAttribute('href', '/contact');
        rerender(<NotFoundContent />);
        expect(screen.getByRole('link', { name: 'Plan applications' })).toHaveAttribute('href', '/admission-planner');
        expect(screen.getByRole('link', { name: 'Search the site' })).toHaveAttribute('href', '/search');
    });
});
