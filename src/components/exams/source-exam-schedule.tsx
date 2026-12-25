import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { examDateRange, examDateSource, type PublicExamDate } from '@/lib/exam-calendar-display';

export function SourceExamSchedule({dates,title='Examination schedule'}:{dates:PublicExamDate[];title?:string}){
    return <SectionCard title={title} icon="CalendarDays">
        <p className="mb-3 text-sm text-ink-soft">Dates are shown in Indian Standard Time where the issuer specifies a time. Published schedules may change; check the linked notice and your admit card.</p>
        <ul className="divide-y divide-line">
            {dates.map((date,index)=>{
                const source=examDateSource(date);
                return <li key={String(date._id??index)} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    <div><p className="text-sm font-semibold text-ink">{date.event}</p>{date.sessionLabel?<p className="text-xs text-ink-soft">{date.sessionLabel}</p>:null}
                        {source?<p className="mt-1 text-xs text-ink-soft"><a href={source.url} className="font-semibold text-navy-600 underline" rel="noopener noreferrer">Issuer notice</a> · {source.reviewed}</p>:null}</div>
                    <div className="flex flex-wrap items-center gap-2 text-sm text-ink-soft"><span>{examDateRange(date)}</span>
                        {date.isTentative?<Badge tone="amber">Tentative</Badge>:source?<Badge tone="green">Issuer schedule</Badge>:<Badge tone="neutral">Verify date</Badge>}
                    </div>
                </li>;
            })}
        </ul>
    </SectionCard>;
}
