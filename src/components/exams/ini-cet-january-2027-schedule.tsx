import { SectionCard } from '@/components/shared/content-blocks';
import type { iniCetJanuary2027Schedule } from '@/config/exam-calendar-2027';

type Schedule = NonNullable<ReturnType<typeof iniCetJanuary2027Schedule>>;

export function IniCetJanuary2027Schedule({ schedule }: { schedule: Schedule }) {
    return (
        <SectionCard title={`INI-CET: ${schedule.session}`} icon="CalendarDays">
            <dl className="space-y-3 text-sm">
                <div>
                    <dt className="font-semibold text-ink">Exam held</dt>
                    <dd className="mt-1 text-ink-soft"><time dateTime={schedule.exam.iso}>{schedule.exam.label}</time></dd>
                </div>
                <div>
                    <dt className="font-semibold text-ink">Result</dt>
                    <dd className="mt-1 text-ink-soft">
                        <a href={schedule.results} className="font-semibold text-navy-600 underline">Results available on AIIMS</a>
                    </dd>
                </div>
            </dl>
            <p className="mt-3 text-sm text-ink-soft">
                See the{' '}
                <a href={schedule.seatMatrix} className="font-semibold text-navy-600 underline">AIIMS seat matrix</a>{' '}
                for seat availability. It is not a seat-allocation schedule. Check{' '}
                <a href={schedule.keyDates} className="font-semibold text-navy-600 underline">AIIMS Key Dates</a>{' '}
                for official updates.
            </p>
        </SectionCard>
    );
}
