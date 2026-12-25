import { SectionCard } from '@/components/shared/content-blocks';
import { SafeLink } from '@/components/shared/safe-link';
import { formatRankNeutralFeeAmount, type RankNeutralFeeReference } from '@/lib/rank-neutral-programme-fee-references';

export function RankNeutralProgrammeFeeReferences({rows,reviewedOn}:{rows:readonly RankNeutralFeeReference[];reviewedOn?:string}){
    if(!rows.length)return null;
    return <SectionCard id="official-fee-schedules" title="Official programme fee references (source-only)" icon="IndianRupee" description="These selected fee components come from institution-issued documents, not stored catalogue programme records or recorded fee amounts. Other charges may apply. Do not add or annualise the amounts; check the latest issuer notice before paying.">
        <div className="space-y-4">{rows.map(row=><article key={row.sourceId+row.programmeName+row.academicCycle} className="rounded-2xl border border-line bg-muted/30 p-4">
            <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-ink">{row.programmeName}</h3>
                <span className={row.historical?'rounded-full bg-orange-50 px-2.5 py-1 text-xs font-bold text-orange-700':'rounded-full bg-navy-50 px-2.5 py-1 text-xs font-bold text-navy-700'}>{row.historical?'Historical schedule · ':''}{row.academicCycle}</span></div>
            <p className="mt-1 text-xs text-ink-soft">{row.sourceScope}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">{row.facts.map((fact,index)=><div key={index} className="min-w-0 rounded-xl border border-line bg-white p-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2"><h4 className="text-sm font-bold text-ink">{fact.label}</h4><p className="font-extrabold tabular-nums text-navy-900">{formatRankNeutralFeeAmount(fact.amount)}</p></div>
                <p className="mt-1 text-xs font-semibold text-navy-700">{fact.period} · {fact.currency}</p>
                <p className="mt-1 text-xs text-ink-soft">Applies to: {fact.category}</p>
                {fact.provisional&&<p className="mt-1 text-xs font-bold text-orange-700">Provisional; subject to revision</p>}
                {fact.refundable!==undefined&&<p className="mt-1 text-xs text-ink-soft">{fact.refundable?'Refundable subject to issuer terms':'Non-refundable as published'}</p>}
                {fact.notes&&<p className="mt-1 text-xs leading-relaxed text-ink-soft">{fact.notes}</p>}
            </div>)}</div>
            <ul className="mt-3 space-y-1 rounded-lg border border-line bg-white p-3 text-xs leading-relaxed text-ink-soft">{row.sourceNotes.map(note=><li key={note}>{note}</li>)}</ul>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1"><SafeLink href={row.sourceUrl} className="min-h-10 text-sm font-bold text-navy-700 underline">Official fee document</SafeLink><SafeLink href={row.programmeSourceUrl} className="min-h-10 text-sm font-bold text-navy-700 underline">Programme reference</SafeLink></div>
            {reviewedOn&&<p className="text-xs text-ink-soft">Reviewed <time dateTime={reviewedOn}>{reviewedOn}</time>.</p>}
        </article>)}</div>
    </SectionCard>;
}
