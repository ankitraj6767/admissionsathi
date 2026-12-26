import {SectionCard} from '@/components/shared/content-blocks';
import {rankedAdmissionNoticesReviewedOn,type RankedAdmissionNotice} from '@/lib/ranked-admission-notices';

const format=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const pretty=(date:string)=>format.format(new Date(date+'T00:00:00Z'));
const qualifier:Record<string,string>={published:'Published date',revised:'Revised date',tentative:'Tentative',conditional:'Conditional'};
export function RankedAdmissionNoticesPanel({rows}:{rows:readonly RankedAdmissionNotice[]}){
    if(!rows.length)return null;
    return <SectionCard title="Official programme admission notices" icon="CalendarDays">
        <p className="text-sm leading-relaxed text-ink-soft">Institution-issued notice dates for the programme and round shown. Historical, revised, tentative and conditional schedules are labelled. These snapshots are not live application availability, individual selection or eligibility. Always check the latest official source. Reviewed <time dateTime={rankedAdmissionNoticesReviewedOn}>{pretty(rankedAdmissionNoticesReviewedOn)}</time>.</p>
        <div className="mt-3 grid min-w-0 gap-3">
            {rows.map(row=><article key={row.sourceId} className="min-w-0 rounded-xl border border-line bg-white p-4">
                <h3 className="break-words text-sm font-extrabold text-navy-900">{row.programme}</h3>
                <p className="mt-2 break-words text-xs font-semibold text-ink-soft">{row.cycle} · {row.noticeState}</p>
                <p className="mt-2 break-words text-sm leading-relaxed text-ink-soft">{row.sourceScope}</p>
                {row.events.length>0?<ul className="mt-3 divide-y divide-line rounded-lg border border-line">
                    {row.events.map(event=><li key={event.label+event.date} className="grid min-w-0 gap-1 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                        <span className="break-words text-sm font-semibold text-ink">{event.label}</span>
                        <span className="text-sm"><time dateTime={event.date}>{pretty(event.date)}</time>{event.endDate&&<> to <time dateTime={event.endDate}>{pretty(event.endDate)}</time></>}<span className="block text-xs font-semibold text-ink-soft">{qualifier[event.qualifier]}</span></span>
                    </li>)}
                </ul>:<p className="mt-3 text-sm font-semibold text-ink-soft">Institution application dates not announced in this source.</p>}
                <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center break-words text-sm font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">Open official programme notice</a>
            </article>)}
        </div>
    </SectionCard>;
}
