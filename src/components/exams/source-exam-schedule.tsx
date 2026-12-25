import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { SafeLink } from '@/components/shared/safe-link';
import { examCalendarPhase, examDateRange, examDateSource, formatExamDate, type ExamCalendarPhase, type PublicExamDate } from '@/lib/exam-calendar-display';

const GROUPS: { phase: ExamCalendarPhase; title: string }[] = [
    { phase: 'today', title: 'Today or within the listed date range' },
    { phase: 'future', title: 'Later listed dates' },
    { phase: 'past', title: 'Earlier listed dates' },
    { phase: 'unknown', title: 'Dates requiring clarification' },
];

export function SourceExamSchedule({ dates, title = 'Examination schedule', asOf = new Date() }: { dates: PublicExamDate[]; title?: string; asOf?: Date }) {
    const rows = dates.map((date, index) => ({ date, index, source: examDateSource(date), phase: examCalendarPhase(date.startDate, date.endDate, asOf) }));
    return <SectionCard title={title} icon="CalendarDays">
        <p className="mb-3 text-sm leading-relaxed text-ink-soft">Grouped by calendar day as of <strong>{formatExamDate(asOf)} IST</strong>. These are listed dates, not a live confirmation that registration is open, an exam was held, or results were released. Exact times appear only where the issuer specifies them; confirm the latest notice and your admit card.</p>
        {GROUPS.map(({ phase, title: groupTitle }) => {
            const group = rows.filter((row) => row.phase === phase);
            if (!group.length) return null;
            return <div key={phase} className="mb-4 last:mb-0">
                <h3 className="mb-2 flex flex-wrap items-center gap-2 text-sm font-extrabold text-navy-900">{groupTitle}<Badge tone="neutral">{group.length}</Badge></h3>
                <ul className="space-y-2">
                    {group.map(({ date, source, index }) => <li key={String(date._id ?? index)} className="grid min-w-0 gap-3 rounded-xl border border-line bg-white p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                        <div className="min-w-0">
                            <p className="break-words text-sm font-semibold text-ink">{date.event}</p>
                            {date.sessionLabel ? <p className="break-words text-xs text-ink-soft">{date.sessionLabel}</p> : null}
                            {source ? <div className="mt-1 text-xs text-ink-soft"><SafeLink href={source.url} className="inline-flex min-h-11 font-bold text-navy-700 underline underline-offset-2">Issuer notice</SafeLink><p>{source.kind === 'structured' ? 'Source checked' : 'Reviewed'} {source.reviewed}</p></div> : <p className="mt-1 text-xs text-ink-soft">Catalogue date · issuer source not recorded.</p>}
                        </div>
                        <div className="min-w-0">
                            <p className="break-words text-sm font-bold text-navy-900">{examDateRange(date)}</p>
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                {date.isTentative ? <Badge tone="amber">Tentative</Badge> : null}
                                <Badge tone={source ? 'navy' : 'neutral'}>{source ? source.kind === 'structured' ? 'Source-linked catalogue date' : 'Issuer schedule' : 'Verify date'}</Badge>
                                {phase === 'unknown' && <Badge tone="amber">Check date range</Badge>}
                            </div>
                        </div>
                    </li>)}
                </ul>
            </div>;
        })}
    </SectionCard>;
}
