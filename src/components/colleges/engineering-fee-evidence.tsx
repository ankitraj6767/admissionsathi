import { SectionCard } from '@/components/shared/content-blocks';
import { ENGINEERING_FEE_REVIEWED_ON, matchEngineeringFeeSchedule, type EngineeringFeeSchedule } from '@/lib/engineering-fee-schedules';
type College=Parameters<typeof matchEngineeringFeeSchedule>[0];
const currency=(amount:number)=>'₹'+amount.toLocaleString('en-IN');
const groups: {title:string;kinds:EngineeringFeeSchedule['fees'][number]['kind'][]}[]=[
    {title:'Tuition by category',kinds:['tuition']},
    {title:'Academic fees and other charges',kinds:['academic','other']},
    {title:'One-time fees and deposits',kinds:['one_time','deposit']},
    {title:'Hostel and mess',kinds:['hostel','mess']},
    {title:'Published combined amounts (overlap)',kinds:['combined']},
];
const sourceClass='inline-flex min-h-11 items-center text-xs font-semibold text-navy-700 underline underline-offset-4';
function Source({source}:{source:EngineeringFeeSchedule['source']}){
    const href=source.url+(source.pdfPage?'#page='+source.pdfPage:'');
    return <a href={href} target="_blank" rel="noopener noreferrer" className={sourceClass}>
        {source.section} {source.pdfPage?'· PDF p'+source.pdfPage:''}<span className="sr-only"> (opens in new tab)</span>
    </a>;
}
export function EngineeringFeeEvidence({college}:{college:College}){
    const schedule=matchEngineeringFeeSchedule(college);
    if(!schedule)return null;
    return <SectionCard id="engineering-fee-evidence" title="Official B.Tech fee schedule" icon="BookOpenCheck"
        description={schedule.academicCycle+' · '+schedule.fees.length+' verified fee line items · selected published scope'}>
        <div className="space-y-4">
            <div className="rounded-xl border border-line bg-muted/30 p-3 text-sm leading-relaxed text-ink-soft">
                <p><strong>Programme scope:</strong> {schedule.programmeScope}.</p>
                <p className="mt-2">{schedule.note}</p>
                <p className="mt-2 font-semibold">Individual fee lines and combined amounts may overlap. Do not sum them. ₹0 tuition means a stated category waiver, not free education or zero total fees. Check the latest official notice and your eligibility before paying.</p>
            </div>
            {groups.map(group=>{
                const rows=schedule.fees.filter(f=>group.kinds.includes(f.kind));
                if(!rows.length)return null;
                return <section key={group.title} className="min-w-0 rounded-xl border border-line bg-white p-3">
                    <h3 className="font-bold text-ink">{group.title}</h3>
                    <dl className="mt-2 divide-y divide-line">
                        {rows.map(row=><div key={row.label+row.basis+row.category} className="min-w-0 py-2.5">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <dt className="min-w-0 break-words text-sm font-semibold text-ink">{row.label}</dt>
                                <dd className="font-extrabold tabular-nums text-navy-900">{currency(row.amountINR)}</dd>
                            </div>
                            <dd className="break-words text-xs text-ink-soft">{row.category} · {row.basis}</dd>
                        </div>)}
                    </dl>
                </section>;
            })}
            <aside className="rounded-lg border border-line p-3 text-sm text-ink-soft">
                <p className="font-semibold">{schedule.source.method==='issuer_profile'?'Official institution-supplied JoSAA fee section':'Official institution fee notice'}</p>
                <Source source={schedule.source}/>
                {schedule.additionalSources.map(s=><div key={s.url+s.pdfPage}><Source source={s}/></div>)}
                <p className="text-xs">Reviewed <time dateTime={ENGINEERING_FEE_REVIEWED_ON}>{ENGINEERING_FEE_REVIEWED_ON}</time>. {schedule.source.method==='indexed_pdf'?'Indexed issuer PDF reviewed; direct file download was unavailable. ':''}Dated source reference, separate from canonical programme fees. No current admission availability or future fee is inferred.</p>
            </aside>
        </div>
    </SectionCard>;
}
