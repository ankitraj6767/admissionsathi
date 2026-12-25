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

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Reviewed manifest coverage' };
const labels: Record<CoverageState, string> = { published_exact: 'Published exact source match', protected: 'Existing protected / incomplete', missing: 'No exact identity found', conflict: 'Conflict to reconcile' };
const fmt = (value: number) => value.toLocaleString('en-IN');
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
    const params = await searchParams;
    const checked = params.check === '1';
    const report = checked ? await getManifestCoverage(actor) : null;
    return <div className="mx-auto max-w-[1500px] space-y-4">
        <AdminPageHeader title="Reviewed manifest coverage" icon="ShieldCheck" description="Reconcile all repository-reviewed identity cohorts against exact current database identifiers; this view never imports or changes anything." breadcrumbs={[{ label: 'Catalogue quality', href: '/admin/catalogue-quality' }, { label: 'Manifest coverage' }]} />
        <SectionCard title="Source files versus database versus deployed website" icon="Info">
            <p className="text-sm leading-relaxed text-ink">{fmt(MANIFEST_TOTAL)} staged source identity rows across {MANIFEST_COHORTS.length} cohorts: five historical NIRF, three government/issuer rank-neutral cohorts and one UGC-listed private/deemed identity cohort. This is a repository count, not a live or deployed catalogue total. Historical source rank is not current approval, fees, admissions availability or placements. Rank-neutral evidence establishes no ranking claim.</p>
            <p className="mt-2 text-sm leading-relaxed text-ink">The optional database comparison is a bounded all-status identity snapshot (including deleted/unpublished records), not an import dry run or independent fresh source verification. Existing CMS records are always protected, including different document IDs, archived records and corrections. No fuzzy matching is performed. A fresh authorized production build is required after catalogue publication/import to update deployed static HTML; this screen does not inspect or trigger that deployment.</p>
            <form action="/admin/catalogue-quality/coverage" method="get" className="mt-3 flex flex-wrap gap-2"><button type="submit" name="check" value="1" className="min-h-11 rounded-lg bg-navy-700 px-4 text-sm font-bold text-white">Compare all source cohorts with current database</button>
                <Link href="/admin/catalogue-quality/imports" className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-bold text-navy-700">Detailed NIRF import review</Link></form>
        </SectionCard>
        <SectionCard title="Coverage across reviewed manifests" icon="BookOpenCheck">
            {report ? <div className="mb-4 grid gap-2 sm:grid-cols-4">{Object.entries(labels).map(([key, label]) => <div key={key} className="rounded-xl border border-line p-3"><p className="text-xs font-bold text-ink-soft">{label}</p><p className="mt-1 text-2xl font-extrabold text-navy-800">{fmt(report.counts[key as CoverageState])}</p></div>)}</div>
                : <p className="mb-3 rounded-lg bg-page p-3 text-sm text-ink-soft">{checked ? 'Comparison unavailable: read failed, timed out, or exceeded a completeness cap. No existing, missing or conflict counts are inferred.' : 'Source-file view only. Use Compare to request the bounded database read; no database comparison was run.'}</p>}
            <p className="mb-3 text-xs leading-relaxed text-ink-soft">Published exact means the stored identity and applicable source evidence match. “Existing protected / incomplete” means an exact existing CMS identity must be preserved, but an evidence field or publication state is incomplete. Missing is never authorization to insert. The complete importer still checks geography, categories and transaction snapshots.</p>
            <div className="space-y-3">{MANIFEST_COHORTS.map(cohort => {
                const result = report?.cohorts.find(item => item.key === cohort.key);
                return <details key={cohort.key} className="rounded-xl border border-line bg-page px-3">
                    <summary className="cursor-pointer py-4 font-bold text-navy-800">{cohort.label} · {fmt(cohort.sources.length)} source rows
                        {result ? <span className="mt-1 block text-xs font-normal text-ink-soft">{Object.entries(labels).map(([key, label]) => `${label}: ${fmt(result.counts[key as CoverageState])}`).join(' · ')}</span> : null}
                    </summary>
                    <p className="pb-2 text-xs text-ink-soft">Retrieved {cohort.retrievedOn} · <code className="break-all">{cohort.file}</code></p>
                    <ul className="grid gap-3 pb-3 lg:grid-cols-2">{cohort.sources.map((source, index) => <SourceRecord key={source.institution.sourceId} source={source} row={result?.rows[index]} />)}</ul>
                </details>;
            })}</div>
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
