import { SectionCard } from '@/components/shared/content-blocks';

const JEE_MAIN_PORTAL = 'https://jeemain.nta.nic.in/';
const JEE_MAIN_CORRECTION_NOTICE = 'https://nta.ac.in/Download/Notice/Notice_20261127125048.pdf';

// The database still contains illustrative schedule rows. Override only the
// verified exam cycle, without modifying the underlying editorial records.
export function jeeMain2027Schedule(slug: string, year: number) {
    if (slug !== 'jee-main' || year !== 2027) return null;
    return { portal: JEE_MAIN_PORTAL, notice: JEE_MAIN_CORRECTION_NOTICE };
}

export function JeeMain2027Schedule({
    schedule,
}: {
    schedule: NonNullable<ReturnType<typeof jeeMain2027Schedule>>;
}) {
    return (
        <SectionCard title="Verified JEE Main 2027 Session 1 dates" icon="CalendarDays">
            <dl className="space-y-3 text-sm">
                <div>
                    <dt className="font-semibold text-ink">Application correction for registered candidates</dt>
                    <dd className="mt-1 text-ink-soft">
                        November 27–29, 2026. Deadline:{' '}
                        <time dateTime="2026-11-29T23:50:00+05:30" className="font-semibold text-ink">
                            Sunday, November 29, 2026 at 11:50 p.m. IST
                        </time>.
                    </dd>
                </div>
                <div>
                    <dt className="font-semibold text-ink">Session 1 exam dates</dt>
                    <dd className="mt-1 text-ink-soft">January 20–24 and January 28, 2027.</dd>
                </div>
            </dl>
            <p className="mt-3 text-sm text-ink-soft">
                NTA allows one correction submission. Check Annexure I for permitted changes before submitting.
                For other dates, use the official portal.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
                <a href={schedule.notice} className="text-navy-600 underline">Read the NTA notice (PDF)</a>
                <a href={schedule.portal} className="text-navy-600 underline">Official JEE Main portal</a>
            </div>
        </SectionCard>
    );
}
