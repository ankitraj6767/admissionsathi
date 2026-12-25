export const FUNDING_SOURCE_CHECKED_ON = '2026-12-26';

export const FUNDING_CATEGORIES = [
    { id: 'scholarships', label: 'Government scholarships', description: 'Explore public schemes before deciding how much to borrow.' },
    { id: 'loans', label: 'Education loans and interest support', description: 'Find official application channels and scheme guidance; check terms with the financing bank.' },
    { id: 'literacy', label: 'Financial literacy and borrower protection', description: 'Understand borrowing costs, repayment and responsible financial decisions.' },
] as const;

type FundingCategory = typeof FUNDING_CATEGORIES[number]['id'];

export type FundingResource = {
    id: string;
    category: FundingCategory;
    title: string;
    publisher: string;
    description: string;
    nextStep: string;
    sourceUrl: string;
    portalUrl?: string;
    checkedOn: string;
};

function resource(input: Omit<FundingResource, 'checkedOn'>): FundingResource {
    return { ...input, checkedOn: FUNDING_SOURCE_CHECKED_ON };
}

export const FUNDING_RESOURCES: readonly FundingResource[] = [
    resource({
        id: 'nsp', category: 'scholarships', title: 'National Scholarship Portal (NSP)',
        publisher: 'Government of India / National Scholarship Portal',
        description: 'Browse scholarship schemes administered by participating central and state authorities, and inspect the scheme-specific guidance and application or verification dates.',
        nextStep: 'Choose the relevant academic year and scheme. Read its specifications and confirm the student deadline before applying. Do not assume all schemes have the same dates.',
        sourceUrl: 'https://scholarships.gov.in/All-Scholarships',
        portalUrl: 'https://scholarships.gov.in/Students',
    }),
    resource({
        id: 'nsp-otr', category: 'scholarships', title: 'NSP One Time Registration',
        publisher: 'National Scholarship Portal',
        description: 'NSP provides a dedicated registration process and instructions for obtaining the student registration identifier required for its scholarship applications.',
        nextStep: 'Read the current registration guidelines before entering identity details on NSP itself.',
        sourceUrl: 'https://scholarships.gov.in/otrapplication/',
    }),
    resource({
        id: 'myscheme', category: 'scholarships', title: 'myScheme government scheme finder',
        publisher: 'Digital India / Ministry of Electronics & Information Technology',
        description: 'Discover central and state government schemes, including educational support, and follow the listed official application instructions.',
        nextStep: 'Search for education or scholarship benefits and read each scheme’s detailed criteria and application process.',
        sourceUrl: 'https://www.myscheme.gov.in/faqs',
        portalUrl: 'https://www.myscheme.gov.in/',
    }),
    resource({
        id: 'pm-vidyalaxmi', category: 'loans', title: 'PM-Vidyalaxmi unified education loan portal',
        publisher: 'Department of Higher Education / Department of Financial Services; maintained by Canara Bank',
        description: 'The portal provides a common channel to request education loans from member banks and track responses. The lender assesses the application, sanctions the loan and disburses funds; the portal is not itself a lender.',
        nextStep: 'Check the current scheme and eligible-institution information, review the required documents, and compare the bank’s actual written terms.',
        sourceUrl: 'https://pmvidyalaxmi.co.in/PublicFaq.aspx',
        portalUrl: 'https://pmvidyalaxmi.co.in/',
    }),
    resource({
        id: 'pm-usp-csis', category: 'loans', title: 'PM-USP Central Sector Interest Subsidy (CSIS)',
        publisher: 'Ministry of Education, Department of Higher Education',
        description: 'The Ministry documents interest support during the moratorium for qualifying education loans under this scheme. It is separate from the loan principal and does not make every education loan automatically interest-free.',
        nextStep: 'Read the current official course/institution conditions and speak with your financing bank about eligibility and the claim process.',
        sourceUrl: 'https://www.education.gov.in/sites/upload_files/mhrd/files/document-reports/pncftis2.pdf',
        portalUrl: 'https://pmvidyalaxmi.co.in/PublicFaq.aspx',
    }),
    resource({
        id: 'jansamarth-skill', category: 'loans', title: 'JanSamarth (skill loan route)',
        publisher: 'Department of Financial Services, Ministry of Finance',
        description: 'The PM-Vidyalaxmi portal directs applicants for the Credit Guarantee Fund Scheme for Skill Development / Skill Loan to JanSamarth. This route is distinct from the PM-Vidyalaxmi higher-education loan application.',
        nextStep: 'If pursuing skill development rather than higher education, consult the portal for the relevant product and its requirements.',
        sourceUrl: 'https://www.financialservices.gov.in/jansamarth',
        portalUrl: 'https://www.jansamarth.in/',
    }),
    resource({
        id: 'rbi-fame', category: 'literacy', title: 'RBI Financial Awareness Messages (FAME)',
        publisher: 'Reserve Bank of India',
        description: 'Product-neutral public learning material about money management, banking, digital finance and consumer protection.',
        nextStep: 'Review the relevant materials before borrowing or sharing financial information; avoid borrowing beyond a realistic repayment budget.',
        sourceUrl: 'https://www.rbi.org.in/financialeducation/fame.aspx',
    }),
    resource({
        id: 'rbi-kfs', category: 'literacy', title: 'RBI Key Facts Statement and annual percentage rate',
        publisher: 'Reserve Bank of India',
        description: 'The KFS framework explains standard loan disclosures and annual percentage rate (APR), a measure of annual credit cost including interest and associated charges.',
        nextStep: 'Request the applicable written KFS and repayment schedule, review APR, charges and when repayments start, and ask the lender about any unclear terms.',
        sourceUrl: 'https://rbi.org.in/scripts/NotificationUser.aspx?Id=12663',
    }),
    resource({
        id: 'ncfe-college', category: 'literacy', title: 'Financial Education Programme for College Students',
        publisher: 'National Centre for Financial Education (NCFE)',
        description: 'NCFE offers a financial education programme aimed at undergraduate and postgraduate students through their colleges.',
        nextStep: 'Review the official programme and ask your college about participation.',
        sourceUrl: 'https://ncfe.org.in/fepcs/',
    }),
];

export function fundingResourcesByCategory(category: FundingCategory): readonly FundingResource[] {
    return FUNDING_RESOURCES.filter((item) => item.category === category);
}

/** Explicit notice for existing bank claims, not for new applications or scholarships. */
export const INTEREST_SUBVENTION_CLAIM_NOTICE = {
    referenceYear: 'FY 2025–26',
    bankClaimDeadline: '2026-12-31',
    checkedOn: FUNDING_SOURCE_CHECKED_ON,
    sourceUrl: 'https://pmvidyalaxmi.co.in/PublicFaq.aspx',
    text: 'The official PM-Vidyalaxmi portal reported a bank claim submission window for qualifying PM-USP-CSIS and PM-Vidyalaxmi interest support for FY 2025–26 through 31 December 2026. Students with qualifying prior loans should confirm with their financing branch whether a claim has been submitted. This is not a scholarship or new education-loan application deadline.',
} as const;
