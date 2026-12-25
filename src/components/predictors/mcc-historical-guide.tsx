'use client';
import { useState } from 'react';
import { ArrowUpRight, FileText, RotateCcw } from 'lucide-react';
import { DEFAULT_MCC_FILTERS, MCC_DOCUMENT_KINDS, MCC_KIND_LABELS, filterMccRecords, type MccGuideFilters, type MccSourceRecord } from '@/lib/mcc-historical-sources';

const selectClass='mt-1 min-h-11 w-full rounded-xl border border-line bg-card px-3 py-2 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';
export function MccHistoricalGuide({ records }: { records: readonly MccSourceRecord[] }) {
    const [filters,setFilters]=useState<MccGuideFilters>(DEFAULT_MCC_FILTERS);
    const rounds=[...new Set(records.filter(r=>filters.year==='all'||String(r.counsellingYear)===filters.year).map(r=>r.round))];
    const results=filterMccRecords(records,filters);
    return (
        <section aria-labelledby="mcc-documents-title" className="space-y-4">
            <div className="rounded-panel border border-line bg-card p-4 shadow-card sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h2 id="mcc-documents-title" className="text-lg font-extrabold text-navy-800">Find the official document</h2>
                        <p className="mt-1 text-sm leading-relaxed text-ink-soft">Filter the verified source directory by counselling year, document type and round; no rank entry or prediction.</p>
                    </div>
                    <button type="button" onClick={()=>setFilters({...DEFAULT_MCC_FILTERS})} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-bold text-navy-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600"><RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset filters</button>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <label className="text-xs font-bold text-ink" htmlFor="mcc-year">Counselling year
                        <select id="mcc-year" className={selectClass} value={filters.year} onChange={event=>setFilters(prev=>({...prev,year:event.target.value as MccGuideFilters['year'],round:'all'}))}>
                            <option value="all">Both years</option><option value="2026">2026</option><option value="2025">2025</option>
                        </select>
                    </label>
                    <label className="text-xs font-bold text-ink" htmlFor="mcc-kind">Document type
                        <select id="mcc-kind" className={selectClass} value={filters.kind} onChange={event=>setFilters(prev=>({...prev,kind:event.target.value as MccGuideFilters['kind']}))}>
                            <option value="all">All document types</option>{MCC_DOCUMENT_KINDS.map(kind=><option key={kind} value={kind}>{MCC_KIND_LABELS[kind]}</option>)}
                        </select>
                    </label>
                    <label className="text-xs font-bold text-ink" htmlFor="mcc-round">Round
                        <select id="mcc-round" className={selectClass} value={filters.round} onChange={event=>setFilters(prev=>({...prev,round:event.target.value}))}>
                            <option value="all">All listed rounds</option>{rounds.map(round=><option key={round} value={round}>{round}</option>)}
                        </select>
                    </label>
                </div>
            </div>
            <p role="status" aria-live="polite" className="text-sm font-bold text-ink">{results.length} {results.length===1?'listed document':'listed documents'}</p>
            {results.length===0 ? <div className="rounded-panel border border-line bg-card p-5 text-sm text-ink-soft">No document in this reviewed subset matches your selection. That does not establish that no official result exists. Check the MCC archive or reset filters.</div> : (
                <ul className="grid gap-3 md:grid-cols-2">
                    {results.map(record=>(
                        <li key={record.id} className="flex min-w-0 flex-col gap-2 rounded-panel border border-line bg-card p-4 shadow-card">
                            <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                                <span className="rounded-full bg-navy-50 px-2 py-1 text-navy-700">{record.counsellingYear} · {record.round}</span>
                                <span className="rounded-full bg-muted px-2 py-1 text-ink-soft">{MCC_KIND_LABELS[record.kind]}</span>
                            </div>
                            <h3 className="text-sm font-extrabold leading-snug text-ink">{record.title}</h3>
                            <p className="text-xs leading-relaxed text-ink-soft">{record.scope}</p>
                            {record.note && <p className="text-xs leading-relaxed text-ink-soft">{record.note}</p>}
                            <p className="text-[11px] font-semibold text-navy-700">{record.reviewStatus==='pdf-header'?'Official PDF header reviewed':'Official index listing reviewed; PDF content not verified'} · {record.reviewedOn} India</p>
                            <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1">
                                <a href={record.documentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 text-xs font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600"><FileText className="h-4 w-4" aria-hidden="true" /> Open issuer PDF<span className="sr-only">: {record.title} (opens in a new tab)</span></a>
                                <a href={record.indexUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 text-xs font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Find on official index <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /><span className="sr-only">: {record.title} (opens in a new tab)</span></a>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
