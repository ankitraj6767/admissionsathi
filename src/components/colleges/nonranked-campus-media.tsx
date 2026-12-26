import {SectionCard} from '@/components/shared/content-blocks';
import {nonrankedCampusMediaReviewedOn,type NonrankedCampusMediaReference} from '@/lib/nonranked-campus-references';

const labels:Record<string,string>={'photo-document':'Official photo document','photo-gallery':'Official campus photo page','campus-tour-page':'Official virtual-tour reference','institution-video-page':'Official institutional video reference'};
export function NonrankedCampusMediaPanel({rows,reviewedOn=nonrankedCampusMediaReviewedOn}:{rows:readonly NonrankedCampusMediaReference[];reviewedOn?:string}){
    if(!rows.length)return null;
    return <SectionCard title="Official campus gallery and tour references" icon="Compass">
        <p className="text-sm leading-relaxed text-ink-soft">Explore original institution pages and historical photo publications. No image reuse licence is verified in this source set; no photo, video or player is copied, embedded or automatically loaded here. Source images and tours do not establish present-day amenities, access or availability. Reviewed <time dateTime={reviewedOn}>{reviewedOn}</time>.</p>
        <div className="mt-3 grid min-w-0 gap-3">
            {rows.map(row=><article key={row.sourceId} className="min-w-0 rounded-xl border border-line bg-white p-4">
                <p className="text-xs font-bold text-ink-soft">{labels[row.kind]}</p>
                <h3 className="mt-1 break-words text-sm font-extrabold text-navy-900">{row.title}</h3>
                <p className="mt-2 break-words text-sm leading-relaxed text-ink-soft">{row.sourceScope}</p>
                <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center break-words text-sm font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">Open institution source{row.kind==='photo-document'?' (PDF)':''}</a>
            </article>)}
        </div>
    </SectionCard>;
}
