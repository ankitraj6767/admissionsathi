'use client';
import { useState } from 'react';
import { SafeLink } from '@/components/shared/safe-link';
import type { InstitutionAdmissionNotice } from '@/lib/institution-admission-notices';
import { filterInstitutionAdmissionNotices, formatInstitutionAdmissionTiming, INSTITUTION_NOTICE_CERTAINTY } from '@/lib/institution-admission-notice-filter';

const fieldClass='mt-1 block min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700';
export function InstitutionAdmissionNoticeDirectory({rows,reviewedOn,scopeTotal}:{rows:readonly InstitutionAdmissionNotice[];reviewedOn?:string;scopeTotal?:number}) {
    const [query,setQuery]=useState('');
    const [field,setField]=useState('');
    const [kind,setKind]=useState('');
    const fields=[...new Set(rows.map(r=>r.field))].sort();
    const types=[...new Set(rows.map(r=>r.kind))].sort();
    const results=filterInstitutionAdmissionNotices(rows,{query,field,kind});
    const reset=()=>{setQuery('');setField('');setKind('');};
    return (
        <section aria-labelledby="institution-notices-list" className="space-y-4">
            <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
                <h2 id="institution-notices-list" tabIndex={-1} className="scroll-mt-28 text-xl font-extrabold text-ink">Find a programme notice</h2>
                {scopeTotal===undefined&&<div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <label className="text-xs font-bold text-ink">Search institution, programme or date
                        <input type="search" value={query} maxLength={160} placeholder="e.g. NLU Delhi, PGP Finance" onChange={e=>setQuery(e.target.value)} className={fieldClass}/>
                    </label>
                    <label className="text-xs font-bold text-ink">Field
                        <select value={field} onChange={e=>setField(e.target.value)} className={fieldClass}><option value="">All fields</option>{fields.map(f=><option key={f}>{f}</option>)}</select>
                    </label>
                    <label className="text-xs font-bold text-ink">Notice type
                        <select value={kind} onChange={e=>setKind(e.target.value)} className={fieldClass}><option value="">All types</option>{types.map(t=><option key={t}>{t}</option>)}</select>
                    </label>
                </div>}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <p aria-live={scopeTotal===undefined?"polite":"off"} role="status" className="text-sm text-ink-soft">Showing {results.length} of {scopeTotal??rows.length} reviewed notices</p>
                    {query||field||kind?<button type="button" onClick={reset} className="min-h-11 rounded-xl border border-line px-4 text-sm font-bold text-navy-700 focus-visible:outline focus-visible:outline-2">Clear filters</button>:null}
                </div>
            </div>
            {!results.length?<div className="rounded-xl border border-dashed border-line bg-white p-6 text-center text-sm text-ink-soft">No matching reviewed notices. This is not evidence that an institution has no admissions process.</div>:
                <ul className="grid gap-4 lg:grid-cols-2">
                    {results.map(row=><li key={row.id} className="flex min-w-0 flex-col rounded-2xl border border-line bg-white p-5 shadow-card">
                        <div className="flex flex-wrap gap-2 text-xs font-semibold">
                            <span className="rounded-full bg-navy-50 px-3 py-1 text-navy-700">{row.field}</span>
                            <span className="rounded-full border border-line px-3 py-1 text-ink-soft">{row.cycle} cycle</span>
                            <span className="rounded-full border border-line px-3 py-1 text-ink-soft">{row.kind}</span>
                        </div>
                        <h3 className="mt-3 break-words text-base font-extrabold text-ink">{row.institutionName}</h3>
                        <p className="mt-1 text-xs text-ink-soft">{row.city}, {row.state}</p>
                        <ul className="mt-2 space-y-1 text-sm font-semibold text-navy-800">{row.programmes.map(p=><li key={p}>{p}</li>)}</ul>
                        <p className="mt-3 text-sm leading-relaxed text-ink">{row.summary}</p>
                        {row.milestones.length?<dl className="mt-4 divide-y divide-line rounded-xl border border-line bg-muted/30 px-3 text-xs">
                            {row.milestones.map((m,i)=><div key={i} className="py-2.5">
                                <dt className="font-semibold text-ink">{m.label}</dt>
                                <dd className="mt-1 text-ink-soft">{formatInstitutionAdmissionTiming(m.timing)} · <span className="font-semibold">{INSTITUTION_NOTICE_CERTAINTY[m.certainty]}</span></dd>
                            </div>)}
                        </dl>:<p className="mt-3 rounded-xl border border-line bg-muted/30 p-3 text-xs text-ink-soft">No exact schedule date included in this reference.</p>}
                        <p className="mt-3 rounded-xl border border-line p-3 text-xs leading-relaxed text-ink-soft"><strong>Scope and limits: </strong>{row.limitation}</p>
                        <div className="mt-auto pt-3 space-y-2">
                            <SafeLink href={row.sourceUrl} className="min-h-11 rounded-xl bg-navy px-4 py-2 text-sm font-bold text-white hover:bg-navy-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Open official notice</SafeLink>
                            {row.relatedUrls.map((url,i)=><div key={url}><SafeLink href={url} className="text-xs font-semibold text-navy-700 underline underline-offset-2">Related official reference {i+1}</SafeLink></div>)}
                            <p className="text-xs text-ink-soft">
                                {row.noticeDate?<>Notice dated <time dateTime={row.noticeDate}>{row.noticeDate}</time>. </>:null}
                                {reviewedOn?<>Reviewed <time dateTime={reviewedOn}>{reviewedOn}</time>. </>:null}
                                {row.sourceAccess==='issuer-indexed'?'Issuer-indexed; direct reopening unavailable.':null}
                            </p>
                        </div>
                    </li>)}
                </ul>}
        </section>
    );
}
