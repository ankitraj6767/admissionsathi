// NSP's AY 2026–27 table gives date-only deadlines; do not infer a cutoff time.
export const AICTE_2026_NSP = {
    year: '2026–27',
    calendarUrl: 'https://scholarships.gov.in/All-Scholarships',
    studentUrl: 'https://scholarships.gov.in/Students',
    opening: '1 June 2026',
    openingDate: '2026-06-01',
    studentDeadline: '31 December 2026',
    studentDeadlineDate: '2026-12-31',
    defectiveDeadline: '15 January 2027',
    instituteDeadline: '15 January 2027',
    higherVerificationDeadline: '31 January 2027',
} as const;

const guidelines = 'https://scholarships.gov.in/public/schemeGuidelines/AICTE/';

const pragati = {
    title: 'AICTE Pragati Scholarship for Girl Students',
    description: 'National Scholarship Portal information for AICTE Pragati Technical Degree and Technical Diploma, academic year 2026–27.',
    benefit: 'INR 50,000 per eligible academic year',
    eligibility: 'Girls entering a first-year technical degree/diploma or second year through lateral entry in an AICTE-approved institution; no more than two girls per family and annual family income no more than INR 8 lakh. Read the full programme-specific rules.',
    degreeUrl: `${guidelines}AICTE_2010_G.pdf`,
    diplomaUrl: `${guidelines}AICTE_2011_G.pdf`,
} as const;

const saksham = {
    title: 'AICTE Saksham Scholarship for Specially Abled Students',
    description: 'National Scholarship Portal information for AICTE Saksham Technical Degree and Technical Diploma, academic year 2026–27.',
    benefit: 'INR 50,000 per eligible academic year',
    eligibility: 'Students with disability of at least 40%, entering a first-year technical degree/diploma or year two through lateral entry at an AICTE-approved institution; family income no more than INR 8 lakh annually. Read the full programme-specific rules.',
    degreeUrl: `${guidelines}AICTE_2012_G.pdf`,
    diplomaUrl: `${guidelines}AICTE_2013_G.pdf`,
} as const;

/** Exact seed identity, also available in the existing autocomplete projection.
 * Do not overwrite curated data sharing a brand name or even the same URL slug.
 */
export function verifiedAicteDemoScholarship(row: { slug: string; name: string; provider: string; applicationUrl?: string; detailsHtml?: string; description?: string; applicationStart?: Date|string|null; applicationDeadline?: Date|string|null; amountMin?: number; amountMax?: number; amountNote?: string; eligibilityHtml?: string }) {
    const cleaned = row.provider === 'AICTE'
        && row.applicationUrl === AICTE_2026_NSP.calendarUrl
        && row.detailsHtml === '<p>Check the National Scholarship Portal for current academic-year guidelines, eligibility, benefit amount and dates.</p>'
        && row.description === row.name + '. Official scheme information is available on the National Scholarship Portal.'
        && row.applicationStart == null && row.applicationDeadline == null && row.amountMin == null && row.amountMax == null
        && !row.amountNote && !row.eligibilityHtml;
    if (row.provider !== 'AICTE (demo)' && !cleaned) return null;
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
