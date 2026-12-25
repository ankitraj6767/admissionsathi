import { cached, CACHE_TAGS, CACHE_TTL } from '@/lib/cache';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { Badge, Chip, EmptyState, IconTile } from '@/components/ui/primitives';
import { listResources } from '@/db/repositories/content.repository';
import { listFeaturedExams } from '@/db/repositories/exam.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { RESOURCE_TYPES, type ResourceType } from '@/config/constants';
import { formatDate } from '@/lib/utils';
import { directoryHref } from '@/lib/directory-query';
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
    news: { label: 'Update', plural: 'News', icon: 'Megaphone', path: '/news', description: 'Live admission updates' },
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

    const [result, exams] = await Promise.all([
        useFirstPage
            ? getFirstPage(activeType || null)
            : listResources({ q: keyword || undefined, type: activeType, year, page, pageSize: 15 }),
        type ? getExamChips() : [],
    ]);

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: title, href: basePath },
                    ]),
                    buildItemListJsonLd(
                        result.items.map((r) => ({ name: r.title, url: `${RESOURCE_TYPE_META[r.type as ResourceType]?.path ?? '/resources'}/${r.slug}` })),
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
                <form action={basePath} method="get" className="flex max-w-2xl flex-wrap items-center gap-2 rounded-xl border border-line bg-white p-2 shadow-card">
                    {!type && activeType ? <input type="hidden" name="type" value={activeType} /> : null}
                    {year ? <input type="hidden" name="year" value={year} /> : null}
                    <label htmlFor="resource-query" className="sr-only">Search resources</label>
                    <input id="resource-query" name="q" type="search" defaultValue={keyword} maxLength={80} placeholder="Search by topic or exam" className="min-h-11 min-w-[150px] flex-1 rounded-lg border border-line px-3 text-sm text-ink" />
                    <button type="submit" className="min-h-11 rounded-xl bg-navy px-4 text-sm font-bold text-white">Search</button>
                    {keyword ? <Link href={directoryHref(basePath, { ...searchParams }, { q: undefined })} className="inline-flex min-h-11 items-center px-3 text-sm font-bold text-navy-700 underline">Clear search</Link> : null}
                </form>
            </PageHeader>

            <div className="shell py-6">
                <p className="mb-4 text-sm text-ink-soft"><span className="font-semibold text-ink">{result.total}</span> published resources{keyword ? ` for “${keyword}”` : ""}</p>
                {!type ? (
                    <div className="mb-5 flex flex-wrap gap-1.5">
                        <Chip href={directoryHref("/resources", { ...searchParams }, { type: undefined })} active={!activeType}>
                            All resources
                        </Chip>
                        {RESOURCE_TYPES.filter((t) => t !== 'article' && t !== 'news').map((t) => (
                            <Chip key={t} href={directoryHref("/resources", { ...searchParams }, { type: t })} active={activeType === t}>
                                {RESOURCE_TYPE_META[t].plural}
                            </Chip>
                        ))}
                    </div>
                ) : (
                    <div className="mb-5 flex flex-wrap gap-1.5">
                        <Chip href={directoryHref(basePath, { ...searchParams }, { q: undefined })} active={!keyword}>
                            All exams
                        </Chip>
                        {exams.map((exam) => (
                            <Chip key={exam.id} href={directoryHref(basePath, { ...searchParams }, { q: exam.shortName })} active={keyword.toLowerCase() === exam.shortName.toLowerCase()}>
                                {exam.shortName}
                            </Chip>
                        ))}
                    </div>
                )}

                {result.items.length === 0 ? (
                    <EmptyState
                        icon={type ? RESOURCE_TYPE_META[type].icon : 'FileStack'}
                        title={keyword ? "No resources match your search" : "No resources published here yet"}
                        description="Try a shorter keyword, browse another resource type, or check again when the source publishes new material."
                        action={<Link href={type ? basePath : "/resources"} className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white">Browse resources</Link>}
                    />
                ) : (
                    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {result.items.map((resource) => {
                            const meta = RESOURCE_TYPE_META[resource.type as ResourceType];
                            return (
                                <li key={String(resource._id)}>
                                    <article className="flex h-full flex-col rounded-panel border border-line bg-white p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-navy-200 hover:shadow-raised">
                                        <div className="flex items-start gap-3">
                                            <IconTile icon={meta?.icon ?? 'FileText'} tone="navy" />
                                            <div className="min-w-0">
                                                <h2 className="text-base font-extrabold leading-snug text-ink">
                                                    <Link href={`${meta?.path ?? '/resources'}/${resource.slug}`} className="hover:text-navy-700">
                                                        {resource.title}
                                                    </Link>
                                                </h2>
                                                <p className="mt-1 text-xs text-ink-soft">
                                                    {meta?.label}
                                                    {resource.relatedExamName ? ` • ${resource.relatedExamName}` : ''}
                                                    {resource.year ? ` • ${resource.year}` : ''}
                                                </p>
                                            </div>
                                        </div>

                                        {resource.description ? (
                                            <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-soft">{resource.description}</p>
                                        ) : null}

                                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                                            {resource.isFree ? <Badge tone="green">Free</Badge> : <Badge tone="orange">Paid</Badge>}
                                            {resource.requiresLogin ? <Badge tone="neutral">Login required</Badge> : null}
                                            {resource.durationMinutes ? (
                                                <Badge tone="neutral">{resource.durationMinutes} min</Badge>
                                            ) : null}
                                            {resource.questionCount ? (
                                                <Badge tone="neutral">{resource.questionCount} Qs</Badge>
                                            ) : null}
                                        </div>

                                        <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-[11px] text-ink-soft">
                                            <span>{formatDate(resource.publishedAt)}</span>
                                            <Link
                                                href={`${meta?.path ?? '/resources'}/${resource.slug}`}
                                                className="inline-flex min-h-11 items-center font-bold text-navy-700 hover:underline"
                                            >
                                                Open →
                                            </Link>
                                        </div>
                                    </article>
                                </li>
                            );
                        })}
                    </ul>
                )}

                <Pagination
                    className="mt-6"
                    basePath={basePath}
                    params={searchParams as Record<string, string | undefined>}
                    page={result.page}
                    totalPages={result.totalPages}
                    total={result.total}
                    pageSize={result.pageSize}
                />
            </div>
        </>
    );
}
