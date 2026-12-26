import {SectionCard} from '@/components/shared/content-blocks';
import {Badge} from '@/components/ui/primitives';
import {nonrankedAdmissionHandbookReviewedOn,type NonrankedAdmissionHandbookReference} from '@/lib/nonranked-admission-handbook-references';

export function NonrankedAdmissionHandbookReferencePanel({reference:r}:{reference:NonrankedAdmissionHandbookReference}){
    const labels:Record<string,string>={prospectus:'Official prospectus','prospectus-index':'Prospectus and guideline index','reporting-guide':'Reporting instructions','admission-guidance':'Admission guidance'};
    return <SectionCard title="Official admission guidance" icon="FileText" description="Institution-published reference for the stated programme scope.">
        <div className="flex flex-wrap gap-2"><Badge tone="neutral">{labels[r.kind]}</Badge><Badge tone="neutral">{r.cycle==='Not dated on source'?'Undated guidance':`Cycle ${r.cycle}`}</Badge></div>
        <h3 className="mt-4 font-extrabold text-ink">{r.programmeScope}</h3>
        <p className="mt-2 text-sm leading-relaxed text-ink">{r.summary}</p>
        <p className="mt-3 rounded-xl border border-line bg-muted/30 p-3 text-xs leading-relaxed text-ink-soft">{r.limitation} This reference does not determine eligibility, current admission availability or seat allotment.</p>
        <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block min-h-11 break-words font-semibold text-navy-700 underline underline-offset-2">Open institution’s official guidance</a>
        <p className="text-xs text-ink-soft">Source reviewed {nonrankedAdmissionHandbookReviewedOn}</p>
    </SectionCard>;
}
