import { SectionCard } from '@/components/shared/content-blocks';
import type { pending2027Schedule } from '@/config/exam-calendar-2027';

export function Unverified2027Schedule({ cycle }: { cycle: NonNullable<ReturnType<typeof pending2027Schedule>> }) {
    return (
        <SectionCard title={`${cycle.shortName} 2027 schedule`} icon="CalendarDays">
            <p className="text-sm text-ink-soft">
                We have not verified the 2027 schedule or application fees.{' '}
                <a href={cycle.updates} className="font-semibold text-navy-600 underline">Check official notices</a>.
            </p>
        </SectionCard>
    );
}
