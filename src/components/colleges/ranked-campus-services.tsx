import {SectionCard} from '@/components/shared/content-blocks';
import {rankedCampusServicesReviewedOn,type RankedCampusService} from '@/lib/ranked-campus-services';

export function RankedCampusServicesPanel({rows,reviewedOn=rankedCampusServicesReviewedOn}:{rows:readonly RankedCampusService[];reviewedOn?:string}){
    if(!rows.length)return null;
    return <SectionCard title="Official campus service references" icon="Building2">
        <p className="text-sm leading-relaxed text-ink-soft">Institution-issued descriptions, including historical material where marked. Current operation, room allotment, fees, service hours, accessibility and personal suitability are not independently verified. Check the institution directly. Reviewed <time dateTime={reviewedOn}>{reviewedOn}</time>.</p>
        <div className="mt-3 grid min-w-0 gap-3">
            {rows.map(row=><article key={row.sourceId} className="min-w-0 rounded-xl border border-line bg-white p-4">
                <h3 className="break-words text-sm font-extrabold text-navy-900">{row.sourceKind}</h3>
                <p className="mt-2 break-words text-xs font-semibold text-ink-soft">Source scope: {row.campusScope}</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{row.reviewNote}</p>
                <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center break-words text-sm font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">Open official campus information for {row.institutionName}</a>
            </article>)}
        </div>
    </SectionCard>;
}
