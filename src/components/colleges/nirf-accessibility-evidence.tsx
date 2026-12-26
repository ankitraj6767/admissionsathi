import { SectionCard } from '@/components/shared/content-blocks';
import { nirfAccessibilityReviewedOn,type NirfAccessibilityEvidence } from '@/lib/nirf-accessibility-evidence';

export function NirfAccessibilityPanel({evidence}:{evidence:NirfAccessibilityEvidence|null}){
    if(!evidence)return null;
    const entries=[
        ['Buildings with lifts or ramps',evidence.liftsRampsResponse],
        ['Provision for walking aids, including wheelchairs and transport between buildings',evidence.walkingAidsAndTransportResponse],
        ['Buildings with specially designed accessible toilets',evidence.accessibleToiletsResponse],
    ];
    return <SectionCard title="Historical accessibility disclosure" icon="Info" description={`Institution-submitted NIRF ${evidence.submissionEdition} · ${evidence.sourceCategory}`}>
        <p className="text-sm leading-relaxed text-ink-soft">The institution gave the following responses in its historical NIRF accessibility questionnaire. These are institution-reported answers, not independently audited accessibility of every building, accommodation or current services.</p>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {entries.map(([label,value])=><div key={label} className="min-w-0 rounded-xl border border-line bg-white p-3"><dt className="text-xs font-semibold text-ink-soft">{label}</dt><dd className="mt-1 break-words text-sm font-extrabold text-navy-900">{value}</dd></div>)}
        </dl>
        {evidence.facultyMembersEntered!==null?<p className="mt-3 rounded-xl border border-line bg-muted/30 p-3 text-sm text-ink-soft"><strong className="text-ink">Faculty records entered in the same submission:</strong> {evidence.facultyMembersEntered.toLocaleString('en-IN')}. This is the count entered into the NIRF form, not independently verified current faculty strength.</p>:null}
        <p className="mt-3 text-xs leading-relaxed text-ink-soft">Confirm your specific accessibility needs, building access and arrangements with the institution before enrolment. Reviewed {nirfAccessibilityReviewedOn} · Source ID: {evidence.sourceId}</p>
        <a href={evidence.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center break-words text-sm font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">Open official NIRF accessibility and faculty disclosure (PDF)</a>
    </SectionCard>;
}
