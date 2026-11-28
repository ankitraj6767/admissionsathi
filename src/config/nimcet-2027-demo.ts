import { DEMO_DATA_NOTICE } from '@/config/constants';

export const nimcetOfficialSchedule = 'https://nimcet.admissions.nic.in/schedule/';
export const nimcetOfficialPortal = 'https://nimcet.admissions.nic.in/';
export const nimcet2027PendingCopy = 'We have not verified the NIMCET 2027 schedule, application fees, or participating institutes. The official 2026 schedule is for the 2026 cycle only.';

interface NimcetCandidate {
    slug: string;
    examYear: number;
    shortName: string;
    name: string;
    category: string;
    conductingBody?: string | null;
    officialWebsite?: string | null;
    overviewHtml?: string | null;
    registrationEnd?: Date | string | null;
    examDateFrom?: Date | string | null;
}

function exactCycle(exam: NimcetCandidate): boolean {
    return exam.slug === 'nimcet' && exam.examYear === 2027 && exam.shortName === 'NIMCET'
        && exam.name === 'NIMCET (NIT MCA Common Entrance Test)' && exam.category === 'Computer Applications';
}

export function isNimcet2027Demo(exam: NimcetCandidate): boolean {
    return exactCycle(exam) && exam.officialWebsite === 'https://example.org'
        && exam.overviewHtml?.includes(DEMO_DATA_NOTICE) === true;
}

const kolkataDay = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
});
function day(value: Date | string | null | undefined): string | null {
    if (value == null) return null;
    const date = typeof value === 'string' ? new Date(value) : value;
    return Number.isFinite(date.getTime()) ? kolkataDay.format(date) : null;
}

/** Browsable exam cards omit overview/link provenance. Match only the observed derived seed values. */
export function isNimcet2027DemoCard(exam: NimcetCandidate): boolean {
    if (exam.officialWebsite !== undefined || exam.overviewHtml !== undefined) return isNimcet2027Demo(exam);
    return exactCycle(exam) && exam.conductingBody === 'National Institutes of Technology'
        && day(exam.registrationEnd) === '2026-10-25' && day(exam.examDateFrom) === '2026-11-10';
}

/** Only these exact synthetic links were evidenced on the demonstration overview. */
export function isNimcetDemoCollegeLink(college: { slug: string; name: string }): boolean {
    return (college.slug === 'verona-institute-of-computer-studies-warangal' && college.name === 'Verona Institute of Computer Studies')
        || (college.slug === 'marlowe-institute-of-computer-studies-dwarka' && college.name === 'Marlowe Institute of Computer Studies');
}
