import { Suspense } from 'react';
import type { Metadata } from 'next';
import { PageHeader } from '@/components/shared/page-header';
import { SearchBox } from '@/components/search/search-box';
import { SearchResultsView, SearchScopeNavigation } from '@/components/search/search-results-view';
import { getSearchExamples, globalSearch, logSearchQuery } from '@/services/search.service';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { searchAnalyticsTopic } from '@/lib/search-privacy';
import { parseSearchScope, searchScopeInfo, searchTerm } from '@/lib/search-results-presentation';
import type { SearchResponse } from '@/services/search.service';
import type { SearchEntityType } from '@/config/constants';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
    // Never place visitor-provided query text in indexable metadata.
    return buildMetadata({
        title: 'Search Admission Sathi',
        description: 'Search colleges, courses, exams, predictors, scholarships and articles across Admission Sathi.',
        path: '/search', noIndex: true,
    });
}

function ResultsFallback() {
    return <div role="status" aria-busy="true" className="min-w-0 space-y-3 rounded-panel border border-line bg-white p-4 shadow-card">
        <p className="text-sm font-bold text-navy-800">Loading search results…</p>
        <div aria-hidden className="grid min-w-0 gap-3 sm:grid-cols-2">
            {Array.from({length:4}, (_, index) => <div key={index} className="h-28 rounded-xl border border-line bg-muted/50 motion-safe:animate-pulse" />)}
        </div>
    </div>;
}

async function SearchResultsContent({ term, scope, examples }: {
    term: string; scope?: SearchEntityType; examples: readonly string[];
}) {
    const result = term.length >= 2 ? await withHealthyReads(() => globalSearch(term, {
        limitPerGroup: 8, ...(scope ? { types: [scope] } : {}),
    })).catch((error: unknown) => {
        if (!(error instanceof UncacheableRead)) throw error;
        return { ...(error.getFallback() as SearchResponse), unavailable: true };
    }) : null;

    // A scoped zero is not a platform-wide zero. Keep analytics anonymous and
    // retain only the established editorial-topic bucket, never visitor text.
    if (result && !result.unavailable && !scope) {
        void logSearchQuery({ term: searchAnalyticsTopic(term), resultCount: result.total, scope: 'search_page' });
    }
    return <SearchResultsView term={term} scope={scope} result={result} examples={examples} />;
}

export default async function SearchPage({ searchParams }: {
    searchParams: Promise<{ q?: string | string[]; type?: string | string[] }>;
}) {
    const params = await searchParams;
    const term = searchTerm(params.q);
    const scope = parseSearchScope(params.type);
    const info = searchScopeInfo(scope);
    const examples = getSearchExamples(8);

    return (
        <>
            <JsonLd data={buildBreadcrumbJsonLd([{ label: 'Home', href: '/' }, { label: 'Search', href: '/search' }])} />
            <PageHeader variant="directory" eyebrow={info ? `Search · ${info.label}` : 'Admission discovery'}
                title={term ? `Results for “${term}”` : 'Search Admission Sathi'}
                description={info ? `Search published ${info.label.toLowerCase()} and explore the related directories and admission tools.`
                    : 'Find colleges, courses, exams, scholarships, locations and guidance across the platform.'}
                breadcrumbs={[{label:'Home',href:'/'},{label:'Search'}]}>
                <div className="max-w-2xl min-w-0">
                    <SearchBox key={`${term}:${scope ?? 'all'}`} initialQuery={term} searchPath="/search"
                        directoryParams={{ q: term, type: scope }} types={scope ? [scope] : undefined}
                        ariaLabel={info ? `Search ${info.label.toLowerCase()}` : 'Search courses, colleges and exams'}
                        placeholder={info ? `Search ${info.label.toLowerCase()}…` : 'Search colleges, courses, exams…'} size="lg" />
                </div>
            </PageHeader>
            <div className="shell min-w-0 space-y-4 py-5 sm:space-y-5 sm:py-6">
                <SearchScopeNavigation term={term} scope={scope} />
                <Suspense key={`${term}:${scope ?? 'all'}`} fallback={<ResultsFallback />}>
                    <SearchResultsContent term={term} scope={scope} examples={examples} />
                </Suspense>
            </div>
        </>
    );
}
