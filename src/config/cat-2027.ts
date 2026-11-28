export const cat2027 = {
    status: 'Not confirmed',
    notice: 'No official CAT 2027 schedule has been verified.',
    portal: 'https://iimcat.ac.in/',
    priorCycleSource: 'https://iimidr.ac.in/wp-content/uploads/2026/11/Admissions-Procedure-PGP-2027-29-Batch.pdf',
} as const;

export function isCat2027(slug: string, year: number): boolean {
    return slug === 'cat' && year === 2027;
}

export function isUnverifiedCat2027HomeDate(row: { examShortName: string; examYear: number }): boolean {
    return row.examShortName === 'CAT' && row.examYear === 2027;
}
