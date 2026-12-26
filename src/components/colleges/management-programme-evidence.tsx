import { SectionCard } from '@/components/shared/content-blocks';
import { MANAGEMENT_PROGRAMME_REVIEWED_ON,matchManagementProgrammeEvidence,type ManagementProgramme } from '@/lib/management-programme-evidence';
type College=Parameters<typeof matchManagementProgrammeEvidence>[0];
const link='inline-flex min-h-11 items-center text-xs font-semibold text-navy-700 underline underline-offset-4';
function Sources({sources,label}:{sources:ManagementProgramme['admissionSources'];label:string}){
    return <div className="flex flex-wrap items-center gap-x-3">{sources.map((s,i)=><div key={s.url} className="flex flex-wrap items-center gap-x-2">
        <a className={link} href={s.url} target="_blank" rel="noopener noreferrer">{label}{sources.length>1?' '+(i+1):''}<span className="sr-only"> (opens in new tab)</span></a>
        {s.pages.map(p=><a className={link} key={p} href={s.url+'#page='+p} target="_blank" rel="noopener noreferrer">PDF page {p}</a>)}
        {s.method==='indexed'&&<span className="text-xs text-ink-soft">Issuer-indexed source; direct download unavailable.</span>}
    </div>)}</div>;
}
export function ManagementProgrammeEvidence({college,view='courses'}:{college:College;view?:'courses'|'admissions'|'fees'}){
    const matched=matchManagementProgrammeEvidence(college);if(!matched)return null;
    const programmes=view==='fees'?matched.programmes.filter(p=>p.fees.length):matched.programmes;
    if(!programmes.length)return null;
    return <SectionCard id="management-programme-evidence" title={view==='admissions'?'Official management admission policies':view==='fees'?'Official management fee schedules':'Official management programme details'} icon="BookOpenCheck"
        description={programmes.length+' exact institution-specific programme references'}>
        <div className="space-y-3">
            <p className="rounded-xl border border-line bg-muted/30 p-3 text-sm leading-relaxed text-ink-soft">Official institute sources reviewed <time dateTime={MANAGEMENT_PROGRAMME_REVIEWED_ON}>27 December 2026</time>. Admission policies and fee schedules are batch-specific and may differ in year. These are source references, not confirmation of an open application, eligibility, availability or total current cost.</p>
            {programmes.map(p=><section key={p.title} className="space-y-3 rounded-xl border border-line bg-white p-4">
                <h3 className="break-words font-extrabold text-ink">{p.title}</h3>
                {view!=='fees'&&<p className="text-sm text-ink-soft">{p.duration} · {p.mode}</p>}
                {view!=='admissions'&&<div className="space-y-1 text-sm leading-relaxed text-ink-soft">
                    {view==='courses'&&<><p><strong className="text-ink">Selected curriculum:</strong> {p.curriculumNote}</p><Sources sources={p.curriculumSources} label="Official curriculum"/></>}
                    {p.feeSource&&p.feeCycle&&p.feeNote?<details open={view==='fees'?true:undefined} className="rounded-lg border border-line p-3">
                        <summary className="cursor-pointer font-bold text-ink">Fee evidence · {p.feeCycle}</summary>
                        <p className="mt-2">Historical batch scope. {p.feeNote} Amounts and totals may overlap; do not sum the rows.</p>
                        <dl className="mt-2 divide-y divide-line">{p.fees.map(f=><div key={f.label+f.basis} className="py-2">
                            <div className="flex flex-wrap items-baseline justify-between gap-2"><dt className="font-semibold text-ink">{f.label}</dt><dd className="font-extrabold tabular-nums text-navy-900">₹{f.amountINR.toLocaleString('en-IN')}</dd></div>
                            <dd className="text-xs">{f.basis}</dd></div>)}</dl>
                        <Sources sources={[p.feeSource]} label="Official fee schedule"/>
                    </details>:view==='courses'&&<p className="text-xs">No reviewed fee schedule in this source cohort.</p>}
                </div>}
                {view!=='fees'&&<div className="rounded-lg border border-line p-3 text-sm leading-relaxed text-ink-soft">
                    <p><strong className="text-ink">Admission route · {p.admissionCycle}:</strong> {p.route}</p>
                    <p className="mt-2"><strong className="text-ink">Eligibility context:</strong> {p.eligibilityNote}</p>
                    <Sources sources={p.admissionSources} label="Official admissions policy"/>
                </div>}
            </section>)}
        </div>
    </SectionCard>;
}
