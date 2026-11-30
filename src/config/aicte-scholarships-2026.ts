// NSP's AY 2026–27 table gives date-only deadlines; do not infer a cutoff time.
export const AICTE_2026_NSP = {
    year: '2026–27',
    calendarUrl: 'https://scholarships.gov.in/All-Scholarships',
    studentUrl: 'https://scholarships.gov.in/Students',
    opening: '1 June 2026',
    openingDate: '2026-06-01',
    studentDeadline: '30 November 2026',
    studentDeadlineDate: '2026-11-30',
    defectiveDeadline: '15 December 2026',
    instituteDeadline: '15 December 2026',
    higherVerificationDeadline: '31 December 2026',
} as const;

const guidelines = 'https://scholarships.gov.in/public/schemeGuidelines/AICTE/';

const pragati = {
    title: 'AICTE Pragati Scholarship for Girl Students',
    description: 'National Scholarship Portal information for AICTE Pragati Technical Degree and Technical Diploma, academic year 2026–27.',
    degreeUrl: `${guidelines}AICTE_2010_G.pdf`,
    diplomaUrl: `${guidelines}AICTE_2011_G.pdf`,
} as const;

const saksham = {
    title: 'AICTE Saksham Scholarship for Specially Abled Students',
    description: 'National Scholarship Portal information for AICTE Saksham Technical Degree and Technical Diploma, academic year 2026–27.',
    degreeUrl: `${guidelines}AICTE_2012_G.pdf`,
    diplomaUrl: `${guidelines}AICTE_2013_G.pdf`,
} as const;

/** Exact seed identity, also available in the existing autocomplete projection.
 * Do not overwrite curated data sharing a brand name or even the same URL slug.
 */
export function verifiedAicteDemoScholarship(row: { slug: string; name: string; provider: string }) {
    if (row.provider !== 'AICTE (demo)') return null;
    if (
        row.slug === 'pragati-scholarship-girls' &&
        row.name === 'Pragati Scholarship for Girl Students in Technical Education'
    ) return pragati;
    if (
        row.slug === 'saksham-scholarship' &&
        row.name === 'Saksham Scholarship for Differently Abled Students'
    ) return saksham;
    return null;
}
