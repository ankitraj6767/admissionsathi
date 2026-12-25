'use client';
import { useId, useMemo, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { HISTORICAL_RANK_GUIDES, matchingHistoricalGuides } from '@/config/historical-rank-guides';

export function HistoricalRankGuideHub() {
    const prefix=useId();
    const [term,setTerm]=useState('');
    const [region,setRegion]=useState('');
    const matches=useMemo(()=>matchingHistoricalGuides(term,region),[term,region]);
    const regions=[...new Set(HISTORICAL_RANK_GUIDES.map(guide=>guide.region))].sort();
    return <>
        <section aria-label="Find a rank source guide" className="rounded-panel border border-line bg-card p-4 shadow-card md:p-5">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_240px_auto] sm:items-end">
                <div>
                    <label htmlFor={prefix+'-term'} className="text-sm font-bold text-navy-900">Exam, source or state</label>
                    <div className="mt-1 flex items-center gap-2 rounded-xl border border-line px-3">
                        <Search className="h-5 w-5 text-ink-soft" aria-hidden="true"/>
                        <input id={prefix+'-term'} value={term} maxLength={80} onChange={event=>setTerm(event.target.value)} placeholder="e.g. KCET or vocational" className="min-h-11 min-w-0 w-full bg-transparent text-sm outline-none focus-visible:ring-2 focus-visible:ring-navy-400"/>
                    </div>
                </div>
                <div>
                    <label htmlFor={prefix+'-region'} className="text-sm font-bold text-navy-900">Region</label>
                    <select id={prefix+'-region'} value={region} onChange={event=>setRegion(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-card px-3 text-sm">
                        <option value="">All regions</option>
                        {regions.map(item=><option key={item} value={item}>{item}</option>)}
                    </select>
                </div>
                <button type="button" onClick={()=>{setTerm('');setRegion('');}} disabled={!term&&!region} className="min-h-11 rounded-xl border border-line px-4 text-sm font-bold text-navy-700 disabled:opacity-50">Clear filters</button>
            </div>
            <p role="status" className="mt-3 text-sm text-ink-soft">{matches.length} of {HISTORICAL_RANK_GUIDES.length} source guides shown. This is a guide count, not a count of available seats or applications.</p>
        </section>
        {matches.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Historical rank source guides">
            {matches.map(guide=><article key={guide.id} className="flex min-w-0 flex-col rounded-panel border border-line bg-card p-4 shadow-card">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-navy-700"><span className="rounded-full bg-navy-50 px-2.5 py-1">{guide.region}</span><span>{guide.period}</span></div>
                <h2 className="mt-3 text-lg font-extrabold text-navy-900">{guide.label}</h2>
                <p className="mt-1 text-xs text-ink-soft">{guide.authority}</p>
                <p className="mt-3 rounded-xl bg-surface p-3 text-sm font-semibold text-navy-800">{guide.metric}</p>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-soft">{guide.scope}</p>
                <Link href={guide.href} className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy-700 px-3 py-2 text-sm font-bold text-white">Open {guide.label} guide <ArrowUpRight className="h-4 w-4" aria-hidden="true"/></Link>
            </article>)}
        </div> : <section className="rounded-panel border border-dashed border-line bg-card p-6 text-center">
            <h2 className="font-extrabold text-navy-900">No source guide matches these filters</h2>
            <p className="mt-2 text-sm text-ink-soft">Clear the filters or use the official counselling authority directory. This does not mean an exam, college or seat is unavailable.</p>
            <Link href="/counselling-authorities" className="mt-3 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Browse official counselling authorities</Link>
        </section>}
    </>;
}
