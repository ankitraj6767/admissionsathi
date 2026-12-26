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
import type { ProgrammeFeeSchedule } from '@/lib/programme-fee-evidence';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Programme and fee manifest coverage' };
const labels: Record<EvidenceState, string> = { stored_exact: 'Exact stored evidence', source_only: 'Source-only fallback', protected: 'Existing / protected', missing: 'Missing exact record', conflict: 'Conflict to review' };
const fmt = (value: number) => value.toLocaleString('en-IN');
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
    const checked = (await searchParams).check === '1';
    const manifests = PROGRAMME_MANIFESTS;
    const report = checked && manifests ? await getProgrammeManifestCoverage(actor) : null;
    return <div className="mx-auto max-w-[1500px] space-y-4">
        <AdminPageHeader title="Programme and fee manifest coverage" icon="BookOpenCheck" description="Inspect the exact distinction between reviewed repository evidence, active database relations and safe public source-only fallbacks." breadcrumbs={[{ label: 'Programme evidence', href: '/admin/programmes' }, { label: 'Manifest coverage' }]} />
        <SectionCard title="Staged evidence is not the deployed catalogue" icon="Info">
            <p className="text-sm leading-relaxed text-ink">Exact stored programme coverage checks the active college/course relation, reviewed canonical mapping and source provenance; source-only fallback is eligible only under the existing public guard when no stored relation of any status or denormalized course link exists. Fee fallback requires an exact active relation and an absent fee field. A present fee field, including empty or invalid evidence, suppresses fallback. Existing editor changes are protected; no overwrite or guessed value is offered.</p>
            <p className="mt-2 text-sm leading-relaxed text-ink">This is a bounded optional database comparison, not an importer dry run, source re-verification or admission/fee guarantee. Immutable static pages need a fresh authorized build after changes before displayed public content can update. This screen never checks or triggers deployment.</p>
            <form method="get" action="/admin/programmes/coverage" className="mt-3 flex flex-wrap gap-2"><button type="submit" name="check" value="1" className="min-h-11 rounded-lg bg-navy-700 px-4 text-sm font-bold text-white">Compare reviewed evidence with database</button><Link href="/admin/programmes" className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-bold text-navy-700">Open existing evidence editor</Link><Link href="/admin/programmes/coverage/nmc-pg" className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-bold text-navy-700">NMC PG reference draft review</Link></form>
        </SectionCard>
        {!manifests ? <SectionCard title="Reviewed source validation unavailable" icon="Info"><p className="text-sm text-ink-soft">Manifest validation did not complete. No static or database coverage counts are inferred.</p></SectionCard> : <>
            {!report ? <p className="rounded-xl border border-line bg-white p-4 text-sm text-ink-soft">{checked ? 'Database comparison unavailable, incomplete or oversized. No stored/missing/conflict counts are reported.' : 'Repository source-file view only; no database comparison was run.'}</p> : null}
            <SectionCard title={fmt(manifests.programmes.length) + ' reviewed programme source entries'} icon="GraduationCap">
                <p className="mb-3 text-xs text-ink-soft">Static count includes importer-reviewed cohorts and separately curated source-only references. It is not a count of live database relations.</p>
                {report ? <Totals rows={report.programmes} /> : null}
                <div className="space-y-3">{['1', '2', '3', 'underserved', 'rank-neutral', 'nongovernment'].map(cohort => {
                    const sources = manifests.programmes.filter(row => row.cohort === cohort);
                    return <details key={cohort} className="rounded-xl border border-line bg-page px-3"><summary className="cursor-pointer py-4 font-bold text-navy-800">{cohort === 'underserved' ? 'Underserved source-reference cohort' : cohort === 'rank-neutral' ? 'Rank-neutral source-reference cohorts' : cohort === 'nongovernment' ? 'Private/deemed source-reference cohort' : 'Reviewed programme cohort ' + cohort} · {fmt(sources.length)} source entries</summary><ul className="grid gap-3 pb-3 lg:grid-cols-2">
                        {sources.map(source => <ProgrammeSource key={programmeManifestKey(source)} source={source} row={report?.programmes.find(row => programmeManifestKey(row.source) === programmeManifestKey(source))} />)}
                    </ul></details>;
                })}</div>
            </SectionCard>
            <SectionCard title={fmt(manifests.fees.length) + ' reviewed fee schedules'} icon="Wallet">
                <p className="mb-3 text-xs text-ink-soft">Static reviewed schedule count, across separate academic cycles/campuses. Fee facts are never annualised, added into cost totals, or treated as current fees by this view.</p>
                {report ? <Totals rows={report.fees} /> : null}
                <details className="rounded-xl border border-line bg-page px-3"><summary className="cursor-pointer py-4 font-bold text-navy-800">Inspect reviewed fee schedules</summary><ul className="grid gap-3 pb-3 lg:grid-cols-2">{manifests.fees.map(source => <FeeSource key={feeManifestKey(source)} source={source} row={report?.fees.find(row => feeManifestKey(row.source) === feeManifestKey(source))} />)}</ul></details>
            </SectionCard>
        </>}
    </div>;
}
