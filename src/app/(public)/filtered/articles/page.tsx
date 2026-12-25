import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { SearchBox } from '@/components/search/search-box';
import { directoryHref } from '@/lib/directory-query';
import { DiscoveryCategoryNav } from '@/components/shared/discovery-category-nav';
import { DirectoryEmpty, DirectoryResultsBar } from '@/components/shared/discovery-listing';
import { Badge } from '@/components/ui/primitives';
import { searchArticles } from '@/services/editorial.service';
import { formatDate } from '@/lib/utils';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

const CATEGORIES = [
    'Admission Guidance',
    'Counselling',
    'Course Guidance',
    'Career Guidance',
    'Exam Preparation',
    'Fees & Finance',
    'Scholarships',
    'Student Life',
];

export async function generateMetadata({
    searchParams,
}: {
    searchParams: Promise<{ q?: string; category?: string; page?: string }>;
}): Promise<Metadata> {
    const params = await searchParams;
    const page = Number(params.page) || 1;
    return buildMetadata({
        title: params.category
            ? `${params.category} Articles — Admission Sathi`
            : page > 1
                ? `Articles — Page ${page}`
                : 'Admission & Career Articles — Practical Guidance',
        description:
            'Editorial guides on choosing courses and colleges, entrance exam preparation, counselling rounds, education loans and scholarships.',
        path: '/articles',
        noIndex: Boolean(params.q),
    });
}

export default async function ArticlesPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string; category?: string; tag?: string; page?: string; sort?: string }>;
}) {
    const params = await searchParams;
    const filtered = Boolean(params.q || params.category || params.tag || params.sort);
    const result = await searchArticles({
        q: params.q,
        category: params.category,
        tag: params.tag,
        page: Number(params.page) || 1,
        pageSize: 12,
        sort: params.sort,
    });

    const outOfRange = result.page > 1 && result.total > 0;

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Articles', href: '/articles' },
                    ]),
                    buildItemListJsonLd(
                        result.items.map((a) => ({ name: a.title, url: `/articles/${a.slug}` })),
                        'Articles',
                    ),
                ]}
            />

            <PageHeader
                variant="directory"
                eyebrow="Resources"
                title="Articles & guides"
                description="Explore practical guidance on courses, exams, college decisions and admissions."
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Articles' }]}
            >
                <div className="max-w-2xl">
                    <SearchBox key={params.q ?? ''} initialQuery={params.q ?? ''} searchPath="/articles" directoryParams={{ ...params }} ariaLabel="Search articles" placeholder="Search articles…" types={['article']} size="md" />
                </div>
            </PageHeader>

            <div className="shell py-6">
                <DiscoveryCategoryNav label="Article topics" items={[
                    { label: 'All topics', href: directoryHref('/articles', { ...params }, { category: undefined }), active: !params.category },
                    ...CATEGORIES.map(category => ({ label: category, href: directoryHref('/articles', { ...params }, { category }), active: params.category === category })),
                ]} />
                {!filtered && result.page === 1 ? (
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy-100 bg-navy-50/60 p-4">
                        <div className="min-w-0">
                            <h2 className="text-sm font-extrabold text-navy-900">Turn guidance into a plan</h2>
                            <p className="mt-1 text-xs leading-relaxed text-ink-soft">Use the guides to explore decisions, then organise your own deadlines and shortlist.</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Link href="/career-counselling" className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-3 text-xs font-bold text-navy-700 hover:bg-navy-50">Career guidance</Link>
                            <Link href="/admission-planner" className="inline-flex min-h-11 items-center rounded-xl bg-navy px-3 text-xs font-bold text-white hover:bg-navy-800">Admission planner →</Link>
                        </div>
                    </div>
                ) : null}
                <DirectoryResultsBar total={result.total} singular="article" plural="articles" keyword={params.q} context={[params.category, params.tag ? `Tag: ${params.tag}` : undefined].filter(Boolean).join(' · ') || undefined} clearHref={filtered ? '/articles' : undefined} />
                {result.items.length === 0 ? (
                    <DirectoryEmpty icon="Newspaper" title={result.total > 0 ? 'No articles on this page' : filtered ? 'No articles match these selections' : 'No articles published yet'} description={outOfRange ? 'Return to the first page to view matching guides.' : filtered ? 'Select another topic or shorten your query. A missing result does not mean that advice is unavailable elsewhere.' : 'Browse published resources and official dates while editorial guides are being added.'} actions={outOfRange ? [{ label: 'First page', href: directoryHref('/articles', { ...params }) }] : filtered ? [{ label: 'Browse all articles', href: '/articles' }, { label: 'Study resources', href: '/resources' }] : [{ label: 'Study resources', href: '/resources' }, { label: 'Admission calendar', href: '/admission-calendar' }]} />
                ) : (
                    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {result.items.map((article) => (
                            <li key={String(article._id)}>
                                <article className="flex h-full min-w-0 flex-col rounded-[20px] border border-line bg-white p-4 shadow-card transition-colors hover:border-navy-200 sm:p-5">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge tone="navy">{article.category || 'Article'}</Badge>
                                        {article.readingTimeMinutes > 0 ? <span className="text-xs text-ink-soft">{article.readingTimeMinutes} min read</span> : null}
                                    </div>
                                    <h2 className="mt-3 break-words text-base font-extrabold leading-snug text-navy-900">
                                        <Link href={`/articles/${article.slug}`} className="hover:text-navy-700">
                                            {article.title}
                                        </Link>
                                    </h2>
                                    {article.excerpt ? <p className="mt-2 line-clamp-3 break-words text-sm leading-relaxed text-ink-soft">{article.excerpt}</p> : null}
                                    <div className="mt-auto pt-4">
                                        <p className="border-t border-line pt-3 text-xs leading-relaxed text-ink-soft">
                                            {[article.authorName, article.publishedAt ? `Published ${formatDate(article.publishedAt)}` : 'Publication date not recorded'].filter(Boolean).join(' · ')}
                                        </p>
                                        <Link href={`/articles/${article.slug}`} className="mt-2 inline-flex min-h-11 items-center rounded-xl bg-navy-50 px-3 text-xs font-bold text-navy-700 hover:bg-navy-100" aria-label={`Read guide: ${article.title}`}>Read guide →</Link>
                                    </div>
                                </article>
                            </li>
                        ))}
                    </ul>
                )}

                {!(outOfRange && result.items.length === 0) && <Pagination
                    className="mt-6"
                    basePath="/articles"
                    params={params as Record<string, string | undefined>}
                    page={result.page}
                    totalPages={result.totalPages}
                    total={result.total}
                    pageSize={result.pageSize}
                />}
            </div>
        </>
    );
}
