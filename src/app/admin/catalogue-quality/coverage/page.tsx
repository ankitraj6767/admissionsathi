import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { requirePermissionPage } from '@/lib/auth/session';
import { canAll } from '@/lib/auth/rbac';
import { safeCatalogueEvidenceUrl } from '@/lib/catalogue-quality';
import { MANIFEST_COHORTS, MANIFEST_TOTAL, type CoverageRow, type CoverageState, type ManifestSource } from '@/lib/admin/manifest-coverage';
import { getManifestCoverage } from '@/services/admin/manifest-coverage.service';
import {
    MANIFEST_COVERAGE_ROUTE, completeManifestCoverageReport, parseManifestCoverageQuery, manifestCoverageHref, selectManifestCoveragePage,
} from '@/lib/admin/manifest-coverage-pagination';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Reviewed manifest coverage' };
const labels: Record<CoverageState, string> = { published_exact: 'Published exact source match', protected: 'Existing protected / incomplete', missing: 'No exact identity found', conflict: 'Conflict to reconcile' };
const fmt = (value: number) => value.toLocaleString('en-IN');
const pageLink = 'inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-500';
function SourceLink({ href, label }: { href: string; label: string }) {
    const url = safeCatalogueEvidenceUrl(href);
    return url ? <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center text-xs font-bold text-navy-700 underline focus-visible:outline-2 focus-visible:outline-navy-600">{label}</a> : <span className="text-xs text-ink-soft">Source link unavailable</span>;
}
function SourceRecord({ source, row }: { source: ManifestSource; row?: CoverageRow }) {
    const institution = source.institution;
    return <li className="space-y-2 rounded-xl border border-line bg-white p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0"><h3 className="break-words font-bold text-navy-800">{institution.name}</h3><p className="text-xs text-ink-soft">{institution.city}, {institution.state} · {institution.sourceId}</p></div>
            {row ? <Badge tone={row.state === 'published_exact' ? 'green' : row.state === 'conflict' ? 'red' : 'amber'}>{labels[row.state]}</Badge> : <Badge tone="neutral">Source file only</Badge>}
        </div>
        <p className="text-sm text-ink">{institution.category} · {institution.ownership} · {source.kind === 'ranked' ? `NIRF ${source.institution.rankingYear} category rank #${source.institution.rank} (historical)` : 'Rank-neutral issuer identity'}</p>
        <div className="flex flex-wrap gap-x-3">
            <SourceLink href={institution.website} label="Reviewed issuer website" />
            {source.kind === 'ranked' ? <><SourceLink href={source.institution.rankingSource} label="NIRF table" /><SourceLink href={source.institution.ownershipSource} label="Ownership evidence" /></>
                : <><SourceLink href={source.institution.governmentSource} label="Government listing" /><SourceLink href={source.institution.locationSource} label="Campus source" /></>}
        </div>
        {row ? <>
            <ul className="space-y-1 text-xs leading-relaxed text-ink-soft">{row.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
            {row.matches.length ? <div className="rounded-lg bg-page p-2">
                <p className="text-xs font-bold text-ink">Existing protected records · {row.matches.length} of {row.matchedCount} exact match candidates</p>
                <ul className="divide-y divide-line">{row.matches.map(match => <li key={match.id} className="py-2 text-xs text-ink-soft">
                    <Link href={'/admin/colleges/' + match.id} className="inline-flex min-h-9 items-center font-bold text-navy-700 underline">Review stored record · {match.deleted ? 'archived/deleted' : match.status.replace(/_/g, ' ')}</Link>
                    <p>{match.evidence.join(' · ')}. {match.expectedId ? 'Expected source import ID.' : 'Different stored ID; preserve existing CMS record.'}</p>
                </li>)}</ul>
            </div> : null}
        </> : null}
    </li>;
}
export default async function ManifestCoveragePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const actor = await requirePermissionPage('college.read');
    if (!canAll(actor, ['college.update', 'ranking.manage'])) redirect('/403');
    const query = parseManifestCoverageQuery(await searchParams);
    const report = query.check ? completeManifestCoverageReport(await getManifestCoverage(actor)) : null;
    const page = selectManifestCoveragePage(query, report);
    return <div className="mx-auto max-w-[1500px] space-y-4">
        <AdminPageHeader title="Reviewed manifest coverage" icon="ShieldCheck" description="Reconcile all repository-reviewed identity cohorts against exact current database identifiers; this view never imports or changes anything." breadcrumbs={[{ label: 'Catalogue quality', href: '/admin/catalogue-quality' }, { label: 'Manifest coverage' }]} />
        <SectionCard title="Source files versus database versus deployed website" icon="Info">
            <p className="text-sm leading-relaxed text-ink">{fmt(MANIFEST_TOTAL)} staged source identity rows across {MANIFEST_COHORTS.length} cohorts: five historical NIRF, five government/issuer rank-neutral cohorts and one UGC-listed private/deemed identity cohort. This is a repository count, not a live or deployed catalogue total. Historical source rank is not current approval, fees, admissions availability or placements. Rank-neutral evidence establishes no ranking claim.</p>
            <p className="mt-2 text-sm leading-relaxed text-ink">The optional database comparison is a bounded all-status identity snapshot (including deleted/unpublished records), not an import dry run or independent fresh source verification. Existing CMS records are always protected, including different document IDs, archived records and corrections. No fuzzy matching is performed. A fresh authorized production build is required after catalogue publication/import to update deployed static HTML; this screen does not inspect or trigger that deployment.</p>
            <form action={MANIFEST_COVERAGE_ROUTE} method="get" className="mt-3 flex flex-wrap gap-2">
                <input type="hidden" name="cohort" value={query.cohort.key} />
                {query.page > 1 ? <input type="hidden" name="page" value={query.page} /> : null}
                <button type="submit" name="check" value="1" className="min-h-11 rounded-lg bg-navy-700 px-4 text-sm font-bold text-white">Compare all source cohorts with current database</button>
                {query.check ? <Link href={manifestCoverageHref(query.cohort.key, query.page)} className={pageLink}>Close database comparison</Link> : null}
                <Link href="/admin/catalogue-quality/imports" className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-bold text-navy-700">Detailed NIRF import review</Link></form>
        </SectionCard>
        <SectionCard title="Coverage across reviewed manifests" icon="BookOpenCheck">
            {report ? <div className="mb-4 grid gap-2 sm:grid-cols-4">{Object.entries(labels).map(([key, label]) => <div key={key} className="rounded-xl border border-line p-3"><p className="text-xs font-bold text-ink-soft">{label}</p><p className="mt-1 text-2xl font-extrabold text-navy-800">{fmt(report.counts[key as CoverageState])}</p></div>)}</div>
                : <p className="mb-3 rounded-lg bg-page p-3 text-sm text-ink-soft">{query.check ? 'Comparison unavailable: read failed, timed out, or exceeded a completeness cap. No existing, missing or conflict counts are inferred.' : 'Source-file view only. Use Compare to request the bounded database read; no database comparison was run.'}</p>}
            <p className="mb-3 text-xs leading-relaxed text-ink-soft">Published exact means the stored identity and applicable source evidence match. “Existing protected / incomplete” means an exact existing CMS identity must be preserved, but an evidence field or publication state is incomplete. Missing is never authorization to insert. The complete importer still checks geography, categories and transaction snapshots.</p>
            <nav aria-label="Reviewed source cohorts" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{MANIFEST_COHORTS.map(cohort => {
                const result = report?.cohorts.find(item => item.key === cohort.key);
                const selected = query.cohort.key === cohort.key;
                return <Link key={cohort.key} href={manifestCoverageHref(cohort.key, 1, query.check)}
                    aria-current={selected ? 'page' : undefined}
                    className={'min-w-0 rounded-xl border px-3 py-3 text-left focus-visible:outline-2 focus-visible:outline-navy-500 ' + (selected ? 'border-navy-500 bg-navy-50 text-navy-900' : 'border-line bg-white text-navy-800 hover:bg-page')}>
                    <span className="block text-sm font-bold">{cohort.label} · {fmt(cohort.sources.length)} source rows</span>
                    {result ? <span className="mt-1 block text-xs text-ink-soft">{Object.entries(labels).map(([key, label]) => `${label}: ${fmt(result.counts[key as CoverageState])}`).join(' · ')}</span> : null}
                </Link>;
            })}</nav>
            <div className="mt-4 rounded-xl border border-line bg-page p-3">
                <h3 className="font-extrabold text-navy-800">{query.cohort.label}</h3>
                <p className="mt-1 text-xs text-ink-soft">Retrieved {query.cohort.retrievedOn} · <code className="break-all">{query.cohort.file}</code></p>
                <p className="mt-2 text-sm text-ink-soft">Showing {fmt(page.start)}–{fmt(page.end)} of {fmt(page.total)} source rows in this cohort. Comparison totals above always cover all source cohorts.</p>
                <ul aria-label="Reviewed institution source rows" className="mt-3 grid gap-3 lg:grid-cols-2">{page.rows.map(({ source, row }) => <SourceRecord key={source.institution.sourceId} source={source} row={row} />)}</ul>
                {query.totalPages > 1 ? <nav aria-label="Source row pages" className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    {query.page > 1 ? <Link href={manifestCoverageHref(query.cohort.key, query.page - 1, query.check)} className={pageLink}>Previous page</Link> : <span aria-disabled="true" className="text-xs text-ink-soft">Previous page</span>}
                    <span className="text-sm font-semibold text-ink">Page {fmt(query.page)} of {fmt(query.totalPages)}</span>
                    {query.page < query.totalPages ? <Link href={manifestCoverageHref(query.cohort.key, query.page + 1, query.check)} className={pageLink}>Next page</Link> : <span aria-disabled="true" className="text-xs text-ink-soft">Next page</span>}
                </nav> : null}
            </div>
        </SectionCard>
        <SectionCard title="Separate reviewed operator workflow" icon="BookOpenCheck">
            <p className="text-sm text-ink">Use the fixed manifest validation and authorized dry-run process in the existing runbooks. This admin view does not issue an import digest, schedule migration or expose credentials. Reconcile prior CMS corrections and verify the live database and deployed public route after an authorized import and fresh build.</p>
            <div className="mt-2 flex flex-wrap gap-x-4">
                <SourceLink href="https://github.com/ankitraj6767/admissionsathi/blob/main/docs/verified-catalog.md" label="Historical NIRF importer policy" />
                <SourceLink href="https://github.com/ankitraj6767/admissionsathi/blob/main/docs/official-institution-identities-1.md" label="Rank-neutral cohort 1 policy" />
                <SourceLink href="https://github.com/ankitraj6767/admissionsathi/blob/main/docs/verified-institution-identities-2.md" label="Rank-neutral cohort 2 policy" />
                <SourceLink href="https://github.com/ankitraj6767/admissionsathi/blob/main/docs/verified-institution-identities-3.md" label="Rank-neutral cohort 3 policy" />
                <SourceLink href="https://github.com/ankitraj6767/admissionsathi/blob/main/docs/verified-nongovernment-institution-identities-1.md" label="UGC-listed private/deemed identity policy" />
            </div>
        </SectionCard>
    </div>;
}
