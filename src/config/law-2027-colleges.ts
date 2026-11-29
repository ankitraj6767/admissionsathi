// Exact public demonstration records evidenced in the catalog and law results.
// Preserve independently curated names/slugs and all other exam cycles.
export const law2027DemoColleges = [
    { slug: 'riverdale-national-law-college-new-delhi', name: 'Riverdale National Law College' },
    { slug: 'thornbury-law-school-chandigarh', name: 'Thornbury Law School' },
    { slug: 'ivyholt-college-of-law-kolkata', name: 'Ivyholt College of Law' },
    { slug: 'larkspur-university-prayagraj', name: 'Larkspur University' },
    { slug: 'sablewood-university-mumbai', name: 'Sablewood University' },
    { slug: 'copperfield-university-noida', name: 'Copperfield University' },
    { slug: 'cedar-valley-university-indore', name: 'Cedar Valley University' },
] as const;

const officialLinks = {
    clat: [
        { label: 'CLAT 2027 participating universities', href: 'https://consortiumofnlus.ac.in/clat-2027/participating_universities.html' },
        { label: 'CLAT 2027 affiliates', href: 'https://consortiumofnlus.ac.in/clat-2027/affiliates.html' },
    ],
    ailet: [
        { label: 'NLU Delhi AILET 2027 admissions', href: 'https://nationallawuniversitydelhi.in/' },
    ],
} as const;

export type Law2027CollegeExam = keyof typeof officialLinks;

export function isLawCollegeExam(slug: string | undefined): slug is Law2027CollegeExam {
    return slug === 'clat' || slug === 'ailet';
}

export function law2027CollegeExam(slug: string, year: number): Law2027CollegeExam | null {
    return year === 2027 && isLawCollegeExam(slug) ? slug : null;
}

export function law2027OfficialCollegeLinks(exam: Law2027CollegeExam) {
    return officialLinks[exam];
}

export function isLaw2027DemoCollegeLink(college: { slug: string; name: string }): boolean {
    return law2027DemoColleges.some(({ slug, name }) => college.slug === slug && college.name === name);
}
