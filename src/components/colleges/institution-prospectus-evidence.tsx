import { ArrowUpRight, BookOpenCheck } from 'lucide-react';
import { SectionCard } from '@/components/shared/content-blocks';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { institutionProspectusReviewedOn, matchInstitutionProspectus, programmeProspectusKey,
    INSTITUTION_PROSPECTUS_ROUTE, type InstitutionProspectusGroup, type InstitutionProspectusProgramme,
} from '@/lib/institution-prospectus-programmes';

type View='courses'|'fees'|'admissions';
const fmt=(n:number)=>'₹'+n.toLocaleString('en-IN');
const sourceClass='inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';
function Source({href,children}:{href:string;children:React.ReactNode}){
    return <a href={href} target="_blank" rel="noopener noreferrer" className={sourceClass}>
        {children}<ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true"/><span className="sr-only"> (opens in new tab)</span>
    </a>;
}
function FeeDetails({row}:{row:InstitutionProspectusProgramme}){
    return <dl className="min-w-0 divide-y divide-line rounded-xl border border-line bg-muted/30 px-3">
        {row.fees.map((f,index)=><div key={f.label+index} className="min-w-0 py-2.5 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <dt className="min-w-0 break-words font-semibold text-ink">{f.label}</dt>
                <dd className="font-extrabold tabular-nums text-navy-900">{fmt(f.amountINR)}</dd>
            </div>
            <dd className="mt-1 break-words text-xs text-ink-soft">{f.basis}{f.note?' · '+f.note:''}</dd>
        </div>)}
    </dl>;
}
export function InstitutionProspectusSection({group,view='courses',standalone=false}:{group:InstitutionProspectusGroup;view?:View;standalone?:boolean}){
    const heading=view==='admissions'?'Official prospectus admission evidence':view==='fees'?'Official prospectus fee schedules':'Official institution-specific prospectus programmes';
    return <SectionCard id="official-prospectus-evidence" title={heading} icon="BookOpenCheck"
        description={group.identity.name+' · '+group.academicCycle+' · '+group.programmes.length+' reviewed programme references (selected CDOE/ODL/online scope)'}>
        <div className="space-y-4">
            <div className="rounded-xl border border-line bg-page p-3 text-sm leading-relaxed text-ink-soft">
                <p><strong className="text-ink">{group.sourceScope}.</strong> These are dated official source references, separate from stored course records and not a complete institution catalogue. Reviewed <time dateTime={institutionProspectusReviewedOn}>{institutionProspectusReviewedOn}</time>.</p>
                <p className="mt-2">Entry conditions, charges and current admission availability can change. Confirm the exact qualification, study mode, campus/centre, cycle and applicable category on the issuer site before applying or paying.</p>
                <div className="flex flex-wrap gap-x-4 pt-1">
                    <Source href={group.prospectusUrl}>Official prospectus</Source>
                    <Source href={group.admissionsUrl}>Official admissions portal</Source>
                    {!standalone&&<Link href={INSTITUTION_PROSPECTUS_ROUTE+'?institution='+encodeURIComponent(group.identity.sourceId)} className={sourceClass}>Open source reference directory</Link>}
                </div>
            </div>
            {view!=='fees'&&<div className="rounded-xl border border-line bg-white p-4">
                <h3 className="font-extrabold text-ink text-sm">{group.admissionNotice.label}</h3>
                {group.admissionNotice.milestones.length>0&&<dl className="mt-2 grid gap-2 sm:grid-cols-2">
                    {group.admissionNotice.milestones.map(m=><div key={m.label} className="rounded-lg border border-line p-3">
                        <dt className="text-xs text-ink-soft">{m.label}</dt>
                        <dd className="mt-1 font-bold text-navy-800"><time dateTime={m.date}>{m.date}</time></dd>
                    </div>)}
                </dl>}
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{group.admissionNotice.note}</p>
                <Source href={group.admissionNotice.url}>Check official notice</Source>
            </div>}
            {view!=='admissions'&&<div className="rounded-xl border border-line bg-muted/30 p-3 text-sm leading-relaxed text-ink-soft">
                <p><strong className="text-ink">Fee scope:</strong> {group.feeNote}</p>
                <p className="mt-1">Amounts are published source line items, not automatically additive. A stated total may include the separately listed installments/components. Do not add those twice.</p>
            </div>}
            <ul className="space-y-2">
                {group.programmes.map(row=><li key={programmeProspectusKey(row)} className="min-w-0 rounded-xl border border-line bg-white">
                    <details className="group min-w-0">
                        <summary className="cursor-pointer list-none p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700">
                            <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <h3 className="break-words text-sm font-extrabold text-ink sm:text-base">{row.title}{row.code&&<span className="ml-2 text-xs text-ink-soft">({row.code})</span>}</h3>
                                    <p className="mt-1 break-words text-xs text-ink-soft">{row.level} · {row.modes.join(' / ')} · {row.durationLabel}</p>
                                    {view==='fees'&&<p className="mt-2 break-words text-xs font-semibold text-navy-700">{row.fees[0].label}: {fmt(row.fees[0].amountINR)} · {row.fees[0].basis}</p>}
                                </div>
                                <span className="shrink-0 text-xs font-bold text-navy-700 group-open:hidden">View details +</span><span className="hidden shrink-0 text-xs font-bold text-navy-700 group-open:inline">Hide details −</span>
                            </div>
                        </summary>
                        <div className="min-w-0 space-y-3 border-t border-line px-4 pb-4 pt-3">
                            {view!=='fees'&&<>
                                <div><h4 className="text-xs font-bold text-ink-soft">Published eligibility (summary)</h4><p className="mt-1 text-sm leading-relaxed text-ink">{row.eligibility}</p></div>
                                <div><h4 className="text-xs font-bold text-ink-soft">Published route</h4><p className="mt-1 text-sm leading-relaxed text-ink">{row.admissionMethod}</p></div>
                                {row.medium&&<p className="text-sm text-ink-soft">Instruction medium: <strong>{row.medium}</strong></p>}
                                {row.examPattern&&<p className="text-sm text-ink-soft">Exam format: <strong>{row.examPattern}</strong></p>}
                            </>}
                            {view!=='admissions'&&<FeeDetails row={row}/>}
                            {row.note&&<p className="text-xs leading-relaxed text-ink-soft">{row.note}</p>}
                            <div className="flex flex-wrap gap-x-3">
                                {row.pdfPages.map(page=><Source key={page} href={group.prospectusUrl+'#page='+page}>Prospectus PDF p{page}</Source>)}
                                {row.programmeUrl&&<Source href={row.programmeUrl}>Official programme page</Source>}
                                {row.modeEvidenceUrl&&<Source href={row.modeEvidenceUrl}>Study mode evidence</Source>}
                            </div>
                        </div>
                    </details>
                </li>)}
            </ul>
            <p className="flex min-w-0 items-start gap-2 text-xs leading-relaxed text-ink-soft"><BookOpenCheck className="h-4 w-4 shrink-0 text-navy-700" aria-hidden="true"/>Only specifically reviewed source fields are shown. Other programmes, course fees and admissions information may exist; use the original issuer links.</p>
        </div>
    </SectionCard>;
}

export function InstitutionProspectusEvidence({college,view='courses'}:{
    college:Parameters<typeof matchInstitutionProspectus>[0];view?:View;
}){
    const group=matchInstitutionProspectus(college);
    return group?<InstitutionProspectusSection group={group} view={view}/>:null;
}
