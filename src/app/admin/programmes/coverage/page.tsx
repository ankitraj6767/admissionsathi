import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { requirePermissionPage } from '@/lib/auth/session';
import { canAll } from '@/lib/auth/rbac';
import { safeCatalogueEvidenceUrl } from '@/lib/catalogue-quality';
import { PROGRAMME_MANIFESTS, evidenceCounts, programmeManifestKey, feeManifestKey, type ProgrammeRow, type FeeRow, type EvidenceState, type ManifestProgramme } from '@/lib/admin/programme-manifest-coverage';
import { getProgrammeManifestCoverage } from '@/services/admin/programme-manifest-coverage.service';
import {
    PROGRAMME_COVERAGE_ROUTE, PROGRAMME_COVERAGE_COHORTS, programmeCoverageHref,
    parseProgrammeCoverageQuery, completeProgrammeCoverageReport, selectProgrammeCoveragePage,
} from '@/lib/admin/programme-manifest-pagination';
import type { ProgrammeFeeSchedule } from '@/lib/programme-fee-evidence';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Programme and fee manifest coverage' };
const labels: Record<EvidenceState, string> = { stored_exact: 'Exact stored evidence', source_only: 'Source-only fallback', protected: 'Existing / protected', missing: 'Missing exact record', conflict: 'Conflict to review' };
const fmt = (value: number) => value.toLocaleString('en-IN');
const action = 'inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-500';
function SourceLink({ href, label }: { href: string; label: string }) {
    const url = safeCatalogueEvidenceUrl(href);
    return url ? <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center text-xs font-bold text-navy-700 underline focus-visible:outline-2 focus-visible:outline-navy-600">{label}</a> : <span className="text-xs text-ink-soft">Source link unavailable</span>;
}
function StateBadge({ state }: { state?: EvidenceState }) {
    return <Badge tone={state === 'stored_exact' ? 'green' : state === 'source_only' ? 'blue' : state === 'conflict' ? 'red' : state ? 'amber' : 'neutral'}>{state ? labels[state] : 'Source file only'}</Badge>;
}
function ProgrammeSource({ source, row }: { source: ManifestProgramme; row?: ProgrammeRow }) {
    return <li className="space-y-2 rounded-xl border border-line bg-white p-3">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="break-words font-bold text-navy-800">{source.programme.programmeName}</h3><p className="text-xs text-ink-soft">{source.institutionName} · {source.city}</p></div><StateBadge state={row?.state} /></div>
        <p className="text-sm text-ink">{source.programme.level} · {source.programme.durationLabel} · Source checked {source.programme.retrievedOn}</p>
        <p className="text-xs text-ink-soft">{source.mapping ? 'Reviewed canonical mapping: ' + source.mapping.slug : 'Reference-only or no approved canonical mapping'}</p>
        <div className="flex flex-wrap gap-x-3"><SourceLink href={source.programme.programmeSourceUrl} label="Programme source" /><SourceLink href={source.programme.admissionsUrl} label="Admissions source" /></div>
        {row ? <p className="text-xs leading-relaxed text-ink-soft">{row.reason}</p> : null}
        <div className="flex flex-wrap gap-x-3">
            {row?.collegeId ? <Link href={'/admin/colleges/' + row.collegeId} className="inline-flex min-h-9 items-center text-xs font-bold text-navy-700 underline">Open institution record</Link> : null}
            {row?.relationId ? <Link href={'/admin/programmes/' + row.relationId} className="inline-flex min-h-9 items-center text-xs font-bold text-navy-700 underline">Open programme evidence</Link> : null}
        </div>
    </li>;
}
function FeeSource({ source, row }: { source: ProgrammeFeeSchedule; row?: FeeRow }) {
    return <li className="space-y-2 rounded-xl border border-line bg-white p-3">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="break-words font-bold text-navy-800">{source.programmeName}</h3><p className="text-xs text-ink-soft">{source.institutionName} · {source.campus ?? source.city}</p></div><StateBadge state={row?.state} /></div>
        <p className="text-sm text-ink">Academic cycle {source.academicCycle} · {fmt(source.fees.length)} exact published fee facts in this schedule{source.historical ? ' · Historical' : ''}{source.fees.some(fact => fact.provisional) ? ' · Contains provisional items' : ''}</p>
        <p className="text-xs text-ink-soft">Retrieved {source.retrievedOn} · {source.sourceSection}. This is not a total cost or current fee quote.</p>
        <SourceLink href={source.sourceUrl} label="Official fee schedule" />
        {row ? <p className="text-xs leading-relaxed text-ink-soft">{row.reason}</p> : null}
        {row?.relationId ? <Link href={'/admin/programmes/' + row.relationId} className="inline-flex min-h-9 items-center text-xs font-bold text-navy-700 underline">Open programme evidence</Link> : null}
    </li>;
}
function Totals({ rows }: { rows: { state: EvidenceState }[] }) {
    const counts = evidenceCounts(rows);
    return <div className="mb-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-5">{Object.entries(labels).map(([key, label]) => <div key={key} className="rounded-xl border border-line p-3"><p className="text-xs font-bold text-ink-soft">{label}</p><p className="mt-1 text-xl font-extrabold text-navy-800">{fmt(counts[key as EvidenceState])}</p></div>)}</div>;
}
export default async function ProgrammeCoveragePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const actor = await requirePermissionPage('college.read');
    if (!canAll(actor, ['college.update', 'course.read'])) redirect('/403');
    const query = parseProgrammeCoverageQuery(await searchParams);
    const manifests = PROGRAMME_MANIFESTS;
    const report = query.check && manifests ? completeProgrammeCoverageReport(await getProgrammeManifestCoverage(actor)) : null;
    const page = selectProgrammeCoveragePage(query, report);
    return <div className="mx-auto max-w-[1500px] space-y-4">
        <AdminPageHeader title="Programme and fee manifest coverage" icon="BookOpenCheck" description="Inspect the exact distinction between reviewed repository evidence, active database relations and safe public source-only fallbacks." breadcrumbs={[{ label: 'Programme evidence', href: '/admin/programmes' }, { label: 'Manifest coverage' }]} />
        <SectionCard title="Staged evidence is not the deployed catalogue" icon="Info">
            <p className="text-sm leading-relaxed text-ink">Exact stored programme coverage checks the active college/course relation, reviewed canonical mapping and source provenance; source-only fallback is eligible only under the existing public guard when no stored relation of any status or denormalized course link exists. Fee fallback requires an exact active relation and an absent fee field. A present fee field, including empty or invalid evidence, suppresses fallback. Existing editor changes are protected; no overwrite or guessed value is offered.</p>
            <p className="mt-2 text-sm leading-relaxed text-ink">This is a bounded optional database comparison, not an importer dry run, source re-verification or admission/fee guarantee. Immutable static pages need a fresh authorized build after changes before displayed public content can update. This screen never checks or triggers deployment.</p>
            <form method="get" action={PROGRAMME_COVERAGE_ROUTE} className="mt-3 flex flex-wrap gap-2">
                {query.view === 'fees' ? <input type="hidden" name="view" value="fees" /> : query.cohort ? <input type="hidden" name="cohort" value={query.cohort.key} /> : null}
                {query.page > 1 ? <input type="hidden" name="page" value={query.page} /> : null}
                <button type="submit" name="check" value="1" className="min-h-11 rounded-lg bg-navy-700 px-4 text-sm font-bold text-white">Compare reviewed evidence with database</button>
                {query.check ? <Link href={programmeCoverageHref(query.view, query.cohort?.key, query.page)} className={action}>Close database comparison</Link> : null}<Link href="/admin/programmes" className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-bold text-navy-700">Open existing evidence editor</Link><Link href="/admin/programmes/coverage/nmc-pg" className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-bold text-navy-700">NMC PG reference draft review</Link></form>
        </SectionCard>
        {!manifests ? <SectionCard title="Reviewed source validation unavailable" icon="Info"><p className="text-sm text-ink-soft">Manifest validation did not complete. No static or database coverage counts are inferred.</p></SectionCard> : <>
            {!report ? <p className="rounded-xl border border-line bg-white p-4 text-sm text-ink-soft">{query.check ? 'Database comparison unavailable, incomplete or oversized. No stored/missing/conflict counts are reported.' : 'Repository source-file view only; no database comparison was run.'}</p> : null}
            <SectionCard title={fmt(manifests.programmes.length) + ' reviewed programme source entries'} icon="GraduationCap">
                <p className="mb-3 text-xs text-ink-soft">Static count includes importer-reviewed cohorts and separately curated source-only references. It is not a count of live database relations. Comparison totals include all programme source rows, not just the visible cohort.</p>
                {report ? <Totals rows={[...report.programmes.values()]} /> : null}
                <nav aria-label="Reviewed programme cohorts" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{PROGRAMME_COVERAGE_COHORTS.map(cohort => {
                    const selected = query.view === 'programmes' && query.cohort?.key === cohort.key;
                    const counts = report ? evidenceCounts(cohort.rows.map(source => report.programmes.get(programmeManifestKey(source))!)) : null;
                    return <Link key={cohort.key} href={programmeCoverageHref('programmes', cohort.key, 1, query.check)}
                        aria-current={selected ? 'page' : undefined}
                        className={'min-w-0 rounded-xl border px-3 py-3 text-left focus-visible:outline-2 focus-visible:outline-navy-500 ' + (selected ? 'border-navy-500 bg-navy-50 text-navy-900' : 'border-line bg-white text-navy-800 hover:bg-page')}>
                        <span className="block text-sm font-bold">{cohort.label} · {fmt(cohort.rows.length)} source entries</span>
                        {counts ? <span className="mt-1 block text-xs text-ink-soft">{Object.entries(labels).map(([key, label]) => `${label}: ${fmt(counts[key as EvidenceState])}`).join(' · ')}</span> : null}
                    </Link>;
                })}</nav>
            </SectionCard>
            <SectionCard title={fmt(manifests.fees.length) + ' reviewed fee schedules'} icon="Wallet">
                <p className="mb-3 text-xs text-ink-soft">Static reviewed schedule count, across separate academic cycles/campuses. Fee facts are never annualised, added into cost totals, or treated as current fees by this view. Comparison totals include all reviewed fee schedules.</p>
                {report ? <Totals rows={[...report.fees.values()]} /> : null}
                <Link href={programmeCoverageHref('fees', undefined, 1, query.check)} aria-current={query.view === 'fees' ? 'page' : undefined}
                    className={action + (query.view === 'fees' ? ' bg-navy-50 border-navy-500' : '')}>Inspect reviewed fee schedules</Link>
            </SectionCard>
            <SectionCard title={query.view === 'fees' ? 'Inspect reviewed fee schedules' : query.cohort?.label ?? 'Inspect programme references'} icon={query.view === 'fees' ? 'Wallet' : 'GraduationCap'}>
                <p className="mb-3 text-sm text-ink-soft">Showing {fmt(page.start)}–{fmt(page.end)} of {fmt(query.total)} {query.view === 'fees' ? 'fee schedules' : 'programme source rows in this cohort'}. Comparison totals above always cover all source rows and all fee schedules.</p>
                {query.view === 'fees'
                    ? <ul aria-label="Reviewed fee schedule rows" className="grid gap-3 lg:grid-cols-2">{page.fees.map(({ source, row }) => <FeeSource key={feeManifestKey(source)} source={source} row={row} />)}</ul>
                    : <ul aria-label="Reviewed programme source rows" className="grid gap-3 lg:grid-cols-2">{page.programmes.map(({ source, row }) => <ProgrammeSource key={programmeManifestKey(source)} source={source} row={row} />)}</ul>}
                {query.totalPages > 1 ? <nav aria-label="Coverage row pages" className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    {query.page > 1 ? <Link href={programmeCoverageHref(query.view, query.cohort?.key, query.page - 1, query.check)} className={action}>Previous page</Link> : <span aria-disabled="true" className="text-xs text-ink-soft">Previous page</span>}
                    <span className="text-sm font-semibold text-ink">Page {fmt(query.page)} of {fmt(query.totalPages)}</span>
                    {query.page < query.totalPages ? <Link href={programmeCoverageHref(query.view, query.cohort?.key, query.page + 1, query.check)} className={action}>Next page</Link> : <span aria-disabled="true" className="text-xs text-ink-soft">Next page</span>}
                </nav> : null}
            </SectionCard>
        </>}
    </div>;
}
