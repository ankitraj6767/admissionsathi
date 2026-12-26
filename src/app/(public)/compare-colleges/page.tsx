import type { Metadata } from 'next';
import { randomUUID } from 'node:crypto';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/shared/page-header';
import { CtaBanner, SectionCard } from '@/components/shared/content-blocks';
import { EmptyState } from '@/components/ui/primitives';
import { ComparisonToolbar } from '@/components/colleges/comparison-toolbar';
import { OwnerExpiringShare, type OwnerShareAccountStatus } from '@/components/colleges/owner-expiring-share';
import { getCurrentActor } from '@/lib/auth/session';
import { ComparisonMatrix } from '@/components/colleges/comparison-matrix';
import { ComparisonSpreadsheetDownload } from '@/components/colleges/comparison-spreadsheet-download';
import { buildPublicComparisonSpreadsheet } from '@/lib/public-comparison-spreadsheet';
import { buildComparison, getComparisonByShareId } from '@/services/comparison.service';
import { normalizeComparisonSlugs } from '@/lib/college-comparison';
import { plannerCatalogueSelectionHref } from '@/lib/planner-catalogue';
import { listFeaturedColleges } from '@/db/repositories/college.repository';
import { withHealthyReads, UncacheableRead } from '@/lib/db-read-context';
import { toPlain } from '@/db/repositories/base.repository';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

export const dynamic = 'force-dynamic';

interface ComparisonParams {
    colleges?: string | string[];
    slugs?: string | string[];
    share?: string | string[];
}

export async function generateMetadata({
    searchParams,
}: {
    searchParams: Promise<ComparisonParams>;
}): Promise<Metadata> {
    const params = await searchParams;
    const slugs = normalizeComparisonSlugs(params.colleges ?? params.slugs);
    return { ...buildMetadata({
        title: slugs.length
            ? `Compare ${slugs.length} colleges — Fees, Ranking & Placements`
            : 'Compare Colleges — Fees, Ranking, Placements & Facilities',
        description:
            'Compare up to four colleges side by side on reported fees, ranking, ratings, placements, facilities and academics, with source and year context.',
        path: '/compare-colleges',
        noIndex: params.colleges !== undefined || params.slugs !== undefined || params.share !== undefined,
        noFollow: params.share !== undefined,
    }), ...(params.share !== undefined ? { referrer: 'no-referrer' as const } : {}) };
}

export default async function CompareCollegesPage({
    searchParams,
}: {
    searchParams: Promise<ComparisonParams>;
}) {
    const params = await searchParams;
    const explicit = params.colleges !== undefined || params.slugs !== undefined || params.share !== undefined;
    let slugs = normalizeComparisonSlugs(params.colleges ?? params.slugs);
    let sharedUnavailable = 0;

    if (slugs.length === 0 && typeof params.share === 'string') {
        const shared = await getComparisonByShareId(params.share);
        if (shared) {
            slugs = normalizeComparisonSlugs(shared.collegeSlugs);
            sharedUnavailable = shared.unavailableCount ?? 0;
        }
    }

    const comparison = slugs.length > 0 ? await buildComparison(slugs) : null;
    const selected = comparison?.colleges ?? [];
    const failedCatalogue = comparison?.catalogueAvailable === false || comparison?.availability === 'unavailable';
    const partial = comparison?.availability === 'partial';
    const shareAccountStatus: OwnerShareAccountStatus | null = selected.length >= 2 && !failedCatalogue
        ? await getCurrentActor().then(actor => actor ? 'signed-in' as const : 'guest' as const).catch(() => 'unavailable' as const)
        : null;
    // A fresh server render must not retain a one-time token across account or page refreshes.
    const shareRenderKey = shareAccountStatus ? randomUUID() : '';
    const suggestions = selected.length === 0 && !failedCatalogue ? await withHealthyReads(async()=>toPlain(await listFeaturedColleges(6))).catch(error=>{if(error instanceof UncacheableRead)return null;throw error;}) : [];
    const missing = sharedUnavailable + slugs.length - selected.length;

    return (
        <>
            <style>{`@media print {
                body:has(#college-comparison-report) header,
                body:has(#college-comparison-report) footer { display: none !important; }
                body:has(#college-comparison-report) { background: white !important; }
            }`}</style>
            <JsonLd data={buildBreadcrumbJsonLd([{ label: 'Home', href: '/' }, { label: 'Compare colleges', href: '/compare-colleges' }])} />

            <div className="print:hidden"><PageHeader
                variant="directory"
                eyebrow="College tools"
                title="Compare colleges"
                description="Review up to four shortlisted colleges side by side on the information that matters to your choice."
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Compare colleges' }]}
            /></div>

            <div className="shell min-w-0 space-y-5 py-6 print:max-w-none print:space-y-2 print:p-0">
                <Link href="/compare-programmes" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Compare exact programmes and their fee evidence →</Link>
                <ComparisonToolbar
                    initialSlugs={selected.map((college) => college.slug)}
                    names={Object.fromEntries(selected.map((college) => [college.slug, college.shortName ?? college.name]))}
                    canRestore={!explicit}
                />
                {shareAccountStatus && <OwnerExpiringShare
                    key={shareRenderKey}
                    slugs={selected.map(college=>college.slug)}
                    names={Object.fromEntries(selected.map(college=>[college.slug,college.shortName??college.name]))}
                    accountStatus={shareAccountStatus}
                />}

                {(failedCatalogue || partial) && <p role="status" className="print:hidden rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm font-medium text-orange-700">{failedCatalogue ? 'Comparison catalogue temporarily unavailable. We cannot determine whether the selected colleges are still available.' : 'Some evidence reads are temporarily unavailable. Values that could not be retrieved are unknown, not zero.'}</p>}
                {explicit && !failedCatalogue && (missing > 0 || slugs.length === 0) && (
                    <p role="status" className="print:hidden rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm font-medium text-orange-700">
                        {missing > 0
                            ? `${missing} selected college${missing === 1 ? ' is' : 's are'} no longer available for comparison. Choose published colleges instead.`
                            : 'This selection or share link is unavailable. You can start a fresh comparison below.'}
                    </p>
                )}

                {!comparison || selected.length === 0 ? (
                    <SectionCard title="Pick colleges to compare" icon="GitCompare">
                        <EmptyState
                            icon="GitCompare"
                            title={failedCatalogue ? "Comparison temporarily unavailable" : "No colleges selected yet"}
                            description={failedCatalogue ? "The selected profiles could not be read. Try reloading or return to the college directory." : "Search above, start with a published college below, or explore the college directory."}
                            action={<Button asChild variant="navy" size="md"><Link href="/colleges">Explore colleges</Link></Button>}
                        />
                        {suggestions===null?<p className="mt-3 text-sm text-ink-soft">Suggested colleges could not be loaded. Try search or return to the directory later.</p>:null}
                        {suggestions && suggestions.length > 0 && (
                            <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                {suggestions.map((college) => (
                                    <li key={String(college._id)}>
                                        <Link href={`/compare-colleges?colleges=${encodeURIComponent(college.slug)}`}
                                            className="block min-h-11 rounded-xl border border-line px-3 py-3 hover:border-navy-200 hover:bg-muted/50">
                                            <span className="block break-words text-sm font-bold text-ink">{college.name}</span>
                                            <span className="mt-0.5 block text-xs text-ink-soft">{college.cityName}, {college.stateName}</span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </SectionCard>
                ) : (
                    <section id="college-comparison-report" aria-labelledby="comparison-title" className="min-w-0 rounded-panel border border-line bg-white p-3 shadow-card sm:p-5 print:border-0 print:p-0 print:shadow-none">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div><p className="text-xs font-bold uppercase tracking-wide text-navy-600">Decision matrix</p><h2 id="comparison-title" className="text-lg font-extrabold text-navy-900">Comparing {selected.length} college{selected.length > 1 ? 's' : ''}</h2></div>
                            <Button asChild variant="outline" size="md" className="print:hidden max-w-full whitespace-normal">
                                {/* Server-derived PDF of allowlisted public metrics and exact evidence context. */}
                                <a href={`/api/compare/pdf?slugs=${selected.map((college) => encodeURIComponent(college.slug)).join(',')}`} referrerPolicy="no-referrer" download>
                                    <Download className="h-4 w-4" aria-hidden /> Download PDF
                                </a>
                            </Button>
                        </div>
                        <ComparisonSpreadsheetDownload snapshot={buildPublicComparisonSpreadsheet(comparison)} />
                        <ComparisonMatrix comparison={comparison} />
                    </section>
                )}

                <div className="print:hidden flex flex-wrap items-center justify-between gap-3 rounded-panel border border-navy-100 bg-navy-50 p-4 sm:p-5">
                    <div className="min-w-0 flex-1">
                        <h2 className="text-lg font-extrabold text-navy-800">Next step: build your admission plan</h2>
                        <p className="mt-1 text-sm text-ink-soft">Organise application checklists and personal target dates for your shortlist.</p>
                    </div>
                    <Button asChild variant="navy" size="md"><Link href={plannerCatalogueSelectionHref(selected.map((college) => college.slug))}>Open admission planner →</Link></Button>
                </div>

                <div className="print:hidden"><CtaBanner
                    title="Want a second opinion on your shortlist?"
                    description="Request guidance on your shortlist and independently confirm important application details."
                    ctaLabel="Request counselling"
                    ctaUrl="/book-counselling?type=college"
                /></div>
            </div>
        </>
    );
}
