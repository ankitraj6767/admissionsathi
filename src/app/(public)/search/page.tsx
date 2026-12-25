import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { SearchBox } from '@/components/search/search-box';
import { SectionCard } from '@/components/shared/content-blocks';
import { EmptyState, IconTile } from '@/components/ui/primitives';
import { getTrendingSearches, globalSearch, logSearchQuery } from '@/services/search.service';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import type { SearchResponse } from '@/services/search.service';

export const dynamic = 'force-dynamic';

const TYPE_ICONS: Record<string, string> = {
    college: 'Building2',
    course: 'GraduationCap',
    exam: 'FileText',
    article: 'Newspaper',
    scholarship: 'Award',
    predictor: 'Target',
    city: 'MapPin',
    state: 'Map',
};

export async function generateMetadata({
    searchParams,
}: {
    searchParams: Promise<{ q?: string }>;
}): Promise<Metadata> {
    const { q } = await searchParams;
    return buildMetadata({
        title: q ? `Search results for “${q}”` : 'Search Admission Sathi',
        description:
            'Search colleges, courses, exams, predictors, scholarships and articles across Admission Sathi.',
        path: '/search',
        noIndex: true,
    });
}

export default async function SearchPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string }>;
}) {
    const { q } = await searchParams;
    const term = typeof q === 'string' ? q.trim().slice(0, 80) : '';

    const [result, trending] = await Promise.all([
        term.length >= 2 ? withHealthyReads(() => globalSearch(term, { limitPerGroup: 8 })).catch((error: unknown) => {
            if (!(error instanceof UncacheableRead)) throw error;
            return { ...(error.getFallback() as SearchResponse), unavailable: true };
        }) : Promise.resolve(null),
        getTrendingSearches(8),
    ]);

    if (result && !result.unavailable) {
        void logSearchQuery({ term, resultCount: result.total, scope: 'search_page' });
    }

    return (
        <>
            <JsonLd
                data={buildBreadcrumbJsonLd([
                    { label: 'Home', href: '/' },
                    { label: 'Search', href: '/search' },
                ])}
            />

            <PageHeader
                variant="directory"
                eyebrow="Search"
                title={term ? `Results for “${term}”` : 'Search Admission Sathi'}
                description={
                    result?.unavailable
                        ? 'Some search results are temporarily unavailable. Try again shortly or browse the directories.'
                        : result
                        ? `Showing ${result.total} suggested matches across the platform. Browse a directory to see more and filter by your needs.`
                        : 'Search across colleges, courses, exams, predictors, scholarships, articles, cities and states.'
                }
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Search' }]}
            >
                <div className="max-w-2xl">
                    <SearchBox key={term} initialQuery={term} searchPath="/search" directoryParams={{ q: term }} placeholder="Search anything — colleges, courses, exams…" size="lg" />
                </div>
            </PageHeader>

            <div className="shell space-y-5 py-6">
                <nav aria-label="Search directories" className="rounded-panel border border-line bg-white p-4 shadow-card">
                    <p className="mb-3 text-sm font-bold text-navy-900">Browse a directory for more filters</p>
                    <div className="flex flex-wrap gap-2">
                        {[
                            ['Colleges', '/colleges'], ['Courses', '/courses'], ['Exams', '/exams'],
                            ['Scholarships', '/scholarships'], ['Articles', '/articles'],
                        ].map(([label, href]) => (
                            <Link key={href} href={term.length >= 2 ? `${href}?q=${encodeURIComponent(term)}` : href!} className="chip min-h-11 text-sm">{label}</Link>
                        ))}
                        <Link href="/predictors" className="chip min-h-11 text-sm">Predictors</Link>
                    </div>
                </nav>
                {!term ? (
                    <SectionCard title="Trending searches" icon="Flame">
                        {trending.length === 0 ? (
                            <p className="text-[13px] text-ink-soft">Start typing above to search the platform.</p>
                        ) : (
                            <div className="flex flex-wrap gap-1.5">
                                {trending.map((item) => (
                                    <Link key={item} href={`/search?q=${encodeURIComponent(item)}`} className="chip">
                                        {item}
                                    </Link>
                                ))}
                            </div>
                        )}
                    </SectionCard>
                ) : term.length < 2 ? (
                    <EmptyState icon="Search" title="Enter at least two characters" description="Try the full name of a course, college or exam, or explore the directories above." />
                ) : result && result.total === 0 ? (
                    <EmptyState
                        icon="Search"
                        title={result.unavailable ? "Search is temporarily unavailable" : `No matches for “${term}”`}
                        description={result.unavailable ? "Try again shortly. The catalogue could not be fully searched." : "Try a shorter name, a familiar abbreviation, or a city. Explore a directory if the institution or course has not been published yet."}
                        action={
                            <div className="flex flex-wrap justify-center gap-2">
                                {!result.unavailable ? ['IIT Delhi', 'IIM Bangalore', 'B.Tech', 'B.Pharm'].filter((example) => example.toLowerCase() !== term.toLowerCase()).map((example) => (
                                    <Link key={example} href={`/search?q=${encodeURIComponent(example)}`} className="chip min-h-11">{example}</Link>
                                )) : null}
                                <Link href="/colleges" className="chip">
                                    Browse colleges
                                </Link>
                                <Link href="/courses" className="chip">
                                    Browse courses
                                </Link>
                                <Link href="/exams" className="chip">
                                    Browse exams
                                </Link>
                            </div>
                        }
                    />
                ) : (
                    result?.groups.map((group, index) => (
                        <SectionCard
                            key={`${group.type}-${group.label}`}
                            title={group.label}
                            id={`search-group-${index}`}
                            icon={TYPE_ICONS[group.type] ?? 'Search'}
                            description={`${group.hits.length} result${group.hits.length === 1 ? '' : 's'}`}
                        >
                            <ul className="grid gap-2 sm:grid-cols-2">
                                {group.hits.map((hit) => (
                                    <li key={`${hit.type}-${hit.id}`}>
                                        <Link
                                            href={hit.url}
                                            className="flex min-h-16 items-start gap-3 rounded-xl border border-line px-3 py-3 transition-colors hover:border-navy-200 hover:bg-muted/50"
                                        >
                                            <IconTile icon={TYPE_ICONS[hit.type] ?? 'Search'} tone="navy" size="sm" />
                                            <span className="min-w-0 flex-1">
                                                <span className="block break-words text-sm font-bold text-ink">{hit.label}</span>
                                                {hit.sublabel ? (
                                                    <span className="block break-words text-xs text-ink-soft">{hit.sublabel}</span>
                                                ) : null}
                                            </span>
                                            {hit.meta ? (
                                                <span className="ml-auto max-w-[30%] break-words text-right text-xs font-semibold text-ink-soft">
                                                    {hit.meta}
                                                </span>
                                            ) : null}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </SectionCard>
                    ))
                )}
            </div>
        </>
    );
}
