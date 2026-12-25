import {SectionCard} from '@/components/shared/content-blocks';
import {SafeLink} from '@/components/shared/safe-link';
import {nongovernmentRegulatedEvidenceLabels,nongovernmentRegulatedProgrammeReviewedOn,type NongovernmentRegulatedProgrammeEvidence} from '@/lib/nongovernment-regulated-programme-evidence';
export function NongovernmentRegulatedProgrammeEvidence({rows}:{rows:readonly NongovernmentRegulatedProgrammeEvidence[]}){
    if(!rows.length)return null;
    return <SectionCard title="Official programme admission policy and regulator references" icon="BookOpen" description="Source-only excerpts for the named degree and campus. A dated historical suitability or extension record is not verification of current recognition, seats, admission eligibility or professional registration.">
        <ul className="space-y-4">{rows.map(row=><li key={row.sourceId+row.programmeName} className="rounded-2xl border border-line bg-muted/30 p-4">
            <p className="text-xs font-bold text-navy-700">{row.regulator} · {nongovernmentRegulatedEvidenceLabels[row.evidenceKind]}</p>
            <h3 className="mt-1 text-base font-extrabold text-ink">{row.programmeName}</h3>
            <p className="mt-1 text-xs font-semibold text-ink-soft">{row.cycleLabel}</p>
            <p className="mt-3 text-sm leading-relaxed text-ink">{row.summary}</p>
            <p className="mt-3 rounded-xl border border-line bg-white p-3 text-xs leading-relaxed text-ink-soft"><strong>What is not established: </strong>{row.limitation}</p>
            <p className="mt-2 text-xs text-ink-soft">{row.sourceLocator}</p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                <SafeLink href={row.issuerPolicyUrl} className="min-h-11 font-semibold text-navy-700 underline">Institution policy</SafeLink>
                {row.additionalIssuerUrl&&<SafeLink href={row.additionalIssuerUrl} className="min-h-11 font-semibold text-navy-700 underline">Related institution policy</SafeLink>}
                <SafeLink href={row.regulatorEvidenceUrl} className="min-h-11 font-semibold text-navy-700 underline">Regulator evidence</SafeLink>
                <SafeLink href={row.regulatorVerificationUrl} className="min-h-11 font-semibold text-navy-700 underline">Verify with regulator</SafeLink>
            </div>
            {nongovernmentRegulatedProgrammeReviewedOn&&<p className="mt-1 text-xs text-ink-soft">Reviewed <time dateTime={nongovernmentRegulatedProgrammeReviewedOn}>{nongovernmentRegulatedProgrammeReviewedOn}</time>.</p>}
        </li>)}</ul>
    </SectionCard>;
}
