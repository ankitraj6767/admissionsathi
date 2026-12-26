import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { AdminContentLoading } from '@/components/admin/admin-content-loading';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { requirePermissionPage } from '@/lib/auth/session';
import { canAll } from '@/lib/auth/rbac';
import { NMC_PG_ROUTE, NMC_PG_SOURCE } from '@/lib/nmc-pg-source';
import {
    NMC_REVIEW_ROUTE, NMC_REVIEW_PROFILES, NMC_REVIEW_SOURCE_ROWS, NMC_REVIEW_DATE, NMC_DRY_RUN_COMMAND,
    parseNmcReviewQuery, nmcReviewHref, type NmcReviewReport,
} from '@/lib/admin/nmc-pg-reference-review';
import { getNmcReferenceReview } from '@/services/admin/nmc-pg-reference-review.service';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'NMC PG reference draft review', robots: { index: false, follow: false } };
const states = {
    exact: { label: 'Exact stored draft', tone: 'green' },
    missing: { label: 'No stored draft found', tone: 'neutral' },
    conflict: { label: 'Stored draft differs', tone: 'red' },
    blocked: { label: 'Institution identity blocked', tone: 'amber' },
} as const;
const anchors = { matched: 'Exact published identity matched', missing: 'Exact institutional identity missing',
    ambiguous: 'Ambiguous institutional identity', fingerprint: 'Published source fingerprint differs' };
const action = 'inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-500';

function Count({ label, value }: { label: string; value: number }) {
    return <div className="rounded-xl border border-line bg-white p-3"><dt className="text-xs font-semibold text-ink-soft">{label}</dt><dd className="mt-1 text-xl font-extrabold tabular-nums text-navy-800">{value.toLocaleString('en-IN')}</dd></div>;
}
export default async function NmcReferenceReviewPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const actor = await requirePermissionPage('college.read');
    if (!canAll(actor, ['college.update', 'course.read'])) redirect('/403');
    const query = parseNmcReviewQuery(await searchParams);
    const report = query.check ? getNmcReferenceReview(actor) : Promise.resolve(null);
    return <div className="mx-auto max-w-[1500px] space-y-4">
        <AdminPageHeader title="NMC postgraduate reference draft review" icon="BookOpenCheck"
            description="Review pinned regulator programme references and current draft identity coverage, without changing any admission or catalogue record."
            breadcrumbs={[{ label: 'Programme evidence', href: '/admin/programmes' }, { label: 'Manifest coverage', href: '/admin/programmes/coverage' }, { label: 'NMC PG drafts' }]} />
        <SectionCard title="Reviewed source scope" icon="GraduationCap">
            <dl className="grid gap-2 sm:grid-cols-2"><Count label="Reviewed institutional profiles" value={NMC_REVIEW_PROFILES.length} /><Count label="Reviewed source reference rows" value={NMC_REVIEW_SOURCE_ROWS} /></dl>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">Only these five exact canonical identity crosswalks belong to the dedicated draft importer. NMC source edition {NMC_REVIEW_DATE}, academic cycle 2026–27. Regulator-approved intake is a dated snapshot, not available seats, live admissions, fee or duration evidence. These rows are not canonical courses or public programme relations.</p>
            <div className="mt-3 flex flex-wrap gap-2"><a className={action} href={NMC_PG_SOURCE} target="_blank" rel="noopener noreferrer">Official NMC source PDF ↗</a><Link href={NMC_PG_ROUTE} className={action}>Separate public source explorer</Link></div>
        </SectionCard>
        <SectionCard title="Optional current draft comparison" icon="Database">
            <p className="text-sm leading-relaxed text-ink-soft">This check reads bounded institution identity fields across all statuses and draft documents only in the pinned source edition. It reports exact shape/anchor matches, missing references, and protected conflicts. No student or account records are read. The result is diagnostic, not a transactional importer dry run, approval, or publication state.</p>
            <form action={NMC_REVIEW_ROUTE} method="get" className="mt-3 flex flex-wrap gap-2">
                <input type="hidden" name="profile" value={query.profile.identity.code} />
                <button type="submit" name="check" value="1" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Check current drafts</button>
                {query.check ? <Link href={nmcReviewHref(query.profile)} className={action}>Close database comparison</Link> : null}
            </form>
        </SectionCard>
        <Suspense fallback={<AdminContentLoading label="Checking NMC draft references" />}>
            <ReviewResults query={query} reportPromise={report} />
        </Suspense>
        <SectionCard title="Operator-only dry-run command" icon="ShieldCheck">
            <p className="text-sm leading-relaxed text-ink-soft">The separate importer validates the complete pinned matrix, institutional crosswalks, current catalogue and all stored draft rows in its diagnostic snapshot. Use the intended database and inject its temporary connection URI securely in the operator environment. The command below defaults to a read-only transaction that aborts without writes. Review the actual digest, five matched profiles, 105 rows and zero conflicts there; this screen does not generate an approval digest or offer any apply/publish action.</p>
            <code className="mt-3 block break-all rounded-xl bg-page p-3 text-xs text-ink">{NMC_DRY_RUN_COMMAND}</code>
        </SectionCard>
    </div>;
}

async function ReviewResults({ query, reportPromise }: { query: ReturnType<typeof parseNmcReviewQuery>; reportPromise: Promise<NmcReviewReport | null> }) {
    const report = await reportPromise;
    const profile = query.profile;
    const checked = report?.profiles.find(value => value.code === profile.identity.code);
    const rowMap = new Map(checked?.rows.map(row => [row.serial, row]));
    return <>
        {report ? <SectionCard title="Current bounded database diagnostic" icon="Database">
            <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                <Count label="Stored documents in this source edition" value={report.storedEditionDocs} />
                <Count label="Exact current institutional anchors" value={report.matchedProfiles} />
                {(Object.keys(states) as (keyof typeof states)[]).map(state => <Count key={state} label={states[state].label + ' · reviewed rows'} value={report.counts[state]} />)}
                <Count label="Unexpected keys in this edition (protected)" value={report.unexpectedEditionDocs} />
            </dl>
        </SectionCard> : <p className="rounded-xl border border-line bg-white p-4 text-sm text-ink-soft">{query.check ? 'Database comparison unavailable, incomplete or oversized; no stored or missing counts inferred.' : 'Repository source-file view only. No database comparison was run.'}</p>}
        <SectionCard title="Inspect one exact source profile" icon="Building2">
            <nav aria-label="NMC source profiles" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{NMC_REVIEW_PROFILES.map(item => <Link key={item.identity.code} href={nmcReviewHref(item, query.check)}
                aria-current={item.identity.code === profile.identity.code ? 'page' : undefined} className={action + (item.identity.code === profile.identity.code ? ' bg-navy-50 border-navy-500' : '')}>
                {item.identity.name} · {item.rows.length} source rows
            </Link>)}</nav>
            <h3 className="mt-4 break-words text-base font-extrabold text-navy-800">{profile.sourceInstitution}</h3>
            <p className="mt-1 text-sm text-ink-soft">Official code {profile.identity.code} · {profile.identity.city}, {profile.identity.state}</p>
            {checked ? <div className="mt-2 flex flex-wrap items-center gap-3"><Badge tone={checked.anchor === 'matched' ? 'green' : 'amber'}>{anchors[checked.anchor]}</Badge>{checked.collegeId ? <Link href={'/admin/colleges/' + checked.collegeId} className={action}>Open matched institution record</Link> : null}</div> : null}
            <ul className="mt-4 grid gap-2 lg:grid-cols-2">{profile.rows.map(row => {
                const compared = rowMap.get(row.serial);
                return <li key={row.serial} className="rounded-xl border border-line bg-white p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2"><h4 className="break-words font-bold text-navy-800">{row.programme}</h4>
                        <Badge tone={compared ? states[compared.state].tone : 'neutral'}>{compared ? states[compared.state].label : 'Source file only'}</Badge></div>
                    <p className="mt-1 text-sm text-ink">{row.type} · regulator-approved intake snapshot: {row.seats}</p>
                    <p className="mt-1 text-xs text-ink-soft">Source serial {row.serial} · PDF page {row.page}</p>
                    {compared?.state === 'blocked' && compared.stored ? <p className="mt-2 text-xs font-semibold text-ink-soft">A draft key exists; exactness cannot be established until the current institution identity is reviewed.</p> : null}
                    {compared?.state === 'conflict' ? <p className="mt-2 text-xs font-semibold text-ink-soft">Exact stored shape differs. Preserve and review manually.</p> : null}
                </li>;
            })}</ul>
        </SectionCard>
    </>;
}
