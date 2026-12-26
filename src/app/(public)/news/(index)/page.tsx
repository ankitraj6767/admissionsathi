import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { Badge } from '@/components/ui/primitives';
import { searchNews } from '@/services/editorial.service';
import { normalizeEditorialDirectory, EDITORIAL_FILTER_LABELS } from '@/lib/editorial-directory-query';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { structuredDate } from '@/lib/seo/evidence';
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
    searchParams: Promise<Record<string,string|string[]|undefined>>;
}) {
    const {params,invalid,page}=normalizeEditorialDirectory(await searchParams,'news');
    const keyword=params.q??'';
    const filtered=Boolean(keyword||params.category);
    const href=(updates:Record<string,string|undefined>={})=>directoryHref('/news',params,updates);
    const result=invalid.length?null:await withHealthyReads(()=>searchNews({q:keyword||undefined,category:params.category,page,pageSize:15}))
        .catch(error=>{if(error instanceof UncacheableRead)return null;throw error;});
    const outOfRange=Boolean(result&&result.items.length===0&&result.page>1&&result.total>0);
    const official={label:'Official institution notices',href:'/institution-admission-notices'};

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
                {invalid.length?<p className="text-sm text-ink-soft">Correct the invalid selections below before running another search.</p>:<DiscoverySearchForm action="/news" query={keyword} hidden={{category:params.category}} label="Search news" placeholder="Notice, exam or topic"/>}
            </PageHeader>

            <div className="shell py-6">
                <DiscoveryCategoryNav label="News topics" items={[
                    { label: 'All updates', href: href({category:undefined}), active: !params.category&&!invalid.includes('category') },
                    ...TRENDING_CATEGORIES.map(category => ({ label: TRENDING_CATEGORY_LABELS[category as TrendingCategory], href: href({category}), active: params.category === category })),
                ]} />
                {(params.category||keyword)&&<nav aria-label="Applied news filters" className="mb-4 flex flex-wrap gap-2">
                    {params.category&&<Link href={href({category:undefined})} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-3 text-xs font-semibold text-navy-700 focus-visible:outline focus-visible:outline-2" aria-label={`Remove Topic filter: ${TRENDING_CATEGORY_LABELS[params.category as TrendingCategory]}`}>{TRENDING_CATEGORY_LABELS[params.category as TrendingCategory]} <span aria-hidden>×</span></Link>}
                    {keyword&&<Link href={href({q:undefined})} className="inline-flex min-h-11 max-w-full items-center break-words rounded-xl border border-line bg-white px-3 text-xs font-semibold text-navy-700 focus-visible:outline focus-visible:outline-2" aria-label={`Remove Search text filter: ${keyword}`}>Search: {keyword} <span aria-hidden>×</span></Link>}
                </nav>}
                {result&&<DirectoryResultsBar total={result.total} singular="update" plural="updates" keyword={keyword} context={params.category?TRENDING_CATEGORY_LABELS[params.category as TrendingCategory]:undefined} clearHref={filtered&&result.items.length>0?'/news':undefined}/>}
                <p className="mb-4 rounded-2xl border border-navy-100 bg-navy-50/60 p-3 text-xs leading-relaxed text-ink-soft"><span className="font-bold text-navy-900">Always verify the current notice.</span> Publication dates and editorial labels are historical records, not proof an application is open today. Use linked sources and the issuing body’s portal before paying or applying.</p>
                {invalid.length?<DirectoryEmpty icon="Newspaper" title="Some news filters need checking" description={`Invalid or repeated selections: ${invalid.map(key=>EDITORIAL_FILTER_LABELS[key]).join(', ')}. No wider search has been substituted.`} actions={[{label:'Keep valid selections',href:href()},official]}/>:
                    !result?<DirectoryEmpty icon="Newspaper" title="News directory temporarily unavailable" description="The current notices could not be checked. This is not evidence of no announcements." actions={[{label:'Retry this search',href:href({page:page>1?String(page):undefined})},official]}/>:
                result.items.length===0?(
                    <DirectoryEmpty icon="Newspaper" title={result.total>0?'No updates on this page':filtered?'No updates match these selections':'No updates published yet'} description={outOfRange?'Return to the first page to view available notices.':filtered?'Try another topic or shorter keyword. An empty result does not mean the issuer has made no announcement.':'There are no displayable updates on this page. Check the official calendar and exam portals directly.'} actions={outOfRange?[{label:'First page',href:href()},official]:filtered?[{label:'Browse all updates',href:'/news'},{label:'Admission calendar',href:'/admission-calendar'},official]:[{label:'Admission calendar',href:'/admission-calendar'},{label:'Browse exams',href:'/exams'},official]}/>
                ):(
                    <ul className="space-y-2.5">
                        {result.items.map((item) => {
                            const internalPath = publicNewsInternalPath(item.internalUrl, siteConfig.url);
                            const source = publicNewsSource(item.externalUrl, siteConfig.url) ?? (internalPath ? null : publicNewsSource(item.internalUrl, siteConfig.url));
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
                                            <p className="text-xs font-semibold text-ink-soft">{structuredDate(item.publishDate) ? `Published ${formatDate(item.publishDate)}` : 'Publication date not recorded'}</p>
                                        </div>
                                        <h2 className="mt-3 break-words text-base font-extrabold leading-snug text-navy-900 sm:text-lg">
                                            <Link href={detailHref} className="inline-flex min-h-11 items-center hover:underline focus-visible:outline focus-visible:outline-2">{item.title}</Link>
                                        </h2>
                                        {item.summary ? <p className="mt-2 break-words text-sm leading-relaxed text-ink-soft">{item.summary}</p> : null}
                                        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
                                            {source ? <span className="min-w-0 break-all">Linked source: <span className="font-semibold text-navy-700">{displayHost(source)}</span></span> : <span>External source not recorded</span>}
                                            {item.expiryDate ? <span>Listed notice end: {structuredDate(item.expiryDate)?formatDate(item.expiryDate):'Not recorded'}</span> : null}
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

                {result&&result.items.length>0&&<Pagination
                    className="mt-6"
                    basePath="/news"
                    params={params}
                    page={result.page}
                    totalPages={result.totalPages}
                    total={result.total}
                    pageSize={result.pageSize}
                />}
            </div>
        </>
    );
}
