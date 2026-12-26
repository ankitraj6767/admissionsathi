import { SectionCard } from '@/components/shared/content-blocks';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { matchNmcPgProgrammes } from '@/lib/nmc-pg-profile-evidence';
import { NMC_PG_SOURCE,NBEMS_NEET_PG_SOURCE,MCC_PG_COUNSELLING_SOURCE } from '@/lib/nmc-pg-source';
type College=Parameters<typeof matchNmcPgProgrammes>[0];
const link='inline-flex min-h-11 items-center text-xs font-semibold text-navy-700 underline underline-offset-4';
export function NmcPgProgrammeEvidence({college,view='courses'}:{college:College;view?:'courses'|'admissions'}){
    const m=matchNmcPgProgrammes(college);
    if(!m)return null;
    return <SectionCard id="nmc-pg-programmes" title={view==='admissions'?'Official medical PG admission information':'Official medical PG programme evidence'} icon="BookOpenCheck" description={'2026–27 · '+m.rows.length+' reviewed NMC programme rows'}>
        <div className="space-y-3">
            <p className="rounded-xl border border-line bg-muted/30 p-3 text-sm leading-relaxed text-ink-soft"><strong>Regulatory reference:</strong> {m.sourceInstitution} · NMC code {m.code}. The NMC updated matrix states approved intake on 6 November 2026, subject to subsequent revision. This is not present counselling availability, an open application or a candidate eligibility decision.</p>
            {view==='admissions'&&<aside className="rounded-xl border border-line bg-white p-3 text-sm leading-relaxed text-ink-soft">
                <p><strong>General medical PG route:</strong> NBEMS identifies NEET-PG as the entrance examination for applicable MD, MS and PG diploma admissions. Eligibility generally includes a recognized MBBS degree or provisional pass certificate, medical registration and completion of the mandatory internship by the session-specific deadline, subject to the official bulletin.</p>
                <p className="mt-2">MCC handles the applicable All India and specified institutional quotas; other seats follow their respective authorized counselling routes. Confirm the exact institution, programme, quota, dates, fees, bonds and eligibility with the current issuer. The matrix itself does not designate the counselling authority for individual rows.</p>
                <div className="flex flex-wrap gap-x-3"><a className={link} href={NBEMS_NEET_PG_SOURCE} target="_blank" rel="noopener noreferrer">NBEMS exam information</a><a className={link} href={MCC_PG_COUNSELLING_SOURCE} target="_blank" rel="noopener noreferrer">MCC PG counselling</a></div>
            </aside>}
            <details className="rounded-xl border border-line bg-white p-3" open={view==='courses'?true:undefined}>
                <summary className="cursor-pointer font-semibold text-ink">Source programme rows ({m.rows.length})</summary>
                <dl className="mt-2 divide-y divide-line">
                    {m.rows.map(r=><div key={r.serial} className="py-2.5"><dt className="break-words text-sm font-semibold text-ink">{r.programme}</dt>
                        <dd className="text-xs text-ink-soft">{r.type} · {r.seats} approved seats at snapshot date</dd><dd><a className={link} href={NMC_PG_SOURCE+'#page='+r.page} target="_blank" rel="noopener noreferrer">PDF p{r.page} · row {r.serial}</a></dd></div>)}
                </dl>
            </details>
            <p className="text-xs leading-relaxed text-ink-soft">No tuition, duration, curriculum, cutoff, current recognition, or availability is inferred from this matrix.</p>
            <div className="flex flex-wrap gap-x-3"><a className={link} href={NMC_PG_SOURCE} target="_blank" rel="noopener noreferrer">Official NMC source</a><Link className={link} href={m.explorer}>Search this institution in the official matrix</Link></div>
        </div>
    </SectionCard>;
}
