import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { SearchBox } from '@/components/search/search-box';
import { directoryHref } from '@/lib/directory-query';
import { DiscoveryCategoryNav } from '@/components/shared/discovery-category-nav';
import { DirectoryEmpty, DirectoryResultsBar } from '@/components/shared/discovery-listing';
import { Badge } from '@/components/ui/primitives';
import { getArticleCategoryOptions, searchArticles } from '@/services/editorial.service';
import { normalizeEditorialDirectory, EDITORIAL_FILTER_LABELS } from '@/lib/editorial-directory-query';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { structuredDate } from '@/lib/seo/evidence';
import { cn, formatDate } from '@/lib/utils';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

// The /articles index imports the component below and remains static.
// Explicit filters must inspect the actual URL, not a build-time view.
export const dynamic='force-dynamic';
export const revalidate=0;
type EditorialParams=Record<string,string|string[]|undefined>;

async function available<T>(load:()=>Promise<T>):Promise<T|null>{
    try{return await withHealthyReads(load);}
    catch(error){if(error instanceof UncacheableRead)return null;throw error;}
}

export async function generateMetadata({
    searchParams,
}: {
    searchParams: Promise<EditorialParams>;
}): Promise<Metadata> {
    const {params,invalid,page}=normalizeEditorialDirectory(await searchParams,'article');
    const filtered=invalid.length>0||Object.keys(params).length>0;
    return buildMetadata({
        title: page>1?`Articles — Page ${page}`:filtered?'Articles — Filtered guides':'Admission & Career Articles — Practical Guidance',
        description:
            'Editorial guides on choosing courses and colleges, entrance exam preparation, counselling rounds, education loans and scholarships.',
        path: '/articles',
        noIndex: filtered,
    });
}

export default async function ArticlesPage({
    searchParams,
}: {
    searchParams: Promise<EditorialParams>;
}) {
    const {params,invalid,page}=normalizeEditorialDirectory(await searchParams,'article');
    const filtered=Boolean(params.q||params.category||params.tag||params.sort);
    const href=(updates:Record<string,string|undefined>={})=>directoryHref('/articles',params,updates);
    const [result,categoryOptions]=await Promise.all([
        invalid.length?Promise.resolve(null):available(()=>searchArticles({q:params.q,category:params.category,tag:params.tag,page,pageSize:12,sort:params.sort})),
        available(getArticleCategoryOptions),
    ]);
    const categories=[...new Set([...(categoryOptions??[]),...(params.category?[params.category]:[])])];
    const outOfRange=Boolean(result&&result.items.length===0&&result.page>1&&result.total>0);
    const activeFilters=[
        ...(params.category?[{key:'category',label:params.category}]:[]),
        ...(params.tag?[{key:'tag',label:'Tag: '+params.tag}]:[]),
        ...(params.q?[{key:'q',label:'Search: '+params.q}]:[]),
        ...(params.sort?[{key:'sort',label:'Most recorded views'}]:[]),
    ];
    const official={label:'Official exam resources',href:'/official-exam-resources'};

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Articles', href: '/articles' },
                    ]),
                    ...(result?[buildItemListJsonLd(result.items.map(a=>({name:a.title,url:`/articles/${a.slug}`})),'Articles')]:[]),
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
                    {invalid.length?<p className="text-sm text-ink-soft">Correct the invalid selections below before running another search.</p>:<SearchBox key={params.q ?? ''} initialQuery={params.q ?? ''} searchPath="/articles" directoryParams={params} ariaLabel="Search articles" placeholder="Search articles…" types={['article']} size="md"/>}
                </div>
            </PageHeader>

            <div className="shell py-6">
                <DiscoveryCategoryNav label="Article topics" items={[
                    {label:'All topics',href:href({category:undefined}),active:!params.category&&!invalid.includes('category')},
                    ...categories.map(category=>({label:category,href:href({category}),active:params.category===category})),
                ]}/>
                {!categoryOptions&&<p role="status" className="mb-3 text-xs text-ink-soft">Published topic options are temporarily unavailable.</p>}
                <nav aria-label="Article sort" className="mb-4 flex flex-wrap gap-2">
                    <Link href={href({sort:undefined})} aria-current={!params.sort&&!invalid.includes('sort')?'page':undefined} className={cn('inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2',!params.sort&&!invalid.includes('sort')?'bg-navy text-white':'bg-white text-navy-700')}>Latest published</Link>
                    <Link href={href({sort:'popular'})} aria-current={params.sort==='popular'?'page':undefined} className={cn('inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2',params.sort==='popular'?'bg-navy text-white':'bg-white text-navy-700')}>Most recorded views</Link>
                </nav>
                {activeFilters.length>0&&<nav aria-label="Applied article filters" className="mb-4 flex flex-wrap gap-2">
                    {activeFilters.map(filter=><Link key={filter.key} href={href({[filter.key]:undefined})} aria-label={`Remove ${EDITORIAL_FILTER_LABELS[filter.key as keyof typeof EDITORIAL_FILTER_LABELS]} filter: ${filter.label}`} className="inline-flex min-h-11 max-w-full items-center gap-2 break-words rounded-xl border border-line bg-white px-3 text-xs font-semibold text-navy-700 focus-visible:outline focus-visible:outline-2">{filter.label}<span aria-hidden>×</span></Link>)}
                </nav>}
                {!filtered&&!invalid.length&&result?.page===1?(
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
                {result&&<DirectoryResultsBar total={result.total} singular="article" plural="articles" keyword={params.q} context={[params.category,params.tag?`Tag: ${params.tag}`:undefined].filter(Boolean).join(' · ')||undefined} clearHref={filtered&&result.items.length>0?'/articles':undefined}/>}
                {invalid.length?<DirectoryEmpty icon="Newspaper" title="Some article filters need checking" description={`Invalid or repeated selections: ${invalid.map(key=>EDITORIAL_FILTER_LABELS[key]).join(', ')}. No wider search has been substituted.`} actions={[{label:'Keep valid selections',href:href()},official]}/>:
                    !result?<DirectoryEmpty icon="Newspaper" title="Article directory temporarily unavailable" description="The catalogue could not be checked. This is not evidence that no guides exist." actions={[{label:'Retry this search',href:href({page:page>1?String(page):undefined})},official]}/>:
                result.items.length===0?(
                    <DirectoryEmpty icon="Newspaper" title={result.total>0?'No articles on this page':filtered?'No articles match these selections':'No articles published yet'} description={outOfRange?'Return to the first page to view matching guides.':filtered?'Select another topic or shorten your query. A missing result does not mean that advice is unavailable elsewhere.':'Browse published resources and official dates while editorial guides are being added.'} actions={outOfRange?[{label:'First page',href:href()},official]:filtered?[{label:'Browse all articles',href:'/articles'},{label:'Study resources',href:'/resources'},official]:[{label:'Study resources',href:'/resources'},{label:'Admission calendar',href:'/admission-calendar'},official]}/>
                ):(
                    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {result.items.map((article) => (
                            <li key={String(article._id)}>
                                <article className="flex h-full min-w-0 flex-col rounded-[20px] border border-line bg-white p-4 shadow-card transition-colors hover:border-navy-200 sm:p-5">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge tone="navy">{article.category || 'Article'}</Badge>
                                        {Number.isInteger(article.readingTimeMinutes)&&article.readingTimeMinutes>0 ? <span className="text-xs text-ink-soft">{article.readingTimeMinutes} min read</span> : null}
                                    </div>
                                    <h2 className="mt-3 break-words text-base font-extrabold leading-snug text-navy-900">
                                        <Link href={`/articles/${article.slug}`} className="inline-flex min-h-11 items-center hover:underline focus-visible:outline focus-visible:outline-2">
                                            {article.title}
                                        </Link>
                                    </h2>
                                    {article.excerpt ? <p className="mt-2 line-clamp-3 break-words text-sm leading-relaxed text-ink-soft">{article.excerpt}</p> : null}
                                    {Array.isArray(article.tags)&&article.tags.length>0&&<div className="mt-2 flex flex-wrap gap-2">
                                        {[...new Set(article.tags.filter(tag=>typeof tag==='string'&&tag.trim()===tag&&tag.length>0&&tag.length<=140&&!/[\u0000-\u001f\u007f]/.test(tag)))].slice(0,2).map(tag=><Link key={tag} href={href({tag})} className="inline-flex min-h-11 max-w-full items-center break-words rounded-xl border border-line px-3 text-xs font-semibold text-navy-700 focus-visible:outline focus-visible:outline-2" aria-label={`Filter articles by tag ${tag}`}>#{tag}</Link>)}
                                    </div>}
                                    <div className="mt-auto pt-4">
                                        <p className="border-t border-line pt-3 text-xs leading-relaxed text-ink-soft">
                                            {[typeof article.authorName==='string'&&article.authorName.trim()?article.authorName.trim():'Author not recorded', structuredDate(article.publishedAt) ? `Published ${formatDate(article.publishedAt)}` : 'Publication date not recorded'].join(' · ')}
                                        </p>
                                        <Link href={`/articles/${article.slug}`} className="mt-2 inline-flex min-h-11 items-center rounded-xl bg-navy-50 px-3 text-xs font-bold text-navy-700 hover:bg-navy-100" aria-label={`Read guide: ${article.title}`}>Read guide →</Link>
                                    </div>
                                </article>
                            </li>
                        ))}
                    </ul>
                )}

                {result&&result.items.length>0&&<Pagination
                    className="mt-6"
                    basePath="/articles"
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
