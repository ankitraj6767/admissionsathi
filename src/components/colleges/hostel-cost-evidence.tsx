import { SectionCard } from '@/components/shared/content-blocks';
import { SafeLink } from '@/components/shared/safe-link';
import { hostelCostBasisLabels,hostelCostReviewedOn,type HostelCostSchedule } from '@/lib/hostel-cost-evidence';
const inr=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0});
const statusLabels={published:'Published period reference',historical:'Historical period – not current charges',provisional:'Provisional – subject to approval'};
export function HostelCostEvidence({rows}:{rows:readonly HostelCostSchedule[]}) {
    if(!rows.length||!hostelCostReviewedOn)return null;
    return (
        <SectionCard title="Official hostel and mess cost references" icon="IndianRupee">
            <div className="space-y-3">
                <p className="text-sm leading-relaxed text-ink-soft">
                    Institution-published fee components for specific periods, student categories and residences.
                    These are separate source references, not additive to programme fee totals or estimates of total living expenses.
                    Some components overlap; different categories and meal options are alternatives. Room allotment, availability and final payable fees are not established by these schedules.
                    Reviewed <time dateTime={hostelCostReviewedOn}>{hostelCostReviewedOn}</time>.
                </p>
                <ul className="grid gap-3">
                    {rows.map(row=>(
                        <li key={row.sourceId+row.category+row.period} className="rounded-xl border border-line bg-white p-3 sm:p-4">
                            <p className="text-xs font-bold text-navy-700">{statusLabels[row.status]} · AY {row.academicYear}</p>
                            <h3 className="mt-1 text-sm font-extrabold text-ink">{row.category}</h3>
                            <p className="mt-1 text-xs font-semibold text-ink-soft">{row.period}</p>
                            <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                                {row.facts.map(f=>(
                                    <div key={f.label} className="rounded-lg border border-line px-3 py-2">
                                        <dt className="text-xs font-semibold text-ink-soft">{f.label}</dt>
                                        <dd className="mt-1 text-base font-extrabold text-ink">{inr.format(f.amount)} <span className="text-xs font-medium text-ink-soft">· {hostelCostBasisLabels[f.basis]}</span></dd>
                                        <dd className="mt-1 text-xs leading-relaxed text-ink-soft">{f.refundable===true?'Refundable under issuer terms. ':f.refundable===false?'Non-refundable per issuer. ':''}{f.note}</dd>
                                    </div>
                                ))}
                            </dl>
                            <p className="mt-3 text-xs leading-relaxed text-ink-soft">{row.notes}</p>
                            <SafeLink href={row.sourceUrl} className="mt-3 text-sm font-semibold text-navy-700 underline underline-offset-2">Official schedule: {row.sourceSection}</SafeLink>
                        </li>
                    ))}
                </ul>
            </div>
        </SectionCard>
    );
}
