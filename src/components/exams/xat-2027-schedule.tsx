import { SectionCard } from '@/components/shared/content-blocks';
import { formatCurrency } from '@/lib/utils';

export const xat2027 = {
    portal: 'https://xatonline.in/',
    eligibilityFaq: 'https://xatonline.in/faq.php',
    quickOverview: 'https://xatonline.in/assets/pdf/xat-2027-overview.pdf',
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

// Copy checked against XLRI's year-specific FAQ, bulletin and Quick Overview.
const degree = 'You need a recognized bachelor’s degree lasting at least three years, or an equivalent qualification, in any discipline.';
const finalYear = 'Final-year candidates can apply if they sit their final examinations by 11 June 2027.';
const programme = 'Registering for XAT does not automatically apply you to XLRI. Select each XLRI programme you want in the form.';
const programmeFee = `XAT registration costs ${formatCurrency(xat2027.fee)}, plus ${formatCurrency(xat2027.extraXlriFee)} per selected XLRI programme when applying through XAT.`;
const partOneMarking = 'Part 1 awards 1 mark for a correct answer and deducts 0.25 for a wrong one. XLRI’s revised 2027 update and Quick Overview allow 12 unanswered Part 1 questions without a penalty, then deduct 0.10 per additional unanswered question.';
const conflictingCard = 'A separate pattern card on XLRI’s homepage still says eight. Check the 2027 overview and follow the final candidate instructions when issued.';

export const xat2027Faqs = [
    { question: 'Can final-year students apply for XAT 2027?', answer: finalYear },
    { question: 'Does registering for XAT apply me to XLRI programmes?', answer: `${programme} ${programmeFee}` },
    { question: 'What is the XAT 2027 penalty for leaving Part 1 questions unanswered?', answer: `${partOneMarking} ${conflictingCard}` },
];

export function Xat2027Eligibility() {
    return (
        <div className="space-y-2 text-sm text-ink-soft">
            <p>{degree} {finalYear}</p>
            <p>Check the selection and eligibility requirements for each programme and institute separately.</p>
            <a className="link-more" href={xat2027.eligibilityFaq}>XLRI’s official eligibility FAQ</a>
        </div>
    );
}

export function Xat2027Pattern() {
    return (
        <div className="space-y-2 text-sm text-ink-soft">
            <p>The 2027 overview allocates 170 minutes to Part 1 and 10 minutes to Part 2 (General Knowledge).</p>
            <p>{partOneMarking}</p>
            <p>General Knowledge awards 1 mark per correct answer and does not deduct marks for wrong answers.</p>
            <p>{conflictingCard}</p>
            <a className="link-more" href={xat2027.quickOverview}>XLRI XAT 2027 Quick Overview (PDF)</a>
        </div>
    );
}

export function Xat2027ProgrammeSelection() {
    return (
        <div className="space-y-2 text-sm text-ink-soft">
            <p>{programme} {programmeFee}</p>
            <a className="link-more" href={xat2027.bulletin}>XLRI’s application and fee instructions</a>
        </div>
    );
}
