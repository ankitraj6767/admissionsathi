import {SectionCard} from '@/components/shared/content-blocks';
import {SafeLink} from '@/components/shared/safe-link';
import {nonrankedStudentSupportReviewedOn,type NonrankedStudentSupportReference} from '@/lib/nonranked-student-support-references';

export function NonrankedStudentSupportReferencesPanel({rows}:{rows:readonly NonrankedStudentSupportReference[]}){
    const facilities=rows.filter(r=>r.section==='facility');
    if(!facilities.length)return null;
    return <SectionCard title="Official student support references" icon="FileText">
        <p className="text-sm leading-relaxed text-ink-soft">Institution-issued academic and administrative sources. A reference does not establish current service access, accommodation availability, personal eligibility or financial assistance. Reviewed <time dateTime={nonrankedStudentSupportReviewedOn}>{nonrankedStudentSupportReviewedOn}</time>.</p>
        <div className="mt-3 grid gap-3">{facilities.map(r=><article key={r.sourceId} className="min-w-0 rounded-xl border border-line bg-white p-4">
            <h3 className="break-words text-sm font-extrabold text-ink">{r.sourceKind}</h3>
            <p className="mt-2 text-xs font-semibold text-ink-soft">Source scope: {r.cycleLabel}</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{r.reviewNote}</p>
            <SafeLink href={r.sourceUrl} className="mt-2 min-h-11 text-sm font-bold text-navy-700 underline underline-offset-4">Open official information</SafeLink>
        </article>)}</div>
    </SectionCard>;
}
