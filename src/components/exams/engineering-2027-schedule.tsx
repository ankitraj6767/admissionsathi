import { SectionCard } from '@/components/shared/content-blocks';
import type { Engineering2027ScheduleData } from '@/config/engineering-2027';

export function Engineering2027ExamDate({ schedule }: { schedule: Engineering2027ScheduleData }) {
    return schedule.exam ? <time dateTime={schedule.exam.iso}>{schedule.exam.label}</time> : <>Not announced</>;
}

export function Engineering2027Schedule({ schedule }: { schedule: Engineering2027ScheduleData }) {
    return (
        <SectionCard title={schedule.title} icon="CalendarDays">
            <dl className="divide-y divide-line text-sm">
                <div className="grid gap-1 py-2 sm:grid-cols-2">
                    <dt className="font-semibold text-ink">Registration opens</dt>
                    <dd className="text-ink-soft">{schedule.registration}</dd>
                </div>
                <div className="grid gap-1 py-2 sm:grid-cols-2">
                    <dt className="font-semibold text-ink">Exam date</dt>
                    <dd className="text-ink-soft"><Engineering2027ExamDate schedule={schedule} /></dd>
                </div>
            </dl>
            <p className="mt-2 text-sm text-ink-soft">{schedule.notice}</p>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
                <li><a className="link-more" href={schedule.portal}>Official exam portal</a></li>
                {schedule.source ? <li><a className="link-more" href={schedule.source}>{schedule.sourceLabel}</a></li> : null}
            </ul>
        </SectionCard>
    );
}
