import {SectionCard} from '@/components/shared/content-blocks';
import {getRankedCampusMediaReviewedOn,type RankedCampusMedia} from '@/lib/ranked-campus-media';

const labels:Record<string,string>={'photo-document':'Official photo document','photo-gallery':'Official photo-gallery page','campus-tour-page':'Official campus-tour page'};
export function RankedCampusMediaPanel({rows,licensedPreviewAvailable=false}:{rows:readonly RankedCampusMedia[];licensedPreviewAvailable?:boolean}){
    if(!rows.length)return null;
    return <SectionCard title="Official campus gallery and tour references" icon="Compass">
        <p className="text-sm leading-relaxed text-ink-soft">Open original institution pages or specific pages of official publications to explore campus visuals. Historical documents are labelled. {licensedPreviewAvailable?'These official references remain source-only; the independently licensed photograph is shown separately. The linked material is not copied or embedded.':'No independently licensed photo is verified for in-page display in this source set; nothing is copied, embedded or automatically downloaded.'} Photos and tours do not establish current facilities or availability.</p>
        <div className="mt-3 grid min-w-0 gap-3">
            {rows.map(row=><article key={row.sourceId} className="min-w-0 rounded-xl border border-line bg-white p-4">
                <p className="text-xs font-bold text-ink-soft">{labels[row.kind]}</p>
                <h3 className="mt-1 break-words text-sm font-extrabold text-navy-900">{row.title}</h3>
                <p className="mt-2 break-words text-sm leading-relaxed text-ink-soft">{row.sourceScope}</p>
                <p className="mt-1 text-xs text-ink-soft">Reviewed <time dateTime={getRankedCampusMediaReviewedOn(row)}>{getRankedCampusMediaReviewedOn(row)}</time>.</p>
                <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center break-words text-sm font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">Open institution source{row.kind==='photo-document'?' (PDF)':''}</a>
            </article>)}
        </div>
    </SectionCard>;
}
