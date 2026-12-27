import { SectionCard } from '@/components/shared/content-blocks';
import { matchRlbcauUgEvidence,RLBCAU_UG_REVIEWED_ON,type RlbcauUgSource } from '@/lib/rlbcau-ug-programme-evidence';
type College=Parameters<typeof matchRlbcauUgEvidence>[0];
const link='inline-flex min-h-11 items-center text-xs font-semibold text-navy-700 underline underline-offset-4';
function Sources({sources,label}:{sources:RlbcauUgSource[];label:string}){
 return <div className="flex flex-wrap gap-x-3">{sources.map((s,i)=><div key={s.url+':'+s.pages.join(',')} className="flex flex-wrap gap-x-2">
  <a className={link} href={s.url} target="_blank" rel="noopener noreferrer">{label}{sources.length>1?' '+(i+1):''}<span className="sr-only"> (opens in new tab)</span></a>
  {s.pages.map(p=><a className={link} key={p} href={s.url+'#page='+p} target="_blank" rel="noopener noreferrer">PDF p{p}</a>)}
 </div>)}</div>;
}
export function RlbcauUgProgrammeEvidence({college,view='courses'}:{college:College;view?:'courses'|'admissions'|'fees'}){
 const g=matchRlbcauUgEvidence(college);if(!g||view==='fees')return null;
 return <SectionCard id="rlbcau-ug-programmes" title={view==='admissions'?'Official RLBCAU undergraduate admission evidence':'Official RLBCAU undergraduate curriculum evidence'} icon="BookOpenCheck" description={g.programmes.length+' source programme references'}>
  <p className="rounded-xl border border-line bg-muted/30 p-3 text-sm leading-relaxed text-ink-soft">Official issuer evidence reviewed <time dateTime={RLBCAU_UG_REVIEWED_ON}>27 December 2026</time>. These are source-only degree references for Jhansi, not stored or active course relationships, live intake, current recognition, admission-open status or personal eligibility guarantees. Check the applicable admission notice and academic regulations. The existing official fee schedule appears separately where available.</p>
  <div className="mt-3 space-y-3">{g.programmes.map(p=><details key={p.title} className="rounded-xl border border-line bg-white p-3">
   <summary className="cursor-pointer font-extrabold text-ink">{p.title}</summary>
   <div className="space-y-2 pt-3 text-sm leading-relaxed text-ink-soft">
    <p className="text-xs">{p.unit} · Source duration: {p.duration}</p>
    {view==='courses'&&<><p><strong>Selected curriculum archive:</strong> {p.curriculum}</p><Sources sources={p.curriculumSources} label="Official curriculum"/></>}
    <p><strong>Admission reference · {p.admissionCycle}:</strong> {p.route}</p>
    <p><strong>Eligibility context:</strong> {p.eligibility}</p><Sources sources={p.admissionSources} label="Official admissions source"/>
    <p className="text-xs">{p.note}</p>
   </div>
  </details>)}</div>
 </SectionCard>;
}
