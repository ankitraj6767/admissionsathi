'use client';
import { useState } from 'react';
import { SafeLink } from '@/components/shared/safe-link';
import { filterRankNeutralAdmissionNotices, formatRankNeutralAdmissionTiming, rankNeutralTimingLabel, type RankNeutralAdmissionNotice } from '@/lib/rank-neutral-admission-notices';

export function RankNeutralAdmissionNoticeDirectory({rows,reviewedOn,variant='regional',scopeTotal}:{rows:readonly (RankNeutralAdmissionNotice & {ownership?:'Private'|'Deemed'})[];reviewedOn?:string;variant?:'regional'|'nongovernment';scopeTotal?:number}){
    const privateNotices=variant==='nongovernment';
    const headingId=privateNotices?'nongovernment-admission-notices':'regional-admission-notices';
    const [query,setQuery]=useState('');
    const [state,setState]=useState('');
    const states=[...new Set(rows.map(r=>r.state))].sort();
    const results=filterRankNeutralAdmissionNotices(rows,query,state);
    return <section aria-labelledby={headingId} className="space-y-4">
        <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <h2 id={headingId} tabIndex={-1} className="scroll-mt-28 text-xl font-extrabold text-ink">{privateNotices?'Private and deemed institution notices: 2026–27 and 2027':'Regional institution notices: 2026–27 and 2027'}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{privateNotices?'Official programme and policy references from reviewed private and deemed university identities.':'Official notices from additional government-listed institutions.'} Historical schedules are useful for understanding process, not for predicting a future intake. No live application or seat status is verified.</p>
            {scopeTotal===undefined&&<div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-bold text-ink">{privateNotices?'Search private and deemed notices':'Search regional notices'}
                    <input type="search" maxLength={160} value={query} onChange={e=>setQuery(e.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm" placeholder="Institution, course, date"/>
                </label>
                <label className="text-xs font-bold text-ink">{privateNotices?'Private/deemed notice region':'State or union territory'}
                    <select value={state} onChange={e=>setState(e.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm"><option value="">All regions</option>{states.map(item=><option key={item}>{item}</option>)}</select>
                </label>
            </div>}
            <p role="status" aria-live={scopeTotal===undefined?"polite":"off"} className="mt-4 text-sm text-ink-soft">Showing {results.length} of {scopeTotal??rows.length} {privateNotices?'private/deemed notices':'regional notices'}</p>
        </div>
        {!results.length?<p className="rounded-xl border border-dashed border-line bg-white p-5 text-sm text-ink-soft">No matching reviewed references. Other institutional notices may exist.</p>:
        <ul className="grid gap-4 lg:grid-cols-2">{results.map(row=><li key={row.id} className="flex min-w-0 flex-col rounded-2xl border border-line bg-white p-5 shadow-card">
            <span className="w-fit rounded-full border border-line px-3 py-1 text-xs font-semibold text-navy-700">{row.cycle}</span>
            <h3 className="mt-3 break-words font-extrabold text-ink">{row.institutionName}</h3>
            <p className="text-xs text-ink-soft">{row.city}, {row.state}{'ownership' in row&&(row.ownership==='Private'||row.ownership==='Deemed')&&<> · {row.ownership==='Deemed'?'Deemed-to-be university':'Private university'}</>}</p>
            <p className="mt-2 text-xs font-medium text-ink-soft">Campus scope: {row.campusScope}</p>
            <p className="mt-2 text-sm font-bold text-navy-800">{row.programme}</p>
            <p className="mt-3 text-sm leading-relaxed text-ink">{row.summary}</p>
            {row.milestones.length?<dl className="mt-4 divide-y divide-line rounded-xl border border-line bg-muted/30 px-3 text-xs">
                {row.milestones.map(m=><div key={m.label} className="py-2.5"><dt className="font-semibold text-ink">{m.label}</dt>
                    <dd className="mt-1 text-ink-soft">{formatRankNeutralAdmissionTiming(m.timing)} · {privateNotices&&m.certainty==='tentative'&&reviewedOn&&(m.timing.precision==='month'?m.timing.month<reviewedOn.slice(0,7):(m.timing.precision==='day'?m.timing.date:m.timing.endDate)<reviewedOn)?'Historical scheduled date at review; subject to change in issuer notice':rankNeutralTimingLabel(m,reviewedOn)}</dd></div>)}</dl>
                :<p className="mt-3 rounded-xl border border-line bg-muted/30 p-3 text-xs text-ink-soft">No applicant schedule date supplied by this reference.</p>}
            <p className="mt-3 text-xs leading-relaxed text-ink-soft"><strong>Scope and limits: </strong>{row.limitation}</p>
            <div className="mt-auto space-y-2 pt-4">
                <SafeLink href={row.sourceUrl} className="min-h-11 rounded-xl bg-navy px-4 py-2 text-sm font-bold text-white">Open official source</SafeLink>
                {row.relatedUrl&&<p><SafeLink href={row.relatedUrl} className="text-xs font-semibold text-navy-700 underline">Related institution notice</SafeLink></p>}
                <p className="text-xs text-ink-soft">{row.noticeDate&&<>Notice dated <time dateTime={row.noticeDate}>{row.noticeDate}</time>. </>}{reviewedOn&&<>Reviewed <time dateTime={reviewedOn}>{reviewedOn}</time>.</>}</p>
            </div>
        </li>)}</ul>}
    </section>;
}
