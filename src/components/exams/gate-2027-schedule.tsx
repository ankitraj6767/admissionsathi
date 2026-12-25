import { SectionCard } from '@/components/shared/content-blocks';

export const gate2027Portal = 'https://gate2027.iitm.ac.in/';
export const gate2027DatesNotice = 'https://gate2027.iitm.ac.in/important_dates';
const defectInstructions = 'https://gate2027.iitm.ac.in/?theme_id=14';
const examDays = [
    ['2027-02-06', '6'],
    ['2027-02-07', '7'],
    ['2027-02-13', '13'],
    ['2027-02-14', '14'],
    ['2027-02-20', '20'],
    ['2027-02-21', '21'],
] as const;

export function isGate2027(slug: string, examYear: number) {
    return slug === 'gate' && examYear === 2027;
}

export function Gate2027ExamDates() {
    return (
        <>
            {examDays.map(([iso, day], i) => (
                <span key={iso}>{i > 0 ? ', ' : ''}<time dateTime={iso}>{day}</time></span>
            ))} Feb 2027
        </>
    );
}

export function Gate2027Schedule({ showDates = true }: { showDates?: boolean } = {}) {
    return (
        <SectionCard title={showDates ? "Official schedule" : "GATE official notices"} icon="CalendarDays">
            <dl className="divide-y divide-line text-sm">
                {showDates ? <div className="grid gap-1 py-2 sm:grid-cols-2">
                    <dt className="font-semibold text-ink">Free correction of defects flagged during scrutiny</dt>
                    <dd className="text-ink-soft">
                        <time dateTime="2026-11-30">30 Nov 2026</time>
                        <p className="mt-1">Only for existing applicants notified of a defect. Sign in to GOAPS through the official GATE portal. IIT Madras has not published a cutoff time.</p>
                    </dd>
                </div> : null}
                <div className="grid gap-1 py-2 sm:grid-cols-2">
                    <dt className="font-semibold text-ink">New applications</dt>
                    <dd className="text-ink-soft">Registration closed</dd>
                </div>
                {showDates ? <div className="grid gap-1 py-2 sm:grid-cols-2"><dt className="font-semibold text-ink">Paid corrections requested by applicants</dt><dd className="text-ink-soft"><time dateTime="2026-11-10">10 Nov</time> to <time dateTime="2026-11-14">14 Nov 2026</time> (closed)</dd></div> : null}
                <div className="grid gap-1 py-2 sm:grid-cols-2">
                    <dt className="font-semibold text-ink">Admit-card downloads</dt>
                    <dd className="text-ink-soft">Date not yet announced</dd>
                </div>
                {showDates ? <div className="grid gap-1 py-2 sm:grid-cols-2"><dt className="font-semibold text-ink">Examination dates (tentative)</dt><dd className="text-ink-soft"><Gate2027ExamDates /></dd></div> : null}
            </dl>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
                <li><a className="link-more" href={gate2027Portal}>Official GATE portal</a></li>
                <li><a className="link-more" href={gate2027DatesNotice}>IIT Madras important dates</a></li>
                <li><a className="link-more" href={defectInstructions}>Official defect-correction instructions</a></li>
            </ul>
        </SectionCard>
    );
}
