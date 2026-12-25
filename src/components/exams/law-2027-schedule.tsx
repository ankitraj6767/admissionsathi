import { SectionCard } from '@/components/shared/content-blocks';

type Schedule = {
    portal: string;
    registrationCloses: { iso: string; label: string };
    admitCardOpens: { iso: string; label: string };
    admitCardCloses: { iso: string; label: string };
    exam: { iso: string; label: string };
    registrationNotice: string;
    admitCardNotice: string;
    examNotice?: string;
    testCityNotice?: string;
};

const schedules = {
    clat: {
        portal: 'https://consortiumofnlus.ac.in/clat-2027/',
        registrationCloses: { iso: '2026-11-07T23:59:00+05:30', label: '7 Nov 2026, 11:59 PM IST' },
        admitCardOpens: { iso: '2026-11-21T10:00:00+05:30', label: '21 Nov 2026, 10:00 AM IST' },
        admitCardCloses: { iso: '2026-12-06T13:30:00+05:30', label: '6 Dec 2026, 1:30 PM IST' },
        exam: { iso: '2026-12-06T14:00:00+05:30', label: '6 Dec 2026, 2–4 PM IST' },
        registrationNotice: 'https://s3.ap-south-1.amazonaws.com/files2027.consortiumofnlus.ac.in/sites/consortiumofnlus.ac.in/entity-uploads/notification/attachment/Attachment_5c49ad36f90646cea16f1538fc7359d0_29301.pdf',
        admitCardNotice: 'https://s3.ap-south-1.amazonaws.com/files2027.consortiumofnlus.ac.in/sites/consortiumofnlus.ac.in/entity-uploads/notification/attachment/Attachment_c257b3f8ebd4418cb494aac198f3ef42_54157.pdf',
        examNotice: 'https://consortiumofnlus.ac.in/clat-2027/ug-instructions.html',
    },
    ailet: {
        portal: 'https://nationallawuniversitydelhi.in/',
        registrationCloses: { iso: '2026-11-13T23:59:00+05:30', label: '13 Nov 2026, 11:59 PM IST' },
        admitCardOpens: { iso: '2026-11-24T11:00:00+05:30', label: '24 Nov 2026, 11:00 AM IST' },
        admitCardCloses: { iso: '2026-12-13T13:30:00+05:30', label: '13 Dec 2026, 1:30 PM IST' },
        exam: { iso: '2026-12-13T14:00:00+05:30', label: '13 Dec 2026, 2–4 PM IST' },
        registrationNotice: 'https://nationallawuniversitydelhi.in/notification/AILET_2027_Extension.pdf',
        admitCardNotice: 'https://nationallawuniversitydelhi.in/notification/AILET_2027_Admit_Card_Notification.pdf',
        examNotice: 'https://nationallawuniversitydelhi.in/notification/AILET2027_IMPORTANT_INSTRUCTIONS_TO_CANDIDATES.pdf',
        testCityNotice: 'https://nationallawuniversitydelhi.in/notification/20261112012500.pdf',
    },
} satisfies Record<'clat' | 'ailet', Schedule>;

export function law2027Schedule(slug: string, year: number): Schedule | null {
    return year === 2027 && (slug === 'clat' || slug === 'ailet') ? schedules[slug] : null;
}

function Ailet2027TestCityNotice({ href }: { href: string }) {
    return (
        <p className="mt-2 text-sm text-ink-soft">
            <strong>AILET 2027 test-city change:</strong> Cuttack, Odisha, replaces Bhubaneswar.
            Follow the venue address and reporting time printed on your admit card.
            {' '}<a className="link-more font-semibold" href={href}>Official NLU Delhi test-city notice</a>
        </p>
    );
}

export function Law2027Schedule({ schedule, showDates = true }: { schedule: Schedule; showDates?: boolean }) {
    const dates = [
        { event: 'Application deadline (extended)', time: schedule.registrationCloses },
        { event: 'Admit-card downloads open', time: schedule.admitCardOpens },
        { event: 'Admit-card download deadline', time: schedule.admitCardCloses },
        { event: 'Exam (standard sitting)', time: schedule.exam },
    ];
    return (
        <SectionCard title={showDates ? "Official schedule" : "Official law examination notices"} icon="CalendarDays">
            {showDates ? <dl className="divide-y divide-line text-sm">
                {dates.map(({ event, time }) => (
                    <div key={event} className="grid gap-1 py-2 sm:grid-cols-2">
                        <dt className="font-semibold text-ink">{event}</dt>
                        <dd className="text-ink-soft"><time dateTime={time.iso}>{time.label}</time></dd>
                    </div>
                ))}
            </dl> : null}
            <p className="mt-2 text-sm text-ink-soft">Registered candidates can download their admit card from their account on the official portal. Check your admit card and the latest official notices for your reporting time.</p>
            {schedule.testCityNotice ? <Ailet2027TestCityNotice href={schedule.testCityNotice} /> : <p className="mt-2 text-sm text-ink-soft"><strong>CLAT 2027 UG counselling:</strong> The Consortium&apos;s 21 December 2026 notice placed registration on hold. Follow its revised official timetable. <a className="link-more" href="https://s3.ap-south-1.amazonaws.com/files2027.consortiumofnlus.ac.in/sites/consortiumofnlus.ac.in/entity-uploads/notification/attachment/Attachment_7e6d86f51b3e43038fff19d6207dc46e_53529.pdf#page=1">Official counselling notice (PDF)</a></p>}
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
                <li><a className="link-more" href={schedule.portal}>Official exam portal</a></li>
                <li><a className="link-more" href={schedule.registrationNotice}>Application extension notice</a></li>
                <li><a className="link-more" href={schedule.admitCardNotice}>{schedule.examNotice ? 'Admit-card notice' : 'Admit-card and exam notice'}</a></li>
                {schedule.examNotice ? <li><a className="link-more" href={schedule.examNotice}>Exam instructions</a></li> : null}
            </ul>
        </SectionCard>
    );
}

export function Law2027AdmitCard({ schedule, isAilet }: { schedule: Schedule; isAilet: boolean }) {
    const name = isAilet ? 'AILET' : 'CLAT';
    return (
        <SectionCard title={`${name} 2027 admit card`} icon="FileText">
            <p className="text-sm text-ink-soft">
                {isAilet
                    ? 'Sign in to your AILET application account and select Download Admit Card.'
                    : 'Registered UG and PG candidates: sign in to your CLAT 2027 account and select Download Admit Card.'}
            </p>
            <dl className="mt-2 divide-y divide-line text-sm">
                <div className="grid gap-1 py-2 sm:grid-cols-2">
                    <dt className="font-semibold text-ink">Downloads open</dt>
                    <dd className="text-ink-soft"><time dateTime={schedule.admitCardOpens.iso}>{schedule.admitCardOpens.label}</time></dd>
                </div>
                <div className="grid gap-1 py-2 sm:grid-cols-2">
                    <dt className="font-semibold text-ink">Download deadline</dt>
                    <dd className="text-ink-soft"><time dateTime={schedule.admitCardCloses.iso}>{schedule.admitCardCloses.label}</time></dd>
                </div>
                <div className="grid gap-1 py-2 sm:grid-cols-2">
                    <dt className="font-semibold text-ink">Exam (standard sitting)</dt>
                    <dd className="text-ink-soft"><time dateTime={schedule.exam.iso}>{schedule.exam.label}</time></dd>
                </div>
            </dl>
            {isAilet && schedule.testCityNotice ? <Ailet2027TestCityNotice href={schedule.testCityNotice} /> : null}
            {!isAilet ? <p className="mt-2 text-sm text-ink-soft">Use the venue and reporting time on your admit card; the download deadline is not your reporting time.</p> : null}
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
                <li><a className="link-more" href={schedule.portal}>Official {name} candidate portal</a></li>
                <li><a className="link-more" href={schedule.admitCardNotice}>Official {name} admit-card notice</a></li>
                {isAilet && schedule.examNotice ? <li><a className="link-more" href={schedule.examNotice}>Official AILET instructions and updated download deadline</a></li> : null}
                {!isAilet ? <>
                    <li><a className="link-more" href="https://clat2027.consortiumofnlus.ac.in/clat-2027/ug-instructions.html">Official CLAT UG instructions</a></li>
                    <li><a className="link-more" href="https://clat2027.consortiumofnlus.ac.in/clat-2027/pg-instructions.html">Official CLAT PG instructions</a></li>
                </> : null}
            </ul>
        </SectionCard>
    );
}
