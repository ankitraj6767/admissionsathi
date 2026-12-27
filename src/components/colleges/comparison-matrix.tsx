'use client';

import { useState } from 'react';
import { ArrowUpRight, Info } from 'lucide-react';
import Image from 'next/image';
import { IntentLink as Link } from '@/components/ui/intent-link';
import {
    bestComparisonIndexes, comparisonRowHasDifferences, comparisonValueMissing, formatComparisonValue,
    type ComparisonRow,type ComparisonSourceStatus,
} from '@/lib/college-comparison';
import { publicImageMode } from '@/lib/media/public-gallery-media';
import { safeComparisonRankSource } from '@/lib/comparison-rank-evidence';
import type { ComparisonPayload } from '@/services/comparison.service';

function sourceBadge(status:ComparisonSourceStatus) {
    if(status==='source-recorded')return {label:'Profile source recorded',style:'bg-navy-50 text-navy-700'};
    if(status==='demonstration')return {label:'Demonstration',style:'bg-orange-50 text-orange-700'};
    return {label:'Source not confirmed',style:'bg-muted text-ink-soft'};
}
function rankSource(row:ComparisonRow,index:number) {
    return safeComparisonRankSource(row.sourceUrls?.[index],row.comparisonKeys?.[index]);
}
function CellValue({row,index,strongest,collegeName}:{row:ComparisonRow;index:number;strongest:boolean;collegeName:string}) {
    const value=row.values[index];
    const missing=comparisonValueMissing(value);
    const source=missing?null:rankSource(row,index);
    return <div className="min-w-0 break-words [overflow-wrap:anywhere]">
        <span className={missing?'font-medium text-ink-soft':strongest?'font-extrabold text-navy-700':'font-semibold text-ink'}>{formatComparisonValue(row.label,value)}</span>
        {strongest&&source?<span className="mt-1 block text-[11px] font-bold text-navy-700">Lower reported rank among matched scopes</span>:null}
        {source?<a href={source} referrerPolicy="no-referrer" className="mt-1 inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-navy-700 underline">Official NIRF table <span className="sr-only">for {collegeName}</span><ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden/></a>:null}
    </div>;
}

export function ComparisonMatrix({comparison}:{comparison:ComparisonPayload}) {
    const [differencesOnly,setDifferencesOnly]=useState(false);
    const [reportedOnly,setReportedOnly]=useState(false);
    const [group,setGroup]=useState('all');
    const {colleges,rows}=comparison;
    const groups=Array.from(new Set(rows.map(row=>row.group)));
    const chosenGroup=group==='all'||groups.includes(group)?group:'all';
    const visibleRows=rows.filter(row=>(chosenGroup==='all'||row.group===chosenGroup)&&(!differencesOnly||colleges.length<2||comparisonRowHasDifferences(row))&&
        (!reportedOnly||colleges.every((_college,index)=>!comparisonValueMissing(row.values[index]))));
    const visibleGroups=groups.filter(current=>visibleRows.some(row=>row.group===current));
    const evidenceRows=rows.filter(row=>row.group!=='Data coverage');
    const reset=()=>{setDifferencesOnly(false);setReportedOnly(false);setGroup('all');};
    const gridColumns=colleges.length===1?'grid-cols-1':'grid-cols-2';

    return <div className="min-w-0 space-y-4 print:space-y-2">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4 print:hidden">
            {colleges.map((college,index)=>{
                const coverage=evidenceRows.filter(row=>!comparisonValueMissing(row.values[index])).length;
                const linkedRanks=evidenceRows.filter(row=>Boolean(rankSource(row,index))).length;
                const badge=sourceBadge(college.sourceStatus);
                const mode=college.logoUrl?publicImageMode(college.logoUrl):'source-only';
                return <article key={college.slug} className="min-w-0 rounded-xl border border-navy-100 bg-white p-3 shadow-sm">
                    <div className="flex min-w-0 items-start gap-3">
                        {college.logoUrl&&mode!=='source-only'?<Image src={college.logoUrl} unoptimized={mode==='direct'} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-lg border border-line bg-white object-contain"/>:
                            <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy-50 text-sm font-bold text-navy-800">{college.name.slice(0,2).toUpperCase()}</span>}
                        <div className="min-w-0"><Link href={`/colleges/${college.slug}`} className="inline-flex min-h-11 items-center break-words text-sm font-extrabold text-navy-800 hover:underline">{college.shortName??college.name}</Link>
                            <p className="break-words text-xs text-ink-soft">{college.location}</p></div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badge.style}`}>{badge.label}</span>
                        <span className="text-xs font-medium text-ink-soft">{coverage} of {evidenceRows.length} fields reported</span>
                    </div>
                    <p className="mt-2 text-xs text-ink-soft">{linkedRanks} rank field{linkedRanks===1?'':'s'} with exact source links</p>
                    <div className="mt-2 flex flex-wrap gap-x-3 border-t border-line pt-1">{['courses','fees','placements','reviews'].map(topic=><Link key={topic} href={`/colleges/${college.slug}/${topic}`} className="inline-flex min-h-11 items-center gap-1 text-xs font-bold capitalize text-navy-700 hover:underline">{topic}<span className="sr-only"> for {college.name}</span><ArrowUpRight className="h-3 w-3" aria-hidden/></Link>)}</div>
                </article>;
            })}
        </div>

        <aside className="rounded-xl border border-navy-100 bg-navy-50 p-3 text-sm leading-relaxed text-navy-800 print:border-gray-300 print:bg-white print:text-black">
            <Info className="mr-1 inline h-4 w-4" aria-hidden/><strong>Compare like for like.</strong> Not reported is not zero or a negative result. A profile source is not evidence for every metric.
            Amounts labelled INR require recorded currency where applicable; programme fees and placement cohorts may differ. Coverage is recorded information, not quality or admission likelihood.
            {colleges.some(college=>college.sourceStatus==='demonstration')?<p className="mt-2 font-bold text-orange-700">Demonstration entries have institutional figures hidden.</p>:null}
        </aside>
        <div id="comparison-metrics" role="region" aria-label="Comparison metric filters" tabIndex={-1} className="min-w-0 scroll-mt-28 space-y-2 rounded-xl bg-muted p-3 focus-visible:outline-2 focus-visible:outline-navy-600 print:hidden">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-ink"><input type="checkbox" checked={differencesOnly&&colleges.length>=2} disabled={colleges.length<2} onChange={event=>setDifferencesOnly(event.target.checked)} className="h-5 w-5 shrink-0 accent-navy-700"/>Only show differences</label>
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-ink"><input type="checkbox" checked={reportedOnly} onChange={event=>setReportedOnly(event.target.checked)} className="h-5 w-5 shrink-0 accent-navy-700"/>Only fields reported for all</label>
                <button type="button" onClick={reset} className="min-h-11 rounded-xl border border-line bg-white px-3 text-xs font-bold text-navy-700">Reset view</button>
            </div>
            <a href="#comparison-selection" className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Edit shortlist</a>
            <p className="text-xs text-ink-soft">Differences include recorded value versus missing data and different recorded scopes.</p>
            <label className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-semibold text-ink md:hidden">Topic
                <select value={chosenGroup} onChange={event=>setGroup(event.target.value)} className="min-h-11 min-w-0 max-w-full flex-1 rounded-xl border border-line bg-white px-3 text-sm text-ink">
                    <option value="all">All topics</option>{groups.map(item=><option value={item} key={item}>{item}</option>)}
                </select>
            </label>
            <nav aria-label="Comparison topics" className="hidden flex-wrap gap-2 md:flex">
                {['all',...groups].map(topic=><button type="button" key={topic} aria-pressed={chosenGroup===topic} onClick={()=>setGroup(topic)} className={`min-h-11 rounded-full border px-3 text-xs font-bold ${chosenGroup===topic?'border-navy-700 bg-navy-700 text-white':'border-line bg-white text-navy-700 hover:bg-navy-50'}`}>{topic==='all'?'All topics':topic}</button>)}
            </nav>
            <p role="status" className="text-xs font-semibold text-ink-soft">{visibleRows.length} comparison {visibleRows.length===1?'metric':'metrics'}</p>
        </div>
        <p className="hidden print:block print:text-xs print:text-black">Shortlist: {colleges.map(college=>college.name).join(' · ')}<br/>Printed view: {chosenGroup==='all'?'All topics':chosenGroup}{differencesOnly&&colleges.length>=2?' · differences only':''}{reportedOnly?' · reported for all':''} · {visibleRows.length} metrics.</p>

        {!visibleRows.length?<div className="rounded-xl border border-dashed border-line p-6 text-center">
            <p className="font-bold text-navy-800">No metrics match this view</p><p className="mt-1 text-sm text-ink-soft">Reset the topic and coverage options to see the complete recorded comparison.</p>
            <button type="button" onClick={reset} className="mt-2 min-h-11 rounded-lg px-3 text-sm font-bold text-navy-700 print:hidden">Show all metrics</button>
        </div>:<div tabIndex={0} role="region" aria-label="Scrollable college comparison table" className="min-w-0 max-w-full overflow-hidden rounded-xl border border-line focus-visible:outline-2 focus-visible:outline-navy-600 md:max-h-[65vh] md:overflow-auto print:max-h-none print:overflow-visible">
            {/* One adaptive semantic table, not duplicate mobile/desktop matrices.
                Mobile cell labels are visible while the column headers remain available to AT. */}
            <table role="table" className="block w-full min-w-0 border-separate border-spacing-0 text-left text-sm md:table md:min-w-[36rem] print:table print:min-w-0 print:table-fixed print:text-[10px]
                    [&_td]:min-w-0 [&_td]:rounded-lg [&_td]:bg-muted/50 [&_td]:p-2 [&_td]:align-top [&_td]:text-xs
                    md:[&_td]:rounded-none md:[&_td]:border-b md:[&_td]:border-line md:[&_td]:bg-white md:[&_td]:p-3 md:[&_td]:text-[13px]
                    print:[&_td]:bg-white print:[&_td]:p-1 print:[&_td]:text-[10px]
                    [&_.comparison-mobile-name]:mb-1 [&_.comparison-mobile-name]:block [&_.comparison-mobile-name]:min-w-0 [&_.comparison-mobile-name]:break-words
                    [&_.comparison-mobile-name]:text-xs [&_.comparison-mobile-name]:font-semibold [&_.comparison-mobile-name]:text-ink-soft
                    md:[&_.comparison-mobile-name]:hidden print:[&_.comparison-mobile-name]:hidden">
                <caption className="sr-only">College comparison. On small screens each metric shows all college values. Missing information is not reported.</caption>
                <thead role="rowgroup" className="absolute h-px w-px overflow-hidden [clip:rect(0,0,0,0)] md:sticky md:top-0 md:z-20 md:table-header-group md:h-auto md:w-auto md:overflow-visible md:[clip:auto] md:bg-white print:static print:table-header-group print:h-auto print:w-auto print:overflow-visible print:[clip:auto]">
                    <tr role="row">
                        <th role="columnheader" scope="col" className="sticky left-0 z-30 min-w-[9rem] border-b border-line bg-white p-3 text-xs uppercase tracking-wide text-ink-soft print:static print:min-w-0 print:p-1">Parameter</th>
                        {colleges.map(college=><th role="columnheader" scope="col" key={college.slug} className="min-w-[10rem] border-b border-line bg-white p-3 text-sm font-extrabold text-navy-800 print:min-w-0 print:p-1">{college.shortName??college.name}</th>)}
                    </tr>
                </thead>
                {visibleGroups.map(current=><tbody role="rowgroup" key={current} className="block md:table-row-group print:table-row-group">
                    <tr role="row" className="block md:table-row print:table-row"><th role="rowheader" scope="rowgroup" colSpan={colleges.length+1} className="block bg-navy-50 px-3 py-2 text-xs font-extrabold uppercase tracking-wide text-navy-700 md:table-cell print:table-cell">{current}</th></tr>
                    {visibleRows.filter(row=>row.group===current).map(row=>{
                        const strongest=bestComparisonIndexes({...row,comparisonKeys:row.values.map((_v,i)=>rankSource(row,i)?row.comparisonKeys?.[i]??null:null)});
                        return <tr role="row" key={row.label} className={`grid ${gridColumns} gap-2 border-b border-line p-2 md:table-row md:border-0 md:p-0 print:table-row print:p-0 print:break-inside-avoid`}>
                            <th role="rowheader" scope="row" className="col-span-full min-w-0 p-1 text-left align-top text-sm font-bold text-ink md:sticky md:left-0 md:z-10 md:border-b md:border-line md:bg-white md:p-3 md:text-xs print:static print:p-1">
                                {row.label}{row.description?<span className="mt-1 block break-words text-xs font-normal text-ink-soft">{row.description}</span>:null}
                            </th>
                            {colleges.map((college,index)=><td role="cell" key={college.slug} >
                                <span aria-hidden className="comparison-mobile-name">{college.shortName??college.name}</span>
                                <CellValue row={row} index={index} strongest={strongest.has(index)} collegeName={college.shortName??college.name}/>
                            </td>)}
                        </tr>;
                    })}
                </tbody>)}
            </table>
        </div>}
        <p className="text-xs leading-relaxed text-ink-soft">Lower ranks are highlighted only when at least two reported ranks have exact matching active NIRF edition/category evidence. This is not an admission recommendation. Print captures this view; CSV exports the loaded supported metrics and PDF reloads the public records. Both exclude free-form source notes and private IDs.</p>
    </div>;
}
