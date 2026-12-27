import { SectionCard } from '@/components/shared/content-blocks';
import { matchEngineeringSpecializedEvidence,ENGINEERING_SPECIALIZED_REVIEWED_ON,type EngineeringSpecializedSource } from '@/lib/engineering-specialized-programme-evidence';
type College=Parameters<typeof matchEngineeringSpecializedEvidence>[0];
const link='inline-flex min-h-11 items-center text-xs font-semibold text-navy-700 underline underline-offset-4';
function Sources({sources,label}:{sources:EngineeringSpecializedSource[];label:string}){
    return <div className="flex flex-wrap gap-x-3">{sources.map((s,i)=><div key={s.url+':'+s.pages.join(',')} className="flex flex-wrap gap-x-2">
        <a className={link} href={s.url} target="_blank" rel="noopener noreferrer">{label}{sources.length>1?' '+(i+1):''}<span className="sr-only"> (opens in new tab)</span></a>
        {s.pages.map(p=><a className={link} key={p} href={s.url+'#page='+p} target="_blank" rel="noopener noreferrer">PDF p{p}</a>)}
    </div>)}</div>;
}
export function EngineeringSpecializedProgrammeEvidence({college,view='courses'}:{college:College;view?:'courses'|'admissions'|'fees'}){
    const g=matchEngineeringSpecializedEvidence(college);if(!g||(view==='fees'&&!g.schedules.length&&!g.feeReferences.length))return null;
    const bySchool=[...new Set(g.programmes.map(p=>p.unit))];
    return <SectionCard id="engineering-specialized-programmes" title={view==='fees'?'Official specialized engineering fee schedules':view==='admissions'?'Official specialized engineering admission evidence':'Official specialized engineering programme evidence'} icon="BookOpenCheck"
        description={view==='fees'?g.schedules.length+' scoped fee schedules · '+g.feeReferences.length+' official fee table references':g.programmes.length+' source programme references'}>
        <div className="space-y-3">
            <p className="rounded-xl border border-line bg-muted/30 p-3 text-sm leading-relaxed text-ink-soft">Official programme and fee sources reviewed <time dateTime={ENGINEERING_SPECIALIZED_REVIEWED_ON}>27 December 2026</time>. Source-listed intake is a dated prospectus/notice figure, not a live vacancy, current recognition, admission-open status or individual eligibility guarantee. Evidence is linked to reviewed catalogue programme titles; active relationships are not asserted by this profile-only panel. No current admissions status or equivalence is inferred.</p>
            {view!=='fees'&&bySchool.map(unit=>{
                const rows=g.programmes.filter(p=>p.unit===unit);
                return <details key={unit} className="rounded-xl border border-line bg-white p-3">
                    <summary className="cursor-pointer font-extrabold text-ink">{unit} ({rows.length})</summary>
                    <div className="divide-y divide-line">{rows.map(p=><section key={p.title} className="space-y-2 py-3">
                        <h3 className="break-words font-bold text-ink">{p.title}</h3>
                        <p className="text-xs text-ink-soft">Reviewed programme: {p.catalogueProgrammeName}{' · '}{p.duration?'Source duration: '+p.duration:'Duration not established in selected source'}{p.reportedIntake!==null?' · '+p.reportedIntake+' reported intake, not vacancies':''}</p>
                        {view==='courses'&&p.curriculum&&<div className="text-sm leading-relaxed text-ink-soft"><p><strong>Curriculum or teaching-resource context:</strong> {p.curriculum}</p><Sources sources={p.curriculumSources} label="Official curriculum"/></div>}
                        <div className="text-sm leading-relaxed text-ink-soft"><p><strong>Admission reference · {p.admissionCycle}:</strong> {p.route}</p><p className="mt-2"><strong>Eligibility context:</strong> {p.eligibility}</p><Sources sources={p.admissionSources} label="Official admissions source"/></div>
                        {p.note&&<p className="text-xs leading-relaxed text-ink-soft">{p.note}</p>}
                    </section>)}</div>
                </details>;
            })}
            {view!=='admissions'&&g.feeReferences.map(r=><div key={r.name} className="rounded-xl border border-line bg-muted/30 p-3 text-sm">
                <h3 className="font-extrabold text-ink">{r.name}</h3>
                <p className="mt-2 leading-relaxed text-ink-soft">{r.scope}. {r.note}</p>
                <Sources sources={[r.source]} label="Official fee table (source reference only)"/>
            </div>)}
            {view!=='admissions'&&g.schedules.map(s=><details key={s.name} open={view==='fees'?true:undefined} className="rounded-xl border border-line bg-white p-3 text-sm">
                <summary className="cursor-pointer font-extrabold text-ink">{s.name} · {s.cycle}</summary>
                <p className="mt-2 leading-relaxed text-ink-soft"><strong>Source scope:</strong> {s.scope}.</p>
                <p className="mt-2 leading-relaxed text-ink-soft">{s.note} Listed amounts and totals may overlap; do not sum the rows.</p>
                <dl className="mt-2 divide-y divide-line">{s.fees.map(f=><div key={f.label+f.basis} className="py-2"><div className="flex flex-wrap items-baseline justify-between gap-2">
                    <dt className="font-semibold text-ink">{f.label}</dt><dd className="font-extrabold tabular-nums text-navy-900">{f.currency==='INR'?'₹':'USD '}{f.amount.toLocaleString('en-IN')}</dd></div><dd className="text-xs text-ink-soft">{f.basis}</dd></div>)}</dl>
                <Sources sources={[s.source]} label="Official fee schedule"/>
            </details>)}
        </div>
    </SectionCard>;
}
