// Editorial overrides for exact cycles whose stored calendar rows carry no
// provenance. Verify against the issuer before adding or changing an entry.
export const jeeMain2027 = {
    portal: 'https://jeemain.nta.nic.in/',
    registrationNotice: 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/20261024390682350.pdf',
    correctionNotice: 'https://nta.ac.in/Download/Notice/Notice_20261127125048.pdf',
    bulletin: 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf#page=7',
    organizer: 'National Testing Agency',
    registrationOpens: { iso: '2026-10-24', label: 'October 24, 2026' },
    regularCloses: { iso: '2026-11-22T23:50:00+05:30', label: 'November 22, 2026 at 11:50 p.m. IST' },
    lateCloses: { iso: '2026-11-26T23:50:00+05:30', label: 'November 26, 2026 at 11:50 p.m. IST' },
    correctionCloses: { iso: '2026-11-29T23:50:00+05:30', label: 'November 29, 2026 at 11:50 p.m. IST' },
    correctionOpens: { iso: '2026-11-27', label: 'November 27, 2026' },
    cityIntimation: { iso: '2026-12-30', label: 'December 30, 2026' },
    admitCard: { iso: '2027-01-13', label: 'January 13, 2027' },
    examDates: 'January 20–24 and January 28, 2027',
    session2: {
        registrationOpens: {iso:'2027-01-05',label:'5 January 2027'},
        regularCloses: {iso:'2027-02-03T23:50:00+05:30',label:'3 February 2027, 11:50 PM IST'},
        lateCloses: {iso:'2027-02-07T23:50:00+05:30',label:'7 February 2027, 11:50 PM IST'},
        correctionOpens: {iso:'2027-02-08',label:'8 February 2027'},
        correctionCloses: {iso:'2027-02-10T23:50:00+05:30',label:'10 February 2027, 11:50 PM IST'},
        cityIntimation: {iso:'2027-03-12',label:'12 March 2027'},
        admitCard: {iso:'2027-03-25',label:'25 March 2027'},
        examDates: 'April 2-7, 2027',
        source: 'https://www.nta.gov.in/uploads/202610241890224107_99f99f3e0d.pdf#page=6',
    },
    feePolicy: 'Fees vary by category, candidate type, paper combination and exam centre location.',
} as const;

export function jeeMain2027Schedule(slug: string, year: number) {
    return slug === 'jee-main' && year === 2027 ? jeeMain2027 : null;
}

const iniCetJanuary2027 = {
    session: 'January 2027 admission session',
    exam: { iso: '2026-11-01', label: 'November 1, 2026' },
    resultsStatus: 'Results available',
    organizer: 'AIIMS New Delhi',
    keyDates: 'https://www.aiimsexams.ac.in/landingpage/key-dates',
    results: 'https://aiimsexams.ac.in/result/6aaab710c7a01ed08da4242d',
    seatMatrix: 'https://www.aiimsexams.ac.in/SeatPosition/6aaab710c7a01ed08da4242d?doc=6aedd737aa965cc48a215708',
} as const;

export function iniCetJanuary2027Schedule(slug: string, year: number) {
    return slug === 'ini-cet' && year === 2027 ? iniCetJanuary2027 : null;
}

// AIMA's December 2026 sitting is a separate reference, not the 2027 schedule.
export const matDecember2026 = {
    notice: 'https://www.aima.in/content/testing-and-assessment/mat/mat',
    portal: 'https://mat.aima.in/',
    title: 'MAT December 2026',
    scores: 'By the first week of January 2027',
    modes: [
        {
            code: 'PBT', label: 'Paper-based test (PBT)',
            registration: {iso: '2026-12-14', label: 'December 14, 2026'},
            admit: {iso: '2026-12-17T17:00:00', label: 'December 17, 2026, from 5:00 p.m.'},
            test: {iso: '2026-12-20', label: 'December 20, 2026'},
        },
        {
            code: 'CBT', label: 'Computer-based test (CBT)',
            registration: {iso: '2026-12-21', label: 'December 21, 2026'},
            admit: {iso: '2026-12-24T17:00:00', label: 'December 24, 2026, from 5:00 p.m.'},
            test: {iso: '2026-12-27', label: 'December 27, 2026'},
        },
    ],
} as const;

const pendingCycles = [
    { slug: 'neet-ug', shortName: 'NEET UG', updates: 'https://neet.nta.nic.in/public-notices/' },
    { slug: 'neet-pg', shortName: 'NEET PG', updates: 'https://natboard.edu.in/allnotice?NBEMSNOTICE=neet' },
    { slug: 'cuet-ug', shortName: 'CUET UG', updates: 'https://cuet.nta.nic.in/' },
    { slug: 'gpat', shortName: 'GPAT', updates: 'https://natboard.edu.in/viewnbeexam?exam=gpat' },
    { slug: 'mat', shortName: 'MAT', updates: matDecember2026.notice },
] as const;

export const unverifiedDateStatus = 'Not verified';

export function pending2027Schedule(slug: string, year: number) {
    return year === 2027 ? pendingCycles.find((cycle) => cycle.slug === slug) : undefined;
}

export function isUnverifiedOrReplaced2027HomeDate(row: { examShortName: string; examYear: number }) {
    return row.examYear === 2027 && (row.examShortName === 'JEE Main' || row.examShortName === 'INI CET'
        || pendingCycles.some((cycle) => cycle.shortName === row.examShortName));
}
