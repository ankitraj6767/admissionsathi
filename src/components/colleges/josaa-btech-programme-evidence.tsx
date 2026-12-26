import { SectionCard } from '@/components/shared/content-blocks';
import { matchJoSaaBTechProgrammes,JOSAA_BTECH_SOURCE_CYCLE,JOSAA_BTECH_SOURCE_REVIEWED_ON } from '@/lib/josaa-btech-programme-membership';
type College=Parameters<typeof matchJoSaaBTechProgrammes>[0];
const sourceClass='inline-flex min-h-11 items-center text-xs font-semibold text-navy-700 underline underline-offset-4';
function Source({href,children}:{href:string;children:React.ReactNode}){
    return <a href={href} target="_blank" rel="noopener noreferrer" className={sourceClass}>{children}<span className="sr-only"> (opens in new tab)</span></a>;
}
/** Source-only historical offerings; no inference of fees, seats, open admission or cutoffs. */
export function JoSaaBTechProgrammeEvidence({college,view}:{college:College;view:'courses'|'admissions'}){
    const g=matchJoSaaBTechProgrammes(college);
    if(!g)return null;
    return <SectionCard id="josaa-btech-programmes" title="Official JoSAA B.Tech programmes" icon="BookOpenCheck"
        description={g.programmes.length+' four-year Bachelor of Technology programme references · '+JOSAA_BTECH_SOURCE_CYCLE}>
        <div className="space-y-3">
            <p className="text-sm text-ink-soft">These exact programme names and codes were listed by JoSAA for {JOSAA_BTECH_SOURCE_CYCLE}. This is separate from stored catalogue courses. It is not a current admission window, eligibility decision, available-seat list or fee quote.</p>
            <div className="rounded-lg border border-line bg-muted/30 p-3 text-sm"><strong>2026 admission route:</strong> {g.admissionRoute}. Confirm current eligibility, programme availability and counselling rules with the official authority before applying.</div>
            <div className="flex flex-wrap gap-x-4"><Source href={g.sourceUrl}>Official institution programme matrix</Source><Source href="https://josaa.nic.in/josaa/">JoSAA admission routes</Source><Source href={g.identity.officialWebsite}>Institution website</Source></div>
            {view==='courses'&&<ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">{g.programmes.map(p=><li key={p.programmeCode} className="min-w-0 rounded-xl border border-line bg-white p-3">
                <h3 className="break-words text-sm font-extrabold text-ink">{p.reportedTitle}</h3>
                <p className="mt-1 text-xs text-ink-soft">JoSAA programme code {p.programmeCode}</p>
            </li>)}</ul>}
            {view==='admissions'&&<p className="text-sm text-ink-soft">The verified matrix covers {g.programmes.length} exact four-year B.Tech programme codes. Qualification conditions and the next intake must be checked against the latest official notices.</p>}
            <p className="text-xs text-ink-soft">Issuer matrix reviewed <time dateTime={JOSAA_BTECH_SOURCE_REVIEWED_ON}>{JOSAA_BTECH_SOURCE_REVIEWED_ON}</time>. Integrated/dual-degree and other degree titles excluded; institution-reported campus and catalogue crosswalk preserved.</p>
        </div>
    </SectionCard>;
}
