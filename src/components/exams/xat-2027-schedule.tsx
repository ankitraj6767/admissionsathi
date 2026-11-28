import { SectionCard } from '@/components/shared/content-blocks';

export const xat2027 = {
    portal: 'https://xatonline.in/',
    bulletin: 'https://xatonline.in/assets/pdf/xat-bulletin-2027.pdf',
    opens: { iso: '2026-07-15', label: '15 Jul 2026' },
    closes: { iso: '2026-12-06', label: '6 Dec 2026' },
    admitCard: { iso: '2026-12-20', label: '20 Dec 2026 (tentative)' },
    exam: { iso: '2027-01-03T14:00:00+05:30', label: '3 Jan 2027, 2–5 PM IST' },
    fee: 2300,
    extraXlriFee: 200,
} as const;

export function isXat2027(slug: string, year: number) {
    return slug === 'xat' && year === 2027;
}

export function Xat2027Schedule() {
    const dates = [
        { event: 'Registration opens', date: xat2027.opens },
        { event: 'Registration closes', date: xat2027.closes },
        { event: 'Admit-card downloads begin', date: xat2027.admitCard },
        { event: 'Exam', date: xat2027.exam },
    ];
    return (
        <SectionCard title="Official XAT 2027 schedule" icon="CalendarDays">
            <dl className="divide-y divide-line text-sm">
                {dates.map(({ event, date }) => (
                    <div key={event} className="grid gap-1 py-2 sm:grid-cols-2">
                        <dt className="font-semibold text-ink">{event}</dt>
                        <dd className="text-ink-soft"><time dateTime={date.iso}>{date.label}</time></dd>
                    </div>
                ))}
            </dl>
            <p className="mt-2 text-sm text-ink-soft">
                XLRI lists the registration deadline without a cutoff time. Use Register on the official portal and complete your application early.
            </p>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
                <li><a className="link-more" href={xat2027.portal}>Official XAT portal and registration</a></li>
                <li><a className="link-more" href={xat2027.bulletin}>XLRI XAT 2027 bulletin</a></li>
            </ul>
        </SectionCard>
    );
}
