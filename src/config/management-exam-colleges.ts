// Exact identities of demo college records with seeded CAT and XAT associations.
const catDemoColleges = [
    { slug: 'sunridge-university-bengaluru', name: 'Sunridge University', xat: false },
    { slug: 'crestview-institute-of-management-mumbai', name: 'Crestview Institute of Management', xat: true },
    { slug: 'cedar-valley-university-indore', name: 'Cedar Valley University', xat: false },
    { slug: 'rosewood-business-school-gurugram', name: 'Rosewood Business School', xat: true },
    { slug: 'copperfield-university-noida', name: 'Copperfield University', xat: false },
    { slug: 'kingsbridge-university-dehradun', name: 'Kingsbridge University', xat: false },
    { slug: 'beaconvale-university-vadodara', name: 'Beaconvale University', xat: false },
    { slug: 'elmvale-business-school-bengaluru', name: 'Elmvale Business School', xat: true },
    { slug: 'rockhaven-university-faridabad', name: 'Rockhaven University', xat: false },
    { slug: 'crownmere-institute-of-management-studies-pune', name: 'Crownmere Institute of Management Studies', xat: true },
    { slug: 'sablewood-university-mumbai', name: 'Sablewood University', xat: false },
] as const;

export type ManagementCollegeExam = 'cat' | 'xat';

export function managementCollegeExam(slug?: string): ManagementCollegeExam | undefined {
    return slug === 'cat' || slug === 'xat' ? slug : undefined;
}

export function managementDemoColleges(exam: ManagementCollegeExam) {
    return catDemoColleges.filter((college) => exam === 'cat' || college.xat);
}

export function isManagementDemoCollege(exam: ManagementCollegeExam, college: { slug: string; name: string }): boolean {
    return managementDemoColleges(exam).some(({ slug, name }) => college.slug === slug && college.name === name);
}

export const managementCollegeSource = {
    cat: {
        label: 'IIM Indore PGP admissions',
        href: 'https://iimidr.ac.in/programmes/academic-programmes/post-graduate-programme-in-management-pgp/pgp-indore-admissions-details/',
    },
    xat: { label: 'XLRI official XAT website and associate institutes', href: 'https://xatonline.in/' },
} as const;
