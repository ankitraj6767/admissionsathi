import { SectionCard } from '@/components/shared/content-blocks';
import { SafeLink } from '@/components/shared/safe-link';
import { matchRankedProgrammeFeeReview,RANKED_PROGRAMME_FEE_REVIEWED_ON,type RankedProgrammeFeeReference } from '@/lib/ranked-programme-fee-review';

type College=Parameters<typeof matchRankedProgrammeFeeReview>[0];
type Fee=RankedProgrammeFeeReference['feeSchedules'][number]['facts'][number];
const money=(value:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(value);
const link='inline-flex min-h-11 items-center text-xs font-semibold text-navy-700 underline underline-offset-4';
function FeeRow({fact}:{fact:Fee}){
    return <div className="grid gap-1 border-b border-line py-2 last:border-0 sm:grid-cols-[1fr_auto]">
        <dt className="min-w-0"><span className="block font-semibold text-ink">{fact.label}</span><span className="block text-xs text-ink-soft">{fact.basis} · {fact.category}</span>
            {fact.issuerPrintedAggregate?<span className="block text-xs font-bold text-amber-800">Printed subtotal/total — already includes listed charges; do not add again.</span>:null}
            {fact.notes?<span className="block text-xs text-ink-soft">{fact.notes}</span>:null}
            {fact.refundable!==undefined?<span className="block text-xs text-ink-soft">{fact.refundable?'Refundable as stated':'Non-refundable as stated'}</span>:null}
        </dt>
        <dd className="font-extrabold tabular-nums text-navy-900">{money(fact.amount)}</dd>
    </div>;
}
export function RankedProgrammeFeeReview({college,activeProgrammeCount,view}:{college:College;activeProgrammeCount:number|null;view:'courses'|'admissions'|'fees'}){
    const match=matchRankedProgrammeFeeReview(college,activeProgrammeCount);if(!match)return null;
    const {group,withheld}=match;
    const programmes=view==='fees'?group.programmes.filter(p=>p.feeSchedules.length):group.programmes;
    if(!programmes.length&&!(view==='fees'&&withheld.some(w=>w.source)))return null;
    return <SectionCard id="ranked-programme-fee-review" title={view==='fees'?'Official programme fee references':view==='admissions'?'Official programme admission references':'Official programme references'} icon="BookOpenCheck"
        description="Issuer evidence for this exact institution; separate from recorded catalogue fields.">
        <p className="mb-3 rounded-xl border border-line bg-muted/30 p-3 text-sm leading-relaxed text-ink-soft">Reviewed <time dateTime={RANKED_PROGRAMME_FEE_REVIEWED_ON}>28 December 2026</time>. These are source references, not active catalogue mappings, a live admission offer or an independently verified current full cost. Official page text reviewed; source file bytes not independently pinned.</p>
        <div className="space-y-3">{programmes.map(p=><article key={p.title} className="min-w-0 space-y-2 rounded-xl border border-line bg-white p-4">
            <h3 className="break-words font-extrabold text-ink">{p.title}</h3>
            {view!=='fees'&&<p className="text-sm text-ink-soft">{p.level} · {p.duration} · {p.mode}</p>}
            {view==='courses'&&<div className="flex flex-wrap gap-x-3">{[...new Map(p.programmeSources.map(s=>[s.url,s])).values()].map((s,index)=><SafeLink key={s.url} href={s.url} className={link}>Official programme source {index+1}</SafeLink>)}</div>}
            {view==='admissions'&&<div className="space-y-1 text-sm leading-relaxed text-ink-soft">
                <p className="font-semibold text-ink">Admission cycle: {p.admissionReference.cycle} · {p.admissionReference.status.startsWith('historical')?'Historical reference':'Announced reference — recheck issuer'}</p>
                <p>{p.admissionReference.route}</p>
                {p.admissionReference.applicationFee?<p>Application/registration fee only: <strong className="text-navy-900">{money(p.admissionReference.applicationFee.amount)}</strong> · non-refundable as stated · separate from academic fees.</p>:null}
                {p.admissionReference.tentativeRegistrationCloses?<p>Tentative institute registration close: <time dateTime={p.admissionReference.tentativeRegistrationCloses}>{new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true}).format(new Date(p.admissionReference.tentativeRegistrationCloses))} IST</time>. Recheck issuer.</p>:null}
                {p.admissionReference.publishedLastDate?<p>Published brochure last date: <time dateTime={p.admissionReference.publishedLastDate}>{new Intl.DateTimeFormat('en-IN',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'}).format(new Date(p.admissionReference.publishedLastDate))}</time>. Recheck issuer.</p>:null}
                <SafeLink href={p.admissionReference.source.url} className={link}>Official admission source</SafeLink>
            </div>}
            {view==='fees'&&p.feeSchedules.map(s=><details key={s.cycle} className="rounded-lg border border-line p-3" open>
                <summary className="cursor-pointer font-bold text-ink">{s.cycle} · {s.status==='announced'?'Announced academic schedule':'Prior intake / historical reference'}</summary>
                <p className="mt-2 text-sm text-ink-soft">{s.note}</p>
                <dl className="text-sm">{s.facts.map(f=><FeeRow key={[f.label,f.basis,f.category].join('|')} fact={f}/>)}</dl>
                <SafeLink href={s.source.url} className={link}>Official fee schedule</SafeLink>
            </details>)}
            {view!=='fees'&&<p className="text-xs text-ink-soft">{p.note}</p>}
        </article>)}</div>
        {view==='fees'&&withheld.map(w=><div key={w.scope} className="mt-3 rounded-xl border border-dashed border-line p-3 text-sm text-ink-soft"><strong className="text-ink">{w.scope}</strong><p>{w.reason}</p>{w.source?<SafeLink href={w.source.url} className={link}>Official historical fee reference (amount not shown)</SafeLink>:null}</div>)}
    </SectionCard>;
}
