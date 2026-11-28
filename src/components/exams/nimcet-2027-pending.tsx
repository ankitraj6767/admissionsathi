import { SectionCard } from '@/components/shared/content-blocks';
import { nimcet2027PendingCopy, nimcetOfficialSchedule } from '@/config/nimcet-2027-demo';

export function Nimcet2027Pending() {
    return (
        <SectionCard title="NIMCET 2027: verification pending" icon="CalendarDays">
            <p className="text-sm text-ink-soft">
                {nimcet2027PendingCopy}{' '}
                <a href={nimcetOfficialSchedule} className="font-semibold text-navy-600 underline">Check the official NIMCET schedule</a>.
            </p>
        </SectionCard>
    );
}
