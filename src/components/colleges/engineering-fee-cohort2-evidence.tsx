import { SectionCard } from '@/components/shared/content-blocks';
import { ENGINEERING_FEE_COHORT2_REVIEWED_ON,ENGINEERING_JOSAA_RULES_2026,matchEngineeringFeeCohort2,type EngineeringFeeCohort2Group } from '@/lib/engineering-fee-schedules-cohort2';
type College=Parameters<typeof matchEngineeringFeeCohort2>[0];
const groups:{title:string;kinds:EngineeringFeeCohort2Group['fees'][number]['kind'][]}[]=[
    {title:'Tuition by stated category and period',kinds:['tuition']},
    {title:'Academic and other stated fees',kinds:['academic','other']},
    {title:'One-time fees and deposits',kinds:['one_time','deposit']},
    {title:'Hostel and mess',kinds:['hostel','mess']},
    {title:'Published combined amounts (overlap)',kinds:['combined']},
];
const linkClass='inline-flex min-h-11 items-center text-xs font-semibold text-navy-700 underline underline-offset-4';
function Source({href,children}:{href:string;children:React.ReactNode}){
    return <a href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>{children}<span className="sr-only"> (opens in new tab)</span></a>;
}
function FeeSource({source}:{source:EngineeringFeeCohort2Group['source']}){
    return <div className="flex flex-wrap gap-x-3">
        <Source href={source.url}>{source.section}</Source>
        {source.pages.map(p=><Source key={p} href={source.url+'#page='+p}>PDF p{p}</Source>)}
        {source.method==='indexed'&&<span className="my-auto text-xs text-ink-soft">Indexed official source reviewed; direct download unavailable.</span>}
    </div>;
}
export function EngineeringFeeCohort2Evidence({college,view='fees'}:{college:College;view?:'fees'|'admissions'|'courses'}){
    const match=matchEngineeringFeeCohort2(college);
    if(!match)return null;
    const { schedule:g,programmes }=match;
    return <SectionCard id="engineering-fee-cohort2" title={view==='admissions'?'Official 2026 B.Tech admission requirements':g.feeScope==='hostel_only'?'Official 2026 hostel room fees':g.feeScope==='specific_admission'?'Official departmental B.Tech admission payment':'Official B.Tech fee evidence'} icon="BookOpenCheck"
        description={g.academicCycle+' · '+programmes.length+' exact programme references · '+g.fees.length+' scoped fee facts'}>
        <div className="space-y-3">
            <div className="rounded-xl border border-line bg-muted/30 p-3 text-sm leading-relaxed text-ink-soft">
                <p><strong>Scope:</strong> {g.programmeScope}.</p>
                <p className="mt-2">{g.note}</p>
                {view!=='admissions'&&<p className="mt-2 font-semibold">Fee amounts and totals may overlap. Do not sum them. ₹0 tuition is a stated category waiver, not free education. Fees apply only to the stated programme, category and period.</p>}
            </div>
            <details className="rounded-xl border border-line bg-white p-3">
                <summary className="cursor-pointer font-semibold text-ink">Reviewed programme references ({programmes.length})</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-soft">
                    {programmes.map(p=><li key={p.programmeCode}>{p.reportedTitle} · JoSAA code {p.programmeCode}</li>)}
                </ul>
            </details>
            {view!=='fees'&&<div className="rounded-lg border border-line bg-white p-3 text-sm leading-relaxed text-ink-soft">
                <p><strong className="text-ink">2026 route:</strong> {match.admissionRoute}. {g.admissionNote}</p>
                <p className="mt-2"><strong className="text-ink">2026 general JoSAA board/exam rule:</strong> {match.eligibility}</p>
                <p className="mt-1 font-semibold">Confirm the exact programme-specific conditions, restrictions and next intake from the issuer; this is not an admissions-open flag or an individual eligibility decision.</p>
                <div className="flex flex-wrap gap-x-3">
                    <Source href={ENGINEERING_JOSAA_RULES_2026.officialLanding}>Official 2026 JoSAA rules</Source>
                    {match.eligibilityPages.map(p=><Source key={p} href={ENGINEERING_JOSAA_RULES_2026.pdf+'#page='+p}>Business Rules PDF p{p}</Source>)}
                    <Source href={ENGINEERING_JOSAA_RULES_2026.restrictionUrl}>Programme restrictions</Source>
                </div>
            </div>}
            {view!=='admissions'&&groups.map(group=>{
                const rows=g.fees.filter(f=>group.kinds.includes(f.kind));
                if(!rows.length)return null;
                return <section key={group.title} className="rounded-xl border border-line bg-white p-3">
                    <h3 className="font-bold text-ink">{group.title}</h3>
                    <dl className="mt-2 divide-y divide-line">
                        {rows.map(f=><div key={f.label+f.category+f.basis} className="py-2.5">
                            <div className="flex flex-wrap items-baseline justify-between gap-2"><dt className="text-sm font-semibold text-ink">{f.label}</dt><dd className="font-extrabold tabular-nums text-navy-900">₹{f.amountINR.toLocaleString('en-IN')}</dd></div>
                            <dd className="break-words text-xs text-ink-soft">{f.category} · {f.basis}</dd>
                        </div>)}
                    </dl>
                </section>;
            })}
            <aside className="rounded-lg border border-line p-3 text-sm text-ink-soft">
                <p className="font-semibold">Official source references</p><FeeSource source={g.source}/>
                {g.additionalSources.map(s=><FeeSource key={s.url} source={s}/>)}
                <p className="text-xs">Reviewed <time dateTime={ENGINEERING_FEE_COHORT2_REVIEWED_ON}>{ENGINEERING_FEE_COHORT2_REVIEWED_ON}</time>. Source-only evidence; not canonical fee records or guaranteed current cost/admission.</p>
            </aside>
        </div>
    </SectionCard>;
}
