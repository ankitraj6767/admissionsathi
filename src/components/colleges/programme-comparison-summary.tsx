import type { ReactNode } from 'react';
import type { ProgrammeComparisonRecord } from '@/services/programme-comparison.service';

/** Public records only. Keep all counts/labels scoped to the loaded evidence. */
function FeeScope({ row }: { row: ProgrammeComparisonRecord }) {
    if (!row.schedules.length) return <span className="text-ink-soft">No matching schedule</span>;
    const cycles = Array.from(new Set(row.schedules.map(({schedule}) =>
        schedule.academicCycle + (schedule.historical ? ' (historical)' : ''))));
    const reviewed = row.schedules.filter(item => item.reviewed).length;
    return <div className="space-y-1">
        <p className="font-bold text-ink">{row.schedules.length} matching {row.schedules.length===1?'schedule':'schedules'}</p>
        <ul className="space-y-1 text-xs text-ink-soft">{cycles.slice(0,4).map(cycle=><li key={cycle}>{cycle}</li>)}{cycles.length>4?<li>+ {cycles.length-4} additional recorded cycle labels</li>:null}</ul>
        <p className="text-xs text-ink-soft">{row.feeSnapshot ? 'Reviewed source snapshot' : reviewed===row.schedules.length ? 'Reviewed stored schedules' : reviewed===0 ? 'Stored issuer-linked schedules; not independently matched to reviewed evidence' : `${reviewed} of ${row.schedules.length} stored schedules independently matched to reviewed evidence`}</p>
    </div>;
}

const detailsId=(row: ProgrammeComparisonRecord)=>`comparison-programme-${row.id}`;
export { detailsId as programmeComparisonDetailsId };

/** A single responsive table. Mobile cells repeat the visible programme label,
 * while column and row headers retain their scope for assistive technology. */
export function ProgrammeComparisonSummary({ records }: {records:ProgrammeComparisonRecord[]}) {
    if (records.length<2) return null;
    const metrics: { label: string; render: (row: ProgrammeComparisonRecord)=>ReactNode }[] = [
        {label:'Recorded level',render:row=>row.level??'Not recorded'},
        {label:'Recorded duration',render:row=>row.duration??'Not recorded'},
        {label:'Recorded study mode',render:row=>row.mode??'Not recorded'},
        {label:'Source-linked fee schedules',render:row=><FeeScope row={row}/>},
        {label:'Detailed evidence',render:row=><a href={'#'+detailsId(row)} className="inline-flex min-h-11 max-w-full items-center rounded-lg px-2 py-2 text-sm font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">View programme details<span className="sr-only"> for {row.programme} at {row.institution}</span></a>},
    ];
    return <section aria-labelledby="programme-summary-title" className="min-w-0 overflow-hidden rounded-2xl border border-line bg-card shadow-card">
        <div className="border-b border-navy-100 bg-navy-50 p-4 sm:p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-navy-700">Decision overview</p>
            <h2 id="programme-summary-title" className="mt-1 text-xl font-extrabold text-navy-900">Compare your programmes at a glance</h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-soft">Review the same recorded fields across your {records.length} available programmes. Fee schedules can cover different categories, campuses, currencies and payment bases. Counts describe matching evidence, not programme quality, total fees or current availability.</p>
        </div>
        <div className="min-w-0 max-w-full p-2 sm:p-3">
            <table role="table" className="block w-full min-w-0 border-separate border-spacing-0 text-left text-sm lg:table lg:table-fixed">
                <caption className="sr-only">Side-by-side recorded programme comparison. A missing fee schedule does not mean zero fees.</caption>
                <thead role="rowgroup" className="absolute h-px w-px overflow-hidden [clip:rect(0,0,0,0)] lg:static lg:table-header-group lg:h-auto lg:w-auto lg:overflow-visible lg:[clip:auto]">
                    <tr role="row">
                        <th role="columnheader" scope="col" className="w-[17%] border-b border-line px-3 py-3 text-xs font-bold uppercase tracking-wide text-ink-soft">Recorded field</th>
                        {records.map(row=><th role="columnheader" scope="col" key={row.id} className="border-b border-line px-3 py-3 align-top [overflow-wrap:anywhere]">
                            <span className="block font-extrabold text-navy-800">{row.programme}</span>
                            <span className="mt-1 block text-xs font-semibold text-ink-soft">{row.institution}</span>
                        </th>)}
                    </tr>
                </thead>
                <tbody role="rowgroup" className="block lg:table-row-group">
                    {metrics.map(metric=><tr role="row" key={metric.label} className="grid grid-cols-1 gap-2 border-b border-line py-2 last:border-0 min-[360px]:grid-cols-2 lg:table-row lg:py-0">
                        <th role="rowheader" scope="row" className="col-span-full min-w-0 px-2 py-2 align-top text-sm font-extrabold text-ink lg:border-b lg:border-line lg:px-3 lg:py-3">{metric.label}</th>
                        {records.map(row=><td role="cell" key={row.id} className="min-w-0 rounded-lg bg-muted/60 p-3 align-top font-medium text-ink [overflow-wrap:anywhere] lg:rounded-none lg:border-b lg:border-line lg:bg-white">
                            <span aria-hidden="true" className="mb-2 block text-xs font-semibold text-ink-soft lg:hidden">{row.programme} · {row.institution}</span>
                            {metric.render(row)}
                        </td>)}
                    </tr>)}
                </tbody>
            </table>
        </div>
        <p className="border-t border-line px-4 py-3 text-xs leading-relaxed text-ink-soft sm:px-5">Not recorded does not mean a programme has no such feature. A missing fee schedule is not a zero fee. Use the detailed evidence below to check exact amounts and conditions in the original documents.</p>
    </section>;
}
