import {SectionCard} from '@/components/shared/content-blocks';
import {rankedContactReferencesReviewedOn,type RankedContactReference} from '@/lib/ranked-contact-references';

export function RankedContactReferencesPanel({rows}:{rows:readonly RankedContactReference[]}){
    if(!rows.length)return null;
    return <SectionCard title="Official institution enquiry references" icon="Phone">
        <p className="text-sm leading-relaxed text-ink-soft">Public institutional office contacts and reference pages. Programme and historical session scopes are shown below. Confirm the latest contact and programme information on the official source; response, application availability and admission are not guaranteed. Reviewed <time dateTime={rankedContactReferencesReviewedOn}>{rankedContactReferencesReviewedOn}</time>.</p>
        <div className="mt-3 grid min-w-0 gap-3">
            {rows.map(row=><article key={row.sourceId} className="min-w-0 rounded-xl border border-line bg-white p-4">
                <h3 className="break-words text-sm font-extrabold text-navy-900">{row.label}</h3>
                <p className="mt-2 break-words text-xs font-semibold text-ink-soft">Source scope: {row.sourceScope}</p>
                {(row.email||row.phone)&&<dl className="mt-3 grid gap-2 text-sm text-ink">
                    {row.email&&<div className="min-w-0"><dt className="font-bold">Office email</dt><dd className="break-all">{row.email}</dd></div>}
                    {row.phone&&<div><dt className="font-bold">Office landline</dt><dd className="break-words">{row.phone}</dd></div>}
                </dl>}
                {!row.email&&!row.phone&&<p className="mt-2 text-sm text-ink-soft">Use the official contact page below; no individual contact details are reproduced.</p>}
                <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center break-words text-sm font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">Open official contact information for {row.institutionName}</a>
            </article>)}
        </div>
    </SectionCard>;
}
