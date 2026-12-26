import { cached, CACHE_TAGS, CACHE_TTL } from '@/lib/cache';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { Badge, IconTile } from '@/components/ui/primitives';
import { listResources } from '@/db/repositories/content.repository';
import { listFeaturedExams } from '@/db/repositories/exam.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { RESOURCE_TYPES, type ResourceType } from '@/config/constants';
import { formatDate } from '@/lib/utils';
import { resourceAccess } from '@/lib/resource-access';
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
    searchParams: { q?: string; exam?: string; year?: string; page?: string; type?: string };
}

const getExamChips = cached(
    async () => (await listFeaturedExams(10)).map((exam) => ({
        id: String(exam._id),
        shortName: exam.shortName,
    })),
    ['resource-exam-chips'],
    { tags: [CACHE_TAGS.exams], revalidate: CACHE_TTL.long },
);

// Limit shared cache keys to the default directory and known resource types.
const getFirstPage = cached(
    async (type: ResourceType | null) => toPlain(await listResources({ type: type ?? undefined, page: 1, pageSize: 15 })),
    ['resource-directory'],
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
    const requestedType = searchParams.type as ResourceType | undefined;
    const activeType = type ?? (requestedType && RESOURCE_TYPES.includes(requestedType) ? requestedType : undefined);
    const keyword = typeof searchParams.q === 'string' ? searchParams.q.trim().slice(0, 80) : '';

    const page = Number(searchParams.page) || 1;
    const year = Number(searchParams.year) || undefined;
    const useFirstPage = page === 1 && !keyword && !year && (!activeType || RESOURCE_TYPES.includes(activeType));

    const filtered = Boolean(keyword || year || (!type && activeType));
    const [result, exams] = await Promise.all([
        useFirstPage
            ? getFirstPage(activeType || null)
            : listResources({ q: keyword || undefined, type: activeType, year, page, pageSize: 15 }),
        type ? getExamChips() : [],
    ]);

    const outOfRange = result.page > 1 && result.total > 0;

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: title, href: basePath },
                    ]),
                    buildItemListJsonLd(
                        result.items.map((r) => ({ name: r.title, url: resourceDetailPath(r.type, r.slug) })),
                        title,
                    ),
                ]}
            />

            <PageHeader
                variant="directory"
                eyebrow={eyebrow}
                title={title}
                description={description}
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: title }]}
            >
                <DiscoverySearchForm action={basePath} query={keyword} label="Search resources" placeholder="Topic, title or exam" hidden={{ type: !type ? activeType : undefined }} year={year && Number.isInteger(year) && year >= 1900 && year <= 2100 ? String(year) : ''} />
            </PageHeader>

            <div className="shell py-6">
                {!type && !filtered && page === 1 ? (
                    <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {[
                            { label: 'Past papers', detail: 'Find published exam papers', href: '/previous-year-papers', icon: 'FileStack' },
                            { label: 'Mock tests', detail: 'Explore practice tests', href: '/mock-tests', icon: 'ClipboardList' },
                            { label: 'Admission guides', detail: 'Read application material', href: '/guides', icon: 'BookMarked' },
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
                {!type ? (
                    <DiscoveryCategoryNav label="Resource types" items={[
                        { label: 'All resources', href: directoryHref(basePath, { ...searchParams }, { type: undefined }), active: !activeType },
                        ...RESOURCE_TYPES.filter((t) => t !== 'article' && t !== 'news').map(t => ({ label: RESOURCE_TYPE_META[t].plural, href: directoryHref(basePath, { ...searchParams }, { type: t }), active: activeType === t })),
                    ]} />
                ) : exams.length > 0 ? (
                    <DiscoveryCategoryNav label="Search by exam" items={[
                        { label: 'All topics', href: directoryHref(basePath, { ...searchParams }, { q: undefined }), active: !keyword },
                        ...exams.map(exam => ({ label: exam.shortName, href: directoryHref(basePath, { ...searchParams }, { q: exam.shortName }), active: keyword.toLowerCase() === exam.shortName.toLowerCase() })),
                    ]} />
                ) : null}
                <DirectoryResultsBar total={result.total} singular="resource" plural="resources" keyword={keyword} context={[activeType ? RESOURCE_TYPE_META[activeType]?.plural : undefined, year ? `Year: ${year}` : undefined].filter(Boolean).join(' · ') || undefined} clearHref={filtered ? basePath : undefined} />
                {result.items.length === 0 ? (
                    <DirectoryEmpty
                        icon={type ? RESOURCE_TYPE_META[type].icon : 'FileStack'}
                        title={result.total > 0 ? 'No resources on this page' : filtered ? 'No resources match these selections' : 'No resources published here yet'}
                        description={outOfRange ? 'Return to the first page to view matching records.' : filtered ? 'Try another topic or year, or reset the filters. The catalogue may not contain every available resource.' : 'The catalogue has no published records in this section. Check your exam’s official portal for current preparation material, or explore another resource type.'}
                        actions={outOfRange ? [{ label: 'First page', href: directoryHref(basePath, { ...searchParams }) }] : filtered ? [{ label: 'Reset filters', href: basePath }, ...(basePath !== '/resources' ? [{ label: 'All resources', href: '/resources' }] : [{ label: 'Browse exams', href: '/exams' }])] : [{ label: basePath !== '/resources' ? 'All resources' : 'Browse exams', href: basePath !== '/resources' ? '/resources' : '/exams' }, { label: 'Read articles', href: '/articles' }]}
                    />
                ) : (
                    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {result.items.map((resource) => {
                            const meta = RESOURCE_TYPE_META[resource.type as ResourceType];
                            const access = resourceAccess(resource);
                            return (
                                <li key={String(resource._id)}>
                                    <article className="group flex h-full min-w-0 flex-col rounded-[20px] border border-line bg-white p-4 shadow-card transition-colors hover:border-navy-200 sm:p-5">
                                        <div className="flex items-start gap-3">
                                            <IconTile icon={meta?.icon ?? 'FileText'} tone="navy" />
                                            <div className="min-w-0">
                                                <h2 className="break-words text-base font-extrabold leading-snug text-navy-900">
                                                    <Link href={resourceDetailPath(resource.type, resource.slug)} className="hover:text-navy-700">
                                                        {resource.title}
                                                    </Link>
                                                </h2>
                                                <p className="mt-1 text-xs text-ink-soft">
                                                    {meta?.label ?? 'Resource'}
                                                    {resource.relatedExamName ? ` • ${resource.relatedExamName}` : ''}
                                                    {resource.year ? ` • ${resource.year}` : ''}
                                                </p>
                                            </div>
                                        </div>

                                        {resource.description ? (
                                            <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-soft">{resource.description}</p>
                                        ) : null}

                                        <div className="mb-3 mt-3 flex flex-wrap gap-1.5">
                                            {access === 'public' || access === 'login' ? <Badge tone="green">Free</Badge> : access === 'paid' ? <Badge tone="orange">Paid</Badge> : <Badge tone="neutral">Check access terms</Badge>}
                                            {resource.requiresLogin === true ? <Badge tone="neutral">Login required</Badge> : null}
                                            {resource.durationMinutes ? (
                                                <Badge tone="neutral">{resource.durationMinutes} min</Badge>
                                            ) : null}
                                            {resource.questionCount ? (
                                                <Badge tone="neutral">{resource.questionCount} Qs</Badge>
                                            ) : null}
                                        </div>

                                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-ink-soft">
                                            <span>{resource.publishedAt ? `Published ${formatDate(resource.publishedAt)}` : 'Publication date not recorded'}</span>
                                            <Link
                                                href={resourceDetailPath(resource.type, resource.slug)}
                                                className="inline-flex min-h-11 items-center rounded-xl bg-navy-50 px-3 font-bold text-navy-700 hover:bg-navy-100"
                                                aria-label={`View resource: ${resource.title}`}
                                            >
                                                View resource →
                                            </Link>
                                        </div>
                                    </article>
                                </li>
                            );
                        })}
                    </ul>
                )}

                {!(outOfRange && result.items.length === 0) && <Pagination
                    className="mt-6"
                    basePath={basePath}
                    params={searchParams as Record<string, string | undefined>}
                    page={result.page}
                    totalPages={result.totalPages}
                    total={result.total}
                    pageSize={result.pageSize}
                />}
            </div>
        </>
    );
}
