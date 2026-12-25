import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { Badge } from '@/components/ui/primitives';
import { searchNews } from '@/services/editorial.service';
import { TRENDING_CATEGORIES, TRENDING_CATEGORY_LABELS, type TrendingCategory } from '@/config/constants';
import { formatDate } from '@/lib/utils';
import { directoryHref } from '@/lib/directory-query';
import { DiscoveryCategoryNav } from '@/components/shared/discovery-category-nav';
import { DiscoverySearchForm } from '@/components/shared/discovery-search-form';
import { DirectoryEmpty, DirectoryResultsBar } from '@/components/shared/discovery-listing';
import { SafeLink } from '@/components/shared/safe-link';
import { displayHost } from '@/lib/url';
import { publicNewsInternalPath, publicNewsSource } from '@/lib/news-destination';
import { siteConfig } from '@/config/site';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

export const metadata: Metadata = buildMetadata({
    title: 'Admission News & Updates — Exams, Counselling & Deadlines',
    description:
        'Published admission updates on registration, examination dates, results and counselling notices. Check current official issuer information.',
    path: '/news',
});

export default async function NewsPage({
    searchParams,
}: {
    searchParams: Promise<{ category?: string; page?: string; q?: string }>;
}) {
    const params = await searchParams;
    const keyword = typeof params.q === "string" ? params.q : "";
    const filtered = Boolean(keyword || params.category);
    const result = await searchNews({
        q: keyword || undefined,
        category: params.category,
        page: Number(params.page) || 1,
        pageSize: 15,
    });

    const outOfRange = result.page > 1 && result.total > 0;

    return (
        <>
            <JsonLd
                data={buildBreadcrumbJsonLd([
                    { label: 'Home', href: '/' },
                    { label: 'News', href: '/news' },
                ])}
            />

            <PageHeader
                variant="directory"
                eyebrow="Published notices"
                title="Admission news & updates"
                description="Browse published news and notices. Confirm dates, current status and eligibility on the issuing organisation’s official website."
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'News' }]}
                actions={<Link href="/admission-calendar" className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white hover:bg-navy-800">Official admission calendar →</Link>}
            >
                <DiscoverySearchForm action="/news" query={keyword} hidden={{ category: params.category }} label="Search news" placeholder="Notice, exam or topic" />
            </PageHeader>

            <div className="shell py-6">
                <DiscoveryCategoryNav label="News topics" items={[
                    { label: 'All updates', href: directoryHref('/news', { ...params }, { category: undefined }), active: !params.category },
                    ...TRENDING_CATEGORIES.map(category => ({ label: TRENDING_CATEGORY_LABELS[category as TrendingCategory], href: directoryHref('/news', { ...params }, { category }), active: params.category === category })),
                ]} />
                <DirectoryResultsBar total={result.total} singular="update" plural="updates" keyword={keyword} context={params.category ? TRENDING_CATEGORY_LABELS[params.category as TrendingCategory] ?? params.category : undefined} clearHref={filtered ? '/news' : undefined} />
                <p className="mb-4 rounded-2xl border border-navy-100 bg-navy-50/60 p-3 text-xs leading-relaxed text-ink-soft"><span className="font-bold text-navy-900">Always verify the current notice.</span> Publication dates and editorial labels are historical records, not proof an application is open today. Use linked sources and the issuing body’s portal before paying or applying.</p>
                {result.items.length === 0 ? (
                    <DirectoryEmpty icon="Newspaper" title={result.total > 0 ? 'No updates on this page' : filtered ? 'No updates match these selections' : 'No updates published yet'} description={outOfRange ? 'Return to the first page to view available notices.' : filtered ? 'Try another topic or shorter keyword. An empty result does not mean the issuer has made no announcement.' : 'There are no displayable updates on this page. Check the official calendar and exam portals directly.'} actions={outOfRange ? [{ label: 'First page', href: directoryHref('/news', { ...params }) }] : filtered ? [{ label: 'Browse all updates', href: '/news' }, { label: 'Admission calendar', href: '/admission-calendar' }] : [{ label: 'Admission calendar', href: '/admission-calendar' }, { label: 'Browse exams', href: '/exams' }]} />
                ) : (
                    <ul className="space-y-2.5">
                        {result.items.map((item) => {
                            const internalPath = publicNewsInternalPath(item.internalUrl, siteConfig.url);
                            const source = publicNewsSource(item.externalUrl) ?? (internalPath ? null : publicNewsSource(item.internalUrl));
                            const detailHref = internalPath ?? `/news/${item.slug}`;
                            return (
                                <li key={String(item._id)}>
                                    <article className="min-w-0 rounded-[20px] border border-line bg-white p-4 shadow-card transition-colors hover:border-navy-200 sm:p-5">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                                <Badge tone="navy">{TRENDING_CATEGORY_LABELS[item.category as TrendingCategory] ?? item.category}</Badge>
                                                {item.targetExamName ? <Badge tone="neutral">{item.targetExamName}</Badge> : null}
                                                {item.targetStateName ? <Badge tone="neutral">{item.targetStateName}</Badge> : null}
                                            </div>
                                            <p className="text-xs font-semibold text-ink-soft">{item.publishDate ? `Published ${formatDate(item.publishDate)}` : 'Publication date not recorded'}</p>
                                        </div>
                                        <h2 className="mt-3 break-words text-base font-extrabold leading-snug text-navy-900 sm:text-lg">
                                            <Link href={detailHref} className="hover:text-navy-700">{item.title}</Link>
                                        </h2>
                                        {item.summary ? <p className="mt-2 break-words text-sm leading-relaxed text-ink-soft">{item.summary}</p> : null}
                                        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
                                            {source ? <span className="min-w-0 break-all">Linked source: <span className="font-semibold text-navy-700">{displayHost(source)}</span></span> : <span>External source not recorded</span>}
                                            {item.expiryDate ? <span>Listed notice end: {formatDate(item.expiryDate)}</span> : null}
                                            {item.badge ? <span>Editorial label: {item.badge} (check current status)</span> : null}
                                        </div>
                                        <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                                            <Link href={detailHref} className="inline-flex min-h-11 items-center rounded-xl bg-navy-50 px-4 text-xs font-bold text-navy-700 hover:bg-navy-100" aria-label={`${internalPath ? "View related page" : "Read notice"}: ${item.title}`}>{internalPath ? 'View related page' : 'Read notice'} →</Link>
                                            <SafeLink href={source} className="min-h-11 rounded-xl border border-line px-4 text-xs font-bold text-navy-700 hover:bg-navy-50">Open linked source<span className="sr-only"> for {item.title}</span></SafeLink>
                                        </div>
                                    </article>
                                </li>
                            );
                        })}
                    </ul>
                )}

                {!(outOfRange && result.items.length === 0) && <Pagination
                    className="mt-6"
                    basePath="/news"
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
