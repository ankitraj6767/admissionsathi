import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/icon';
import { requirePermissionPage } from '@/lib/auth/session';
import { safeCatalogueEvidenceUrl } from '@/lib/catalogue-quality';
import { REVIEWED_COHORTS, selectedCohort, type ImportReviewRow } from '@/lib/admin/import-review';
import { getImportReview } from '@/services/admin/import-review.service';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Verified-source import review' };

const fmt = (n: number) => n.toLocaleString('en-IN');

function SourceLink({ value, children }: { value: string; children: React.ReactNode }) {
    const href = safeCatalogueEvidenceUrl(value);
    return href ? <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-xs font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-navy-600">{children}<Icon name="ExternalLink" className="h-3.5 w-3.5" /></a> : <span className="text-xs text-ink-soft">Source link unavailable</span>;
}

function ReviewRow({ row }: { row: ImportReviewRow }) {
    const { source } = row;
    return (
        <li className="rounded-xl border border-line bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                    <h3 className="text-sm font-extrabold text-navy-800">{source.name}</h3>
                    <p className="text-xs text-ink-soft">{source.city}, {source.state} · {source.sourceId}</p>
                </div>
                <Badge tone={row.state === 'conflict' ? 'red' : row.state === 'missing' ? 'amber' : 'blue'}>
                    {row.state === 'missing' ? 'No identity found' : row.state === 'conflict' ? 'Reconcile conflict' : 'Existing identity'}
                </Badge>
            </div>
            <p className="mt-2 text-sm text-ink">Source record: {source.category} #{source.rank}, {source.rankingYear} · {source.ownership}</p>
            <div className="flex flex-wrap gap-x-4">
                <SourceLink value={source.rankingSource}>Official NIRF table</SourceLink>
                <SourceLink value={source.ownershipSource}>Ownership evidence</SourceLink>
                <SourceLink value={source.website}>Institution website</SourceLink>
            </div>
            <ul className="mt-1 space-y-1 text-xs leading-relaxed text-ink-soft">
                {row.reasons.map(reason => <li key={reason}>{reason}</li>)}
            </ul>
            <p className="mt-2 text-xs font-semibold text-ink">
                Ranking evidence in DB: {row.ranking === 'matching' ? 'Exact active linked source row' : row.ranking === 'absent' ? 'No related row found' : 'Related row needs review'}
            </p>
            {row.matched.length ? (
                <ul className="mt-2 divide-y divide-line rounded-lg bg-page px-3">
                    {row.matched.map(match => (
                        <li key={match.id} className="py-2">
                            <Link href={'/admin/colleges/' + encodeURIComponent(match.id)} className="inline-flex min-h-8 items-center gap-1 text-xs font-bold text-navy-700 underline underline-offset-2">
                                {match.name} · {match.deleted ? 'Deleted' : match.status} <Icon name="ChevronRight" />
                            </Link>
                            <p className="text-xs text-ink-soft">{match.match.join(' · ')}</p>
                        </li>
                    ))}
                </ul>
            ) : null}
        </li>
    );
}

export default async function CatalogueImportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const actor = await requirePermissionPage('college.read');
    const params = await searchParams;
    const cohort = selectedCohort(params.cohort);
    const report = await getImportReview(actor, cohort.key);
    const status = params.filter === 'existing' || params.filter === 'missing' || params.filter === 'conflict' ? params.filter : 'all';
    const sourceTotal = REVIEWED_COHORTS.reduce((sum, item) => sum + item.institutions.length, 0);
    const displayed = report?.rows.filter(row => status === 'all' || row.state === status) ?? [];
    return (
        <div className="mx-auto max-w-[1500px] space-y-5">
            <AdminPageHeader title="Verified-source import review" icon="ShieldCheck" description="Reconcile repository-reviewed NIRF institution identities and historical ranking rows before a separate controlled import." breadcrumbs={[{ label: 'Catalogue quality', href: '/admin/catalogue-quality' }, { label: 'Import review' }]} />
            <SectionCard title="Repository evidence manifests" icon="BookOpenCheck" description={fmt(sourceTotal) + ' source rows across ' + REVIEWED_COHORTS.length + ' fixed cohorts. This is staged source data, not a database total or a count of unique verified institutions.'}>
                <nav aria-label="Source cohorts" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                    {REVIEWED_COHORTS.map(item => (
                        <Link key={item.key} href={'/admin/catalogue-quality/imports?cohort=' + item.key} aria-current={cohort.key === item.key ? 'page' : undefined} className={'rounded-xl border p-3 focus-visible:outline-2 focus-visible:outline-navy-600 ' + (cohort.key === item.key ? 'border-navy-400 bg-navy-50' : 'border-line bg-white hover:border-navy-300')}>
                            <span className="block text-sm font-bold text-navy-800">Cohort {item.key}</span>
                            <span className="mt-1 block text-xs text-ink-soft">{fmt(item.institutions.length)} source rows</span>
                            <span className="block text-xs text-ink-soft">Retrieved {item.retrievedOn}</span>
                        </Link>
                    ))}
                </nav>
                <p className="mt-3 text-xs leading-relaxed text-ink-soft">Selected source file: <code className="break-all">{cohort.file}</code>. All source rankings are historical category rankings, not current approval, admission availability, fees, placement outcomes or independent full-profile verification.</p>
            </SectionCard>
            {report ? (
                <>
                    <SectionCard title="Catalogue identity reconciliation" icon="ShieldCheck" description="Current bounded all-status identity snapshot. Deleted and unpublished records are included so the importer never mistakes them for missing. Counts reflect this cohort only; the snapshot may change.">
                        <nav aria-label="Filter reviewed rows" className="grid gap-2 sm:grid-cols-4">
                            {[
                                { key: 'all', label: 'Source rows', value: cohort.institutions.length },
                                { key: 'existing', label: 'Existing identity', value: report.counts.existing },
                                { key: 'missing', label: 'No identity found', value: report.counts.missing },
                                { key: 'conflict', label: 'Conflict to reconcile', value: report.counts.conflict },
                            ].map(item => <Link key={item.key} href={'/admin/catalogue-quality/imports?cohort=' + cohort.key + '&filter=' + item.key} aria-current={status === item.key ? 'page' : undefined} className={'rounded-xl border p-3 focus-visible:outline-2 focus-visible:outline-navy-600 ' + (status === item.key ? 'border-navy-400 bg-navy-50' : 'border-line bg-white hover:border-navy-300')}>
                                <span className="block text-xs font-semibold text-ink-soft">{item.label}</span>
                                <span className="mt-1 block text-2xl font-extrabold tabular-nums text-navy-800">{fmt(item.value)}</span>
                            </Link>)}
                        </nav>
                        <p className="mt-3 text-xs leading-relaxed text-ink-soft">Identity comparisons use the importer&apos;s expected slug, exact case-folded name + city, or recorded NIRF token. The review also checks deterministic IDs and related ranking rows. “No identity found” is not authorization to insert: state, city, category, full snapshot and transaction checks still belong to the importer.</p>
                    </SectionCard>
                    <ul className="grid gap-3 lg:grid-cols-2">
                        {displayed.map(row => <ReviewRow key={row.source.sourceId} row={row} />)}
                    </ul>
                    {!displayed.length ? <p className="rounded-xl border border-line bg-white p-4 text-sm text-ink-soft">No source rows match this review filter.</p> : null}
                </>
            ) : (
                <SectionCard title="Database comparison unavailable" icon="Info">
                    <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">The database read failed, timed out or exceeded its identity-snapshot limit. Existing, missing and conflict counts are not reported. The cohort counts above are static source-file rows only.</p>
                    <details className="mt-3">
                        <summary className="cursor-pointer text-sm font-bold text-navy-700">Inspect repository source rows without a database comparison</summary>
                        <ul className="mt-2 divide-y divide-line">
                            {cohort.institutions.map(row => <li key={row.sourceId} className="py-2"><p className="text-sm font-semibold">{row.name} · {row.sourceId}</p><SourceLink value={row.rankingSource}>Official NIRF table</SourceLink></li>)}
                        </ul>
                    </details>
                </SectionCard>
            )}
            <SectionCard title="Controlled operator workflow" icon="BookOpenCheck">
                <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink">
                    <li>Review source documents and reconcile conflicting or archived identities in the existing CMS. Never replace unknown values or run seed commands on the live catalogue.</li>
                    <li>In an authorized checkout, validate the exact fixed manifest without any database connection:
                        <code className="mt-2 block break-all rounded-lg bg-page p-3 text-xs">node scripts/import-verified-colleges.mjs --file={cohort.file} --validate-only</code>
                    </li>
                    <li>After separate authorization and approved environment setup, an operator can run the importer dry run (replace the placeholder with the approved database identifier):
                        <code className="mt-2 block break-all rounded-lg bg-page p-3 text-xs">node scripts/import-verified-colleges.mjs --file={cohort.file} --database=APPROVED_DATABASE</code>
                    </li>
                    <li>Review the actual dry-run digest, plan and backup requirements in <code>docs/verified-catalog.md</code>. No apply or credential handling is available in this page. A changed snapshot must be reviewed again.</li>
                </ol>
                <Link href="/admin/colleges" className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-line px-3 text-sm font-bold text-navy-700">College editor <Icon name="ChevronRight" /></Link>
                <Link href="/admin/rankings" className="ml-2 mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Ranking editor <Icon name="ChevronRight" /></Link>
            </SectionCard>
        </div>
    );
}
