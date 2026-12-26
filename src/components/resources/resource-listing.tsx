import { cached, CACHE_TAGS, CACHE_TTL } from '@/lib/cache';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { Badge, IconTile } from '@/components/ui/primitives';
import { listResources } from '@/db/repositories/content.repository';
import { findResourceExamOptionBySlug, listPublishedExamOptions } from '@/db/repositories/exam.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { RESOURCE_TYPES, type ResourceType } from '@/config/constants';
import { formatDate } from '@/lib/utils';
import { getOfficialResourceCandidate } from '@/lib/official-resource-reference';
import { EXAM_RESOURCE_KINDS } from '@/config/official-exam-resources';
import { hasOfficialReferenceMarker, resourceAccess } from '@/lib/resource-access';
import { normalizeResourceDirectory, RESOURCE_FILTER_LABELS } from '@/lib/resource-directory-query';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { structuredDate } from '@/lib/seo/evidence';
import { directoryHref } from '@/lib/directory-query';
import { DiscoveryCategoryNav } from '@/components/shared/discovery-category-nav';
import { DiscoverySearchForm } from '@/components/shared/discovery-search-form';
import { DirectoryEmpty, DirectoryResultsBar } from '@/components/shared/discovery-listing';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

/**
 * Per-type routing metadata.
 *
 * `path` is the **detail** prefix and must always be a clean path, because card
 * links are built as `${path}/${slug}`. Types without a dedicated index route
 * fall back to `/resources` for detail and carry their filtered listing URL in
 * `listingPath` — mixing the two produced hrefs like
 * `/resources?type=guide/some-slug`.
 */
export const RESOURCE_TYPE_META: Record<
    ResourceType,
    { label: string; plural: string; icon: string; path: string; listingPath?: string; description: string }
> = {
    article: { label: 'Article', plural: 'Articles', icon: 'Newspaper', path: '/articles', description: 'Editorial guidance' },
    news: { label: 'Update', plural: 'News', icon: 'Megaphone', path: '/news', description: 'Published admission notices' },
    guide: { label: 'Guide', plural: 'Guides', icon: 'BookMarked', path: '/guides', description: 'Step-by-step guides' },
    previous_year_paper: {
        label: 'Question paper',
        plural: 'Previous Year Papers',
        icon: 'FileStack',
        path: '/previous-year-papers',
        description: 'Solved and unsolved past papers',
    },
    mock_test: {
        label: 'Mock test',
        plural: 'Mock Tests',
        icon: 'ClipboardList',
        path: '/mock-tests',
        description: 'Full-length timed tests',
    },
    ebook: { label: 'E-book', plural: 'E-Books', icon: 'Book', path: '/ebooks', description: 'Downloadable study material' },
    webinar: { label: 'Webinar', plural: 'Webinars', icon: 'Video', path: '/webinars', description: 'Live and recorded sessions' },
    video: {
        label: 'Video',
        plural: 'Videos',
        icon: 'Play',
        path: '/resources',
        listingPath: '/resources?type=video',
        description: 'Short explainer videos',
    },
    admission_calendar: {
        label: 'Calendar',
        plural: 'Admission Calendars',
        icon: 'CalendarDays',
        path: '/resources',
        listingPath: '/resources?type=admission_calendar',
        description: 'Cycle-wise important dates',
    },
    state_counselling_guide: {
        label: 'State guide',
        plural: 'State Counselling Guides',
        icon: 'Map',
        path: '/resources',
        listingPath: '/resources?type=state_counselling_guide',
        description: 'State-wise counselling processes',
    },
};

/** Resource documents use resource detail routes, not Article/News collections. */
export function resourceDetailPath(type: string, slug: string): string {
    const meta = Object.hasOwn(RESOURCE_TYPE_META,type) ? RESOURCE_TYPE_META[type as ResourceType] : undefined;
    const prefix = type === 'article' || type === 'news' ? '/resources' : meta?.path ?? '/resources';
    return prefix + '/' + slug;
}

/** Listing URL for a type: its own index route when it has one, else a filter. */
export function resourceListingPath(type: ResourceType): string {
    const meta = RESOURCE_TYPE_META[type];
    return meta.listingPath ?? meta.path;
}

export interface ResourceListingProps {
    type?: ResourceType;
    basePath: string;
    title: string;
    description: string;
    eyebrow?: string;
    searchParams: unknown;
}

const getExamChips = cached(
    () => listPublishedExamOptions({limit:12,sort:{displayOrder:1,shortName:1}}),
    ['resource-exam-options-v2'],
    {tags:[CACHE_TAGS.exams],revalidate:CACHE_TTL.long},
);

async function readAvailable<T>(load:()=>Promise<T>):Promise<{ready:true;value:T}|{ready:false;value:null}>{
    try{return {ready:true,value:await withHealthyReads(load)};}
    catch(error){if(!(error instanceof UncacheableRead))throw error;return {ready:false,value:null};}
}

// Limit shared cache keys to the default directory and known resource types.
const getFirstPage = cached(
    async (type: ResourceType | null) => toPlain(await listResources({ type: type ?? undefined, page: 1, pageSize: 15 })),
    ['resource-directory-v3-issuer-metadata'],
    { tags: [CACHE_TAGS.resources], revalidate: CACHE_TTL.medium },
);

/** Shared listing for every resource type (papers, mocks, e-books, webinars, guides). */
export async function ResourceListing({
    type,
    basePath,
    title,
    description,
    eyebrow = 'Resources',
    searchParams,
}: ResourceListingProps) {
    const query=normalizeResourceDirectory(searchParams,type);
    const {params,invalid,keyword,exam,year,page}=query;
    const activeType=query.type;
    const filtered=Boolean(keyword||year||exam||(!type&&activeType));
    const href=(updates:Record<string,string|undefined>={})=>directoryHref(basePath,params,updates);
    const [examRead,optionsRead]=await Promise.all([
        exam&&!invalid.length?readAvailable(()=>findResourceExamOptionBySlug(exam)):Promise.resolve({ready:true as const,value:null}),
        readAvailable(getExamChips),
    ]);
    const selectedExam=examRead.value;
    const unresolvedExam=Boolean(exam&&examRead.ready&&!selectedExam&&!invalid.length);
    const useFirstPage=page===1&&!keyword&&!year&&!exam;
    const resultRead=invalid.length||unresolvedExam||!examRead.ready?null:await readAvailable(()=>useFirstPage
        ?getFirstPage(activeType??null)
        :listResources({q:keyword||undefined,type:activeType,year,page,pageSize:15,...(selectedExam?{examId:selectedExam.id}:{})}));
    const result=resultRead?.value;
    const unavailable=!examRead.ready||resultRead?.ready===false;
    const exams=optionsRead.value??[];
    const examOptions=selectedExam&&!exams.some(item=>item.slug===selectedExam.slug)?[selectedExam,...exams]:exams;
    const outOfRange=Boolean(result&&result.items.length===0&&result.page>1&&result.total>0);
    const activeFilters=[
        ...(!type&&activeType?[{key:'type',label:RESOURCE_TYPE_META[activeType].plural}]:[]),
        ...(exam?[{key:'exam',label:selectedExam?.shortName??'Selected exam'}]:[]),
        ...(year?[{key:'year',label:'Year '+year}]:[]),
        ...(keyword?[{key:'q',label:'Search: '+keyword}]:[]),
    ];
    const officialAction={label:'Official exam resources',href:'/official-exam-resources'};
    const positiveInteger=(value:unknown)=>typeof value==='number'&&Number.isSafeInteger(value)&&value>0;

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: title, href: basePath },
                    ]),
                    ...(result?[buildItemListJsonLd(result.items.map(r=>({name:r.title,url:resourceDetailPath(r.type,r.slug)})),title)]:[]),
                ]}
            />

            <PageHeader
                variant="directory"
                eyebrow={eyebrow}
                title={title}
                description={description}
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: title }]}
            >
                <DiscoverySearchForm action={basePath} query={keyword} label="Search resources" placeholder="Topic, title or exam" hidden={{ type: !type ? activeType : undefined, exam }} year={year ? String(year) : ''} yearMin={1990} />
            </PageHeader>

            <div className="shell py-6">
                {!type && !filtered && page === 1 && !invalid.length ? (
                    <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                        {[
                            { label: 'Past papers', detail: 'Find published exam papers', href: '/previous-year-papers', icon: 'FileStack' },
                            { label: 'Mock tests', detail: 'Explore practice tests', href: '/mock-tests', icon: 'ClipboardList' },
                            { label: 'Admission guides', detail: 'Read application material', href: '/guides', icon: 'BookMarked' },
                            { label: 'Official exam sources', detail: 'Find issuer preparation material', href: '/official-exam-resources', icon: 'FileText' },
                            { label: 'Admission calendar', detail: 'Check source-linked dates', href: '/admission-calendar', icon: 'CalendarDays' },
                        ].map((item) => (
                            <Link key={item.href} href={item.href} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-line bg-white p-3 shadow-xs transition-colors hover:border-navy-200 hover:bg-navy-50/60">
                                <IconTile icon={item.icon} tone="navy" size="sm" />
                                <span className="break-words text-sm font-bold text-navy-900">{item.label}</span>
                                <span className="break-words text-xs leading-relaxed text-ink-soft">{item.detail}</span>
                            </Link>
                        ))}
                    </div>
                ) : null}
                {!type&&<DiscoveryCategoryNav label="Resource types" items={[
                    {label:'All resources',href:href({type:undefined}),active:!activeType&&!invalid.includes('type')},
                    ...RESOURCE_TYPES.filter(t=>(t!=='article'&&t!=='news')||activeType===t).map(t=>({label:RESOURCE_TYPE_META[t].plural,href:href({type:t}),active:activeType===t})),
                ]}/>}
                {examOptions.length>0&&<DiscoveryCategoryNav label="Filter by linked exam" items={[
                    {label:'All exams',href:href({exam:undefined}),active:!exam&&!invalid.includes('exam')},
                    ...examOptions.map(option=>({label:option.shortName,href:href({exam:option.slug}),active:exam===option.slug})),
                ]}/>}
                {examOptions.length>0&&<p className="mb-4 text-xs leading-relaxed text-ink-soft">Linked exam filters match recorded resource associations, not every item that mentions an exam. <Link href="/exams" className="inline-flex min-h-11 items-center font-semibold text-navy-700 underline">Browse exam directory</Link>.</p>}
                {!optionsRead.ready&&<p role="status" className="mb-3 rounded-xl border border-line bg-white p-3 text-xs text-ink-soft">Exam filter options are temporarily unavailable. Existing selections have not been cleared.</p>}
                {activeFilters.length>0&&<nav aria-label="Applied resource filters" className="mb-4 flex flex-wrap gap-2">
                    {activeFilters.map(filter=><Link key={filter.key} href={href({[filter.key]:undefined})} className="inline-flex min-h-11 max-w-full items-center gap-2 break-words rounded-xl border border-line bg-white px-3 text-xs font-semibold text-navy-700 focus-visible:outline focus-visible:outline-2" aria-label={`Remove ${RESOURCE_FILTER_LABELS[filter.key as keyof typeof RESOURCE_FILTER_LABELS]} filter: ${filter.label}`}>{filter.label}<span aria-hidden>×</span></Link>)}
                </nav>}
                {result&&<DirectoryResultsBar total={result.total} singular="resource" plural="resources" keyword={keyword}
                    context={[activeType?RESOURCE_TYPE_META[activeType]?.plural:undefined,year?`Year: ${year}`:undefined,selectedExam?.shortName].filter(Boolean).join(' · ')||undefined}
                    clearHref={filtered&&result.items.length>0?basePath:undefined}/>}
                {invalid.length>0?<DirectoryEmpty icon="FileStack" title="Some resource filters need checking"
                    description={`The following selections are invalid or repeated: ${invalid.map(key=>RESOURCE_FILTER_LABELS[key]).join(', ')}. No wider search has been substituted.`}
                    actions={[{label:'Keep valid selections',href:href()},officialAction]}/>:
                    unavailable?<DirectoryEmpty icon="FileStack" title="Resource directory temporarily unavailable"
                        description="The current catalogue or linked exam could not be checked. Your filters have not been cleared; this is not a zero-results confirmation."
                        actions={[{label:'Retry this search',href:href({page:page>1?String(page):undefined})},officialAction]}/>:
                    unresolvedExam?<DirectoryEmpty icon="FileStack" title="Linked exam not found in the published directory"
                        description="This selection cannot be resolved to a published exam. Remove only this filter or choose a listed exam to continue."
                        actions={[{label:'Remove linked exam filter',href:href({exam:undefined})},officialAction]}/>:
                result&&result.items.length === 0 ? (
                    <DirectoryEmpty
                        icon={type ? RESOURCE_TYPE_META[type].icon : 'FileStack'}
                        title={result.total > 0 ? 'No resources on this page' : filtered ? 'No resources match these selections' : 'No resources published here yet'}
                        description={outOfRange ? 'Return to the first page to view matching records.' : filtered ? 'Try another topic or year, or reset the filters. The catalogue may not contain every available resource.' : 'The catalogue has no published records in this section. Check your exam’s official portal for current preparation material, or explore another resource type.'}
                        actions={outOfRange ? [{ label: 'First page', href: href() },officialAction] : filtered ? [{ label: 'Reset filters', href: basePath }, ...(basePath !== '/resources' ? [{ label: 'All resources', href: '/resources' }] : [{ label: 'Browse exams', href: '/exams' }]),officialAction] : [{ label: basePath !== '/resources' ? 'All resources' : 'Browse exams', href: basePath !== '/resources' ? '/resources' : '/exams' }, { label: 'Read articles', href: '/articles' },officialAction]}
                    />
                ) : result ? (
                    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {result.items.map((resource) => {
                            const meta = Object.hasOwn(RESOURCE_TYPE_META,resource.type)?RESOURCE_TYPE_META[resource.type as ResourceType]:undefined;
                            const access = resourceAccess(resource);
                            const hasReferenceMarker = hasOfficialReferenceMarker(resource);
                            const reference = getOfficialResourceCandidate(resource);
                            return (
                                <li key={String(resource._id)}>
                                    <article className="group flex h-full min-w-0 flex-col rounded-[20px] border border-line bg-white p-4 shadow-card transition-colors hover:border-navy-200 sm:p-5">
                                        <div className="flex items-start gap-3">
                                            <IconTile icon={meta?.icon ?? 'FileText'} tone="navy" />
                                            <div className="min-w-0">
                                                <h2 className="break-words text-base font-extrabold leading-snug text-navy-900">
                                                    <Link href={resourceDetailPath(resource.type, resource.slug)} className="inline-flex min-h-11 items-center hover:underline focus-visible:outline focus-visible:outline-2">
                                                        {resource.title}
                                                    </Link>
                                                </h2>
                                                <p className="mt-1 text-xs text-ink-soft">
                                                    {reference ? EXAM_RESOURCE_KINDS[reference.resourceKind] : meta?.label ?? 'Resource'}
                                                    {resource.relatedExamName ? ` • ${resource.relatedExamName}` : ''}
                                                    {reference ? ` • ${reference.periodLabel}` : positiveInteger(resource.year) ? ` • ${resource.year}` : ''}
                                                </p>
                                            </div>
                                        </div>

                                        {resource.description ? (
                                            <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-soft">{resource.description}</p>
                                        ) : null}

                                        <div className="mb-3 mt-3 flex flex-wrap gap-1.5">
                                            {hasReferenceMarker ? <Badge tone="neutral">Issuer reference · verify details</Badge> : access === 'public' || access === 'login' ? <Badge tone="green">Free</Badge> : access === 'paid' ? <Badge tone="orange">Paid</Badge> : <Badge tone="neutral">Check access terms</Badge>}
                                            {!hasReferenceMarker && resource.requiresLogin === true ? <Badge tone="neutral">Login required</Badge> : null}
                                            {!hasReferenceMarker && positiveInteger(resource.durationMinutes) ? (
                                                <Badge tone="neutral">{resource.durationMinutes} min</Badge>
                                            ) : null}
                                            {!hasReferenceMarker && positiveInteger(resource.questionCount) ? (
                                                <Badge tone="neutral">{resource.questionCount} Qs</Badge>
                                            ) : null}
                                        </div>

                                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-ink-soft">
                                            <span>{reference ? `Issuer: ${reference.issuer}` : structuredDate(resource.publishedAt) ? `Published ${formatDate(resource.publishedAt)}` : 'Publication date not recorded'}</span>
                                            <Link
                                                href={resourceDetailPath(resource.type, resource.slug)}
                                                className="inline-flex min-h-11 items-center rounded-xl bg-navy-50 px-3 font-bold text-navy-700 hover:bg-navy-100"
                                                aria-label={`View resource: ${resource.title}`}
                                            >
                                                {hasReferenceMarker ? 'Verify reference →' : 'View resource →'}
                                            </Link>
                                        </div>
                                    </article>
                                </li>
                            );
                        })}
                    </ul>
                ) : null}

                {result&&result.items.length>0&&<Pagination
                    className="mt-6"
                    basePath={basePath}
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
