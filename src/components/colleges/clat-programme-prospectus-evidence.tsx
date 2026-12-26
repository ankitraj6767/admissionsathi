import { SectionCard } from '@/components/shared/content-blocks';
import { clatProgrammeProspectus, matchClatProgrammeProspectus } from '@/lib/clat-programme-prospectus-evidence';
const sourceClass='inline-flex min-h-11 items-center text-xs font-semibold text-navy-700 underline underline-offset-4';
function Source({href,children}:{href:string;children:React.ReactNode}){
    return <a href={href} target="_blank" rel="noopener noreferrer" className={sourceClass}>{children}<span className="sr-only"> (opens in new tab)</span></a>;
}
type College=Parameters<typeof matchClatProgrammeProspectus>[0];
export function ClatProgrammeProspectusEvidence({college,view}:{college:College;view:'courses'|'fees'|'admissions'}){
    const group=matchClatProgrammeProspectus(college);
    if(!group)return null;
    return <SectionCard id="clat-prospectus-evidence" title="Official CLAT programme and fee evidence" icon="BookOpenCheck"
        description={group.programmes.length+' reviewed programme references · CLAT 2027 admission cycle · fee year '+group.feeCycle}>
        <div className="space-y-3">
            <p className="text-sm leading-relaxed text-ink-soft">Admissions for the 2027–28 academic year through CLAT 2027 (ordinary Consortium allocation; separate categories may have different routes). This is a dated brochure reference, not an open-admissions claim. Confirm current rules with the issuing university.</p>
            <div className="flex flex-wrap gap-x-4">
                <Source href={group.brochure}>University brochure via Consortium</Source>
                <Source href={clatProgrammeProspectus.sourceDirectory}>Official participating universities</Source>
                <Source href={group.identity.website}>University website</Source>
            </div>
            {view!=='admissions'&&<p className="rounded-lg border border-line bg-muted/30 p-3 text-sm text-ink-soft"><strong>Fee scope ({group.feeCycle}):</strong> {group.note} Published tuition and combined totals overlap; do not add them. Not a complete course cost estimate.</p>}
            <ul className="space-y-2">
                {group.programmes.map(row=><li key={row.title} className="min-w-0 rounded-xl border border-line bg-white">
                    <details className="group min-w-0">
                        <summary className="cursor-pointer p-4 focus-visible:outline-2 focus-visible:outline-offset-2">
                            <span className="font-extrabold text-ink">{row.title}</span>
                            <span className="ml-2 text-xs text-ink-soft">{row.level} · {row.duration}</span>
                            {view==='fees'&&<span className="mt-1 block text-xs font-semibold text-navy-700">{row.fees[0].label}: ₹{row.fees[0].amountINR.toLocaleString('en-IN')} · {row.fees[0].basis}</span>}
                        </summary>
                        <div className="space-y-3 border-t border-line p-4 text-sm">
                            {view!=='fees'&&<><p><strong>Eligibility:</strong> {row.eligibility}</p><Source href={clatProgrammeProspectus.eligibilitySources[row.level==='UG'?0:1].url}>Official CLAT eligibility</Source></>}
                            {view!=='admissions'&&<dl className="divide-y divide-line rounded-lg border border-line bg-muted/30 px-3">
                                {row.fees.map(f=><div key={f.label} className="py-2"><dt className="font-semibold">{f.label}</dt><dd className="font-extrabold text-navy-900">₹{f.amountINR.toLocaleString('en-IN')}</dd><dd className="text-xs text-ink-soft">{f.basis}</dd></div>)}
                            </dl>}
                            {row.note&&<p className="text-xs text-ink-soft">{row.note}</p>}
                            <div className="flex flex-wrap gap-x-3">{row.pages.map(p=><Source key={p} href={group.brochure+'#page='+p}>Official brochure p{p}</Source>)}</div>
                        </div>
                    </details>
                </li>)}
            </ul>
            <p className="text-xs text-ink-soft">Selected source references reviewed <time dateTime={clatProgrammeProspectus.retrievedOn}>{clatProgrammeProspectus.retrievedOn}</time>. Fee evidence is scoped to the stated year, category and basis; other charges and programme routes may exist.</p>
        </div>
    </SectionCard>;
}
