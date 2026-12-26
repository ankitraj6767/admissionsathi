import { SectionCard } from '@/components/shared/content-blocks';
import { matchLawProgrammeCohort2,LAW_PROGRAMME_COHORT2_REVIEWED_ON,type LawProgrammeCohort2 } from '@/lib/law-programme-evidence-cohort2';
type College=Parameters<typeof matchLawProgrammeCohort2>[0];
const link='inline-flex min-h-11 items-center text-xs font-semibold text-navy-700 underline underline-offset-4';
function Sources({sources,label}:{sources:LawProgrammeCohort2['admissionSources'];label:string}){
    return <div className="flex flex-wrap items-center gap-x-3">{sources.map((s,i)=><div key={s.url} className="flex flex-wrap items-center gap-x-2">
        <a className={link} href={s.url} target="_blank" rel="noopener noreferrer">{label}{sources.length>1?' '+(i+1):''}<span className="sr-only"> (opens in new tab)</span></a>
        {s.pages.map(p=><a className={link} key={p} href={s.url+'#page='+p} target="_blank" rel="noopener noreferrer">PDF page {p}</a>)}
        {s.method==='indexed'&&<span className="text-xs text-ink-soft">Issuer-indexed source; direct download unavailable.</span>}
    </div>)}</div>;
}
export function LawProgrammeEvidenceCohort2({college,view='courses'}:{college:College;view?:'courses'|'admissions'|'fees'}){
    const matched=matchLawProgrammeCohort2(college);if(!matched)return null;
    const programmes=view==='fees'?matched.programmes.filter(p=>p.fees.length):matched.programmes;
    if(!programmes.length)return null;
    return <SectionCard id="law-programme-cohort2" title={view==='admissions'?'Official law admission pathways':view==='fees'?'Official law fee evidence':'Official law programme evidence'} icon="BookOpenCheck"
        description={programmes.length+' institution-specific programme references'}>
        <div className="space-y-3">
            <p className="rounded-xl border border-line bg-muted/30 p-3 text-sm leading-relaxed text-ink-soft">Official sources reviewed <time dateTime={LAW_PROGRAMME_COHORT2_REVIEWED_ON}>27 December 2026</time>. Each admission cycle, curriculum edition and fee period is stated independently. Historical fees or programme details are not an admission-open flag, current cost estimate or guarantee of eligibility or availability.</p>
            {programmes.map(p=><section key={p.title} className="space-y-3 rounded-xl border border-line bg-white p-4">
                <h3 className="break-words font-extrabold text-ink">{p.title}</h3>
                {view!=='fees'&&<p className="text-sm text-ink-soft">Duration: {p.duration}</p>}
                {view==='courses'&&<div className="text-sm leading-relaxed text-ink-soft"><p><strong className="text-ink">Curriculum · {p.curriculumCycle}:</strong> {p.curriculumNote}</p><Sources sources={p.curriculumSources} label="Official programme source"/></div>}
                {view!=='fees'&&<div className="rounded-lg border border-line p-3 text-sm leading-relaxed text-ink-soft">
                    <p><strong className="text-ink">Admission route · {p.admissionCycle}:</strong> {p.route}</p>
                    <p className="mt-2"><strong className="text-ink">Eligibility context:</strong> {p.eligibilityNote}</p><Sources sources={p.admissionSources} label="Official admission source"/>
                </div>}
                {view!=='admissions'&&p.feeSource&&p.feeCycle&&p.feeNote&&<details open={view==='fees'?true:undefined} className="rounded-lg border border-line p-3 text-sm leading-relaxed text-ink-soft">
                    <summary className="cursor-pointer font-bold text-ink">Fee scope · {p.feeCycle}</summary>
                    <p className="mt-2">{p.feeNote} Components, category alternatives and published totals may overlap. Do not sum them.</p>
                    <dl className="mt-2 divide-y divide-line">{p.fees.map(f=><div key={f.label+f.basis} className="py-2"><div className="flex flex-wrap items-baseline justify-between gap-2">
                        <dt className="font-semibold text-ink">{f.label}</dt><dd className="font-extrabold tabular-nums text-navy-900">₹{f.amountINR.toLocaleString('en-IN')}</dd></div><dd className="text-xs">{f.basis}</dd></div>)}</dl>
                    <Sources sources={[p.feeSource]} label="Official fee source"/>
                </details>}
            </section>)}
        </div>
    </SectionCard>;
}
