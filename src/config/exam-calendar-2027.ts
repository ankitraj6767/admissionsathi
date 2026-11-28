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
    feePolicy: 'Fees vary by category, candidate type, paper combination and exam centre location.',
} as const;

export function jeeMain2027Schedule(slug: string, year: number) {
    return slug === 'jee-main' && year === 2027 ? jeeMain2027 : null;
}

const pendingCycles = [
    { slug: 'neet-pg', shortName: 'NEET PG', updates: 'https://natboard.edu.in/allnotice?NBEMSNOTICE=neet' },
    { slug: 'cuet-ug', shortName: 'CUET UG', updates: 'https://cuet.nta.nic.in/' },
    { slug: 'gpat', shortName: 'GPAT', updates: 'https://natboard.edu.in/viewnbeexam?exam=gpat' },
] as const;

export const unverifiedDateStatus = 'Not verified';

export function pending2027Schedule(slug: string, year: number) {
    return year === 2027 ? pendingCycles.find((cycle) => cycle.slug === slug) : undefined;
}

export function isUnverifiedOrReplaced2027HomeDate(row: { examShortName: string; examYear: number }) {
    return row.examYear === 2027 && (row.examShortName === 'JEE Main'
        || pendingCycles.some((cycle) => cycle.shortName === row.examShortName));
}
