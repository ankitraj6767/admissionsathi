import { SectionCard } from '@/components/shared/content-blocks';
import type { jeeMain2027Schedule } from '@/config/exam-calendar-2027';

type Schedule = NonNullable<ReturnType<typeof jeeMain2027Schedule>>;

export function JeeMain2027Schedule({ schedule }: { schedule: Schedule }) {
    return (
        <SectionCard title="JEE Main 2027: Session 1 and Session 2" icon="CalendarDays">
            <dl className="space-y-3 text-sm">
                <div>
                    <dt className="font-semibold text-ink">Regular registration</dt>
                    <dd className="mt-1 text-ink-soft">
                        Opened <time dateTime={schedule.registrationOpens.iso}>{schedule.registrationOpens.label}</time>.
                        Deadline: <time dateTime={schedule.regularCloses.iso}>{schedule.regularCloses.label}</time>.
                    </dd>
                </div>
                <div>
                    <dt className="font-semibold text-ink">Late registration</dt>
                    <dd className="mt-1 text-ink-soft">
                        Deadline: <time dateTime={schedule.lateCloses.iso}>{schedule.lateCloses.label}</time>.
                    </dd>
                </div>
                <div>
                    <dt className="font-semibold text-ink">Application correction for registered candidates</dt>
                    <dd className="mt-1 text-ink-soft">
                        Opened <time dateTime={schedule.correctionOpens.iso}>{schedule.correctionOpens.label}</time>.
                        Deadline: <time dateTime={schedule.correctionCloses.iso}>{schedule.correctionCloses.label}</time>.
                    </dd>
                </div>
                <div>
                    <dt className="font-semibold text-ink">Scheduled city intimation and admit card</dt>
                    <dd className="mt-1 text-ink-soft">
                        City intimation: <time dateTime={schedule.cityIntimation.iso}>{schedule.cityIntimation.label}</time>.
                        Admit card: <time dateTime={schedule.admitCard.iso}>{schedule.admitCard.label}</time>.
                    </dd>
                </div>
                <div>
                    <dt className="font-semibold text-ink">Session 1 exam dates</dt>
                    <dd className="mt-1 text-ink-soft">{schedule.examDates}.</dd>
                </div>
            </dl>
            <h3 className="mt-5 border-t border-line pt-4 text-base font-bold text-ink">Session 2 (April)</h3>
            <dl className="mt-2 space-y-2 text-sm">
                {[
                    ['Registration opens',schedule.session2.registrationOpens],
                    ['Regular registration closes',schedule.session2.regularCloses],
                    ['Late registration closes',schedule.session2.lateCloses],
                    ['Correction opens',schedule.session2.correctionOpens],
                    ['Correction closes',schedule.session2.correctionCloses],
                    ['City intimation',schedule.session2.cityIntimation],
                    ['Admit card',schedule.session2.admitCard],
                ].map(([event,date])=>typeof date==='object' ? <div key={String(event)}><dt className="font-semibold text-ink">{String(event)}</dt><dd className="text-ink-soft"><time dateTime={date.iso}>{date.label}</time></dd></div>:null)}
                <div><dt className="font-semibold text-ink">Session 2 exam dates</dt><dd>{schedule.session2.examDates}</dd></div>
            </dl>
            <a href={schedule.session2.source} className="mt-2 inline-block text-sm font-semibold text-navy-600 underline">Official NTA 2027 bulletin</a>
            <p className="mt-3 text-sm text-ink-soft">
                NTA allows one correction submission. Check Annexure I of the correction notice for permitted changes.
                Check the official portal for subsequent updates.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
                <a href={schedule.registrationNotice} className="text-navy-600 underline">NTA registration notice (PDF)</a>
                <a href={schedule.correctionNotice} className="text-navy-600 underline">NTA correction notice (PDF)</a>
                <a href={schedule.portal} className="text-navy-600 underline">Official JEE Main portal</a>
            </div>
        </SectionCard>
    );
}

export function JeeMain2027Fee({ schedule }: { schedule: Schedule }) {
    return (
        <SectionCard title="Application fee" icon="IndianRupee">
            <p className="text-sm text-ink-soft">
                {schedule.feePolicy}{' '}
                <a href={schedule.bulletin} className="font-semibold text-navy-600 underline">See NTA’s official fee table (PDF)</a>.
            </p>
        </SectionCard>
    );
}
