import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminContentLoading } from '@/components/admin/admin-content-loading';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { requirePermissionPage } from '@/lib/auth/session';
import { can } from '@/lib/auth/rbac';
import { safeCatalogueEvidenceUrl } from '@/lib/catalogue-quality';
import {
    EXAM_SOURCE_COHORTS, EXAM_SOURCE_SUMMARY, EXAM_SOURCE_REVIEW_ROUTE,
    examSourceReviewHref, parseExamSourceReviewQuery, selectExamSourceReviewPage, type ExamSourceState, type ExamSourceQuery, type ExamSourceReviewReport,
} from '@/lib/admin/exam-source-review';
import { getExamSourceReview } from '@/services/admin/exam-source-review.service';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Official exam source review' };

const stateMeta = {
    exact: { label: 'Canonical fields match', tone: 'green' },
    review: { label: 'Canonical review needed', tone: 'amber' },
    collision: { label: 'Protected collision', tone: 'red' },
    missing: { label: 'No identity found', tone: 'neutral' },
} as const;
const fmt = (value: number) => value.toLocaleString('en-IN');
// The tracked legacy writer only supports cohorts 1–20. Newer manifests
// remain source-only; never render fictitious operator commands for them.
const legacyCohorts=EXAM_SOURCE_COHORTS.filter(cohort=>cohort.cohort<=20);
const sourceOnlyCohorts=EXAM_SOURCE_COHORTS.filter(cohort=>cohort.cohort>20);
const actionClass = 'inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-3 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-500';

function Count({ label, value }: { label: string; value: number }) {
    return <div className="rounded-xl border border-line bg-white p-3">
        <dt className="text-xs font-semibold text-ink-soft">{label}</dt>
        <dd className="mt-1 text-xl font-extrabold tabular-nums text-navy-800">{fmt(value)}</dd>
    </div>;
}
function SourceLink({ href, children }: { href: string; children: React.ReactNode }) {
    const safe = safeCatalogueEvidenceUrl(href);
    return safe ? <a href={safe} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center break-all text-xs font-bold text-navy-700 underline">{children} ↗</a>
        : <span className="text-xs text-ink-soft">Link not available</span>;
}

export default async function OfficialExamSourceReview({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const actor = await requirePermissionPage('exam.read');
    const canManage=can(actor,'exam.manage');
    const query = parseExamSourceReviewQuery(await searchParams);
    // Only the explicit check starts a database read; the source snapshot and
    // page header can stream immediately after live authorization.
    const reportPromise = query.check ? getExamSourceReview(actor) : Promise.resolve(null);
    return <div className="mx-auto max-w-[1500px] space-y-4">
        <AdminPageHeader title="Official exam source review" icon="BookOpenCheck"
            description="Review source-backed exam identities, current catalogue coverage and protected identity conflicts. This workspace cannot publish, modify, or import records."
            breadcrumbs={[{ label: 'Exams', href: '/admin/exams' }, { label: 'Official source review' }]} />
        {canManage?<div><Link href="/admin/exams/source-review/pilot" className={actionClass}>Review exact 13-identity draft pilot</Link></div>:null}
        <SectionCard title="Packaged reviewed source records" icon="BookOpenCheck">
            <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                <Count label="Distinct reviewed exam identities" value={EXAM_SOURCE_SUMMARY.identities} />
                <Count label="Issuer date milestones (not exams)" value={EXAM_SOURCE_SUMMARY.calendarMilestones} />
                <Count label="Course link candidates (not stored links)" value={EXAM_SOURCE_SUMMARY.courseCandidates} />
                <Count label="Contextual institution references" value={EXAM_SOURCE_SUMMARY.institutionReferences} />
            </dl>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">These are {EXAM_SOURCE_COHORTS.length} repository-pinned source cohorts, not a live canonical Exam count or proof of complete national coverage. Older editions are historical and do not establish future recurrence, admission eligibility or current registration. Unreported fees, seats, results and dates are not inferred.</p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {EXAM_SOURCE_COHORTS.map(cohort => <li key={cohort.cohort} className="rounded-xl border border-line bg-page p-3">
                    <p className="text-sm font-extrabold text-navy-900">Cohort {cohort.cohort} · {fmt(cohort.identities)} exam identities</p>
                    <p className="mt-1 text-xs text-ink-soft">Reviewed {cohort.reviewedOn} · {fmt(cohort.calendarMilestones)} date milestones</p>
                </li>)}
            </ul>
        </SectionCard>

        <Suspense fallback={<AdminContentLoading label={query.check ? 'Checking current exam catalogue' : 'Loading reviewed exam source rows'} />}>
            <ReviewContents query={query} reportPromise={reportPromise} />
        </Suspense>

        <SectionCard title="Legacy operator-only source previews" icon="ShieldCheck">
            <p className="text-sm leading-relaxed text-ink-soft">The legacy writer supports only cohorts 1–20 ({fmt(legacyCohorts.reduce((n,c)=>n+c.identities,0))} source identities). The other {sourceOnlyCohorts.length} cohorts ({fmt(sourceOnlyCohorts.reduce((n,c)=>n+c.identities,0))} source identities) remain source-only; use the reviewed offline identity readiness process, not the legacy writer. These legacy commands validate source files or perform a read-only preview; they are not the reviewed identity-draft intake workflow, apply instructions or approval to publish.</p>
            {canManage?<><p className="mt-2 text-xs text-ink-soft">Use the intended database and inject its connection URI securely in the environment, never in a URL, command argument or GitHub file. Run only approved read-only previews serially.</p><div className="mt-3 grid gap-3 lg:grid-cols-2">
                {legacyCohorts.map(cohort => <div key={cohort.cohort} className="min-w-0 rounded-xl bg-page p-3 text-xs text-ink">
                    <p className="font-extrabold">Cohort {cohort.cohort}</p>
                    <code className="mt-1 block break-all">{`node scripts/import-verified-exam-identities.mjs --offline --cohort ${cohort.cohort}`}</code>
                    <code className="mt-2 block break-all">{`node scripts/import-verified-exam-identities.mjs --database admissionssathi --cohort ${cohort.cohort}`}</code>
                </div>)}
            </div></>:<p className="mt-2 text-sm text-ink-soft">Operator preview commands require exam.manage permission.</p>}
            <div className="mt-3 flex flex-wrap gap-2"><Link href="/admin/exams" className={actionClass}>Existing exam catalogue</Link><Link href="/admin/exam-dates" className={actionClass}>Existing exam dates</Link></div>
        </SectionCard>
    </div>;
}

async function ReviewContents({ query, reportPromise }: { query: ExamSourceQuery; reportPromise: Promise<ExamSourceReviewReport | null> }) {
    const report = await reportPromise;
    const page = selectExamSourceReviewPage(query, report);
    return <>
        <SectionCard title="Optional current database comparison" icon="Database">
            <p className="text-sm leading-relaxed text-ink-soft">A check reads bounded exam identity fields from all statuses, including deleted and archived records, plus deterministic source date associations. No student, account or CRM data is read. An existing canonical match is not proof that all source facts, dates or course links have been imported. Counts cover all source cohorts and the full bounded catalogue snapshot, regardless of the current display filters; they are separate and must not be added.</p>
            <form method="get" action={EXAM_SOURCE_REVIEW_ROUTE} className="mt-3 flex flex-wrap items-center gap-2">
                {query.cohort && <input type="hidden" name="cohort" value={query.cohort} />}
                {query.q && <input type="hidden" name="q" value={query.q} />}
                <button type="submit" name="check" value="1" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Check current catalogue</button>
                {query.check && <Link href={examSourceReviewHref({ ...query, check: false, state: 'all' }, 1)} className={actionClass}>Close live comparison</Link>}
            </form>
            {report ? <>
                <dl className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    <Count label="Stored exam documents (all statuses)" value={report.stored} />
                    <Count label="Published, not deleted" value={report.published} />
                    {(Object.keys(stateMeta) as ExamSourceState[]).map(state => <Count key={state} label={stateMeta[state].label + ' · source rows'} value={report.counts[state]} />)}
                </dl>
                <p className="mt-3 text-xs leading-relaxed text-ink-soft">Exact normalized slug, name, short name, reviewed aliases, prior slug history and deterministic IDs are checked using the importer&apos;s matching vocabulary. A missing match is not permission to write: the operator preview must independently recheck the complete source and course-link relationships.</p>
            </> : <p role="status" className="mt-4 rounded-xl border border-line bg-page p-3 text-sm text-ink-soft">
                {query.check ? 'Database comparison unavailable or incomplete. No stored, published, matching or missing count has been inferred.' : 'Database not checked. All counts above are static source-file rows.'}
            </p>}
        </SectionCard>

        <SectionCard title="Browse reviewed exam identities" icon="Search">
            <form method="get" action={EXAM_SOURCE_REVIEW_ROUTE} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {query.check && <input type="hidden" name="check" value="1" />}
                <label className="text-xs font-semibold text-ink-soft">Source cohort
                    <select name="cohort" defaultValue={query.cohort ?? ''} className="mt-1 min-h-11 w-full rounded-lg border border-line bg-white px-2 text-sm text-ink">
                        <option value="">All cohorts</option>{EXAM_SOURCE_COHORTS.map(cohort => <option key={cohort.cohort} value={cohort.cohort}>Cohort {cohort.cohort}</option>)}
                    </select>
                </label>
                <label className="text-xs font-semibold text-ink-soft">Exam name or issuer
                    <input name="q" defaultValue={query.q} maxLength={80} placeholder="Search reviewed sources" className="mt-1 min-h-11 w-full rounded-lg border border-line px-2 text-sm text-ink" />
                </label>
                {report && <label className="text-xs font-semibold text-ink-soft">Comparison state
                    <select name="state" defaultValue={query.state} className="mt-1 min-h-11 w-full rounded-lg border border-line bg-white px-2 text-sm text-ink">
                        <option value="all">All states</option>{(Object.keys(stateMeta) as ExamSourceState[]).map(state => <option key={state} value={state}>{stateMeta[state].label}</option>)}
                    </select>
                </label>}
                <button type="submit" className="min-h-11 self-end rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply filters</button>
            </form>
            <p role="status" className="mt-3 text-sm font-semibold text-ink-soft">{fmt(page.total)} source identities · Page {page.page} of {page.pages}</p>
            <ul className="mt-3 grid gap-3 lg:grid-cols-2">
                {page.items.map(({ source, comparison }) => <li key={source.slug} className="min-w-0 rounded-xl border border-line bg-white p-3">
                    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-ink-soft">Cohort {source.cohort} · {source.examYear} edition</p>
                        {comparison ? <Badge tone={stateMeta[comparison.state].tone}>{stateMeta[comparison.state].label}</Badge> : <Badge tone="neutral">Source reference only</Badge>}
                    </div>
                    <h3 className="mt-1 break-words text-base font-extrabold text-navy-900">{source.name}</h3>
                    <p className="mt-1 break-words text-xs text-ink-soft">{source.conductingBody} · {source.level} · {source.category}</p>
                    <p className="mt-2 text-xs text-ink-soft">{fmt(source.calendarMilestones)} issuer date milestones · {fmt(source.courseCandidates)} course candidates · {fmt(source.institutionReferences)} institution references</p>
                    <div className="flex flex-wrap gap-x-4"><SourceLink href={source.identitySource}>Official identity evidence</SourceLink><SourceLink href={source.officialWebsite}>Issuer portal</SourceLink></div>
                    {comparison && <div className="border-t border-line pt-2 text-xs text-ink-soft">
                        <ul className="list-disc space-y-1 pl-4">{comparison.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
                        {comparison.matched.length > 0 && <div className="mt-2 flex flex-wrap gap-2">
                            {comparison.matched.map((item, index) => item.deleted
                                ? <span key={'deleted-' + index}>Protected deleted record {index + 1} (not editable here)</span>
                                : item.id ? <Link key={item.id} href={'/admin/exams/' + item.id} className={actionClass}>Inspect {item.canonical ? 'canonical' : 'matched'} record {index + 1} ({item.status})</Link>
                                    : <span key={'unknown-' + index}>Matched record with unavailable identifier</span>)}
                        </div>}
                    </div>}
                </li>)}
            </ul>
            {!page.items.length && <p className="mt-3 rounded-xl bg-page p-4 text-sm text-ink-soft">No source identities match these filters.</p>}
            {page.pages > 1 && <nav aria-label="Exam source pages" className="mt-4 flex items-center justify-between gap-3">
                {page.page > 1 ? <Link href={examSourceReviewHref(query, page.page - 1)} className={actionClass} rel="prev">Previous</Link> : <span />}
                <span className="text-sm text-ink-soft">Page {page.page} of {page.pages}</span>
                {page.page < page.pages ? <Link href={examSourceReviewHref(query, page.page + 1)} className={actionClass} rel="next">Next</Link> : <span />}
            </nav>}
        </SectionCard>

    </>;
}
