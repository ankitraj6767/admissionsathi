import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {BitsatFinalCutoffRows} from '@/components/predictors/bitsat-final-cutoff-rows';
import {buildMetadata} from '@/lib/seo/metadata';
import {BITSAT_CUTOFF_SOURCE,BITSAT_ADMISSIONS_RULES,getBitsatFinalCutoffEvidence} from '@/lib/bitsat-final-cutoff-evidence';

export const metadata:Metadata=buildMetadata({
    title:'BITSAT Historical Final Cutoff Scores | 2025 & 2026',
    description:'Compare official final BITSAT cutoff scores out of 390 for exact Pilani, K K Birla Goa and Hyderabad campus programmes. Historical thresholds, not a rank prediction or an admission guarantee.',
    path:'/bitsat-historical-cutoffs',
});

export default function BitsatHistoricalCutoffsPage(){
    const {pairs,counts}=getBitsatFinalCutoffEvidence();
    return <>
        <PageHeader eyebrow="Official BITS admission evidence" title="BITSAT historical final cutoff scores"
            description="2025–26 and 2026–27 · Published final cutoffs · Pilani, K K Birla Goa and Hyderabad"
            breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'BITSAT historical cutoffs'}]}/>
        <div className="shell space-y-5 py-6">
            <section aria-label="Source coverage" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[[counts.prior,'2025–26 cutoff rows'],[counts.current,'2026–27 cutoff rows'],[counts.paired,'Exact two-cycle records'],[3,'Official campuses']].map(([number,label])=>(
                        <div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{number}</p><p className="mt-1 text-xs font-semibold text-ink-soft">{label}</p></div>
                    ))}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">The BITS admissions archive explicitly describes these as final cutoff scores for the published academic sessions, out of 390 marks. It does not provide opening ranks or intermediate iteration cutoffs here. The issuer also describes a PCM-based tie-break when candidates with equal BITSAT scores compete for limited seats. Verify the current brochure for eligibility and the relevant admission route.</p>
                <p className="mt-2 text-sm text-ink-soft">Two programme/campus records are listed only in 2026–27. Missing prior archive records are not treated as zero or proof that a programme was unavailable. No previous or current score, rank, admission odds or seat is inferred from missing evidence.</p>
                <div className="mt-3 flex flex-wrap gap-3">
                    <a href={BITSAT_CUTOFF_SOURCE} className="inline-flex min-h-11 items-center font-bold text-navy-700 underline" target="_blank" rel="noopener noreferrer">Official final cutoff archive ↗</a>
                    <a href={BITSAT_ADMISSIONS_RULES} className="inline-flex min-h-11 items-center font-bold text-navy-700 underline" target="_blank" rel="noopener noreferrer">Official admissions FAQs ↗</a>
                </div>
            </section>
            <BitsatFinalCutoffRows pairs={pairs} sourceUrl={BITSAT_CUTOFF_SOURCE}/>
            <Link href="/rank-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Back to official rank and score evidence →</Link>
        </div>
    </>;
}
