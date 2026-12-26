import {SectionCard} from '@/components/shared/content-blocks';
import {institutionScholarshipSourcesCohort3ReviewedOn,type InstitutionScholarshipSourceCohort3} from '@/lib/institution-scholarship-sources-cohort3';

export function AdditionalInstitutionScholarshipSources({rows,reviewedOn=institutionScholarshipSourcesCohort3ReviewedOn}:{rows:readonly InstitutionScholarshipSourceCohort3[];reviewedOn?:string}){
    if(!rows.length)return null;
    return <SectionCard title="Official institution financial aid references" icon="Award">
        <p className="text-sm leading-relaxed text-ink-soft">Direct institution-issued information and support links, separate from our scholarship catalogue. The source scope is shown below, including historical notices. No current award, application availability, monetary assistance or personal eligibility is guaranteed. Reviewed <time dateTime={reviewedOn}>{reviewedOn}</time>.</p>
        <div className="mt-3 grid min-w-0 gap-3">
            {rows.map(row=><article key={row.sourceId} className="min-w-0 rounded-xl border border-line bg-white p-4">
                <h3 className="break-words text-sm font-extrabold text-navy-900">{row.sourceKind}</h3>
                <p className="mt-2 break-words text-xs font-semibold text-ink-soft">Source scope: {row.cycleLabel}</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{row.reviewNote}</p>
                <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center break-words text-sm font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">Open official information for {row.institutionName}</a>
            </article>)}
        </div>
    </SectionCard>;
}
