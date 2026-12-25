export const CAREER_REVIEWED_ON = '2026-12-26';
export const CAREER_SECTORS = [
    { id: 'technology', label: 'Technology & digital' },
    { id: 'design', label: 'Design & creative' },
    { id: 'healthcare', label: 'Healthcare & pharmacy' },
    { id: 'business', label: 'Business & finance' },
    { id: 'green', label: 'Green energy & agriculture' },
    { id: 'services', label: 'Retail & hospitality' },
    { id: 'professional', label: 'Law & architecture' },
] as const;
export const CAREER_STAGES = [
    { id: 'school', label: 'In school / Class 10' },
    { id: 'school-leaver', label: 'Class 12 / school leaver' },
    { id: 'college', label: 'Diploma / college / graduate' },
] as const;
export type CareerSector = typeof CAREER_SECTORS[number]['id'];
export type CareerStage = typeof CAREER_STAGES[number]['id'];
export interface CareerSource {
    publisher: string;
    title: string;
    url: string;
    type: 'occupation-reference' | 'qualification-reference' | 'regulatory-guidance';
    context?: string;
}
export interface CareerPathway {
    id: string;
    title: string;
    sector: CareerSector;
    stages: readonly CareerStage[];
    keywords: readonly string[];
    work: string;
    explore: string;
    experiment: string;
    verify: string;
    source: CareerSource;
}
const NCO = 'https://www.ncs.gov.in/Documents/National%20Classification%20of%20Occupations%20_Vol%20II-A-%202015.pdf';
const ncoSource = (page: number, title: string): CareerSource => ({
    publisher: 'Directorate General of Employment / National Career Service',
    title, url: NCO + '#page=' + page, type: 'occupation-reference',
    context: 'National Classification of Occupations, 2015; role reference, not a current vacancy or training offer.',
});
const nqrSource = (url: string, title: string, context = 'Qualification reference; confirm the latest version and any current course offering.'): CareerSource => ({
    publisher: 'National Qualification Register (NCVET)', title, url, type: 'qualification-reference', context,
});
const regulator = (publisher: string, title: string, url: string): CareerSource => ({
    publisher, title, url, type: 'regulatory-guidance', context: 'Check current institution recognition, admission requirements and any registration rules on the official source.',
});

/** Independently curated exploration prompts. Education stages are browsing aids, not prerequisites. */
export const CAREER_PATHWAYS = [
    {
        id: 'software-developer', title: 'Software developer', sector: 'technology', stages: ['school', 'school-leaver', 'college'],
        keywords: ['coding', 'programming', 'computer science', 'engineering', 'B.Tech', 'BCA', 'MCA', 'applications'],
        work: 'Build, test, repair and document software that solves problems for users or organisations.',
        explore: 'Investigate computer science, software engineering or computer applications programmes; compare practical coding modules and project opportunities.',
        experiment: 'Create a small study timetable calculator with a few test cases and a clear README.',
        verify: 'Check the programme syllabus, institution recognition, admissions and actual internship or project opportunities. A degree alone does not guarantee a developer job.',
        source: ncoSource(237, 'Software Developers — NCO 2015'),
    },
    {
        id: 'web-developer', title: 'Web developer', sector: 'technology', stages: ['school', 'school-leaver', 'college'],
        keywords: ['web design', 'front end', 'frontend', 'html', 'css', 'javascript', 'coding', 'IT'],
        work: 'Design and maintain websites and web applications, including layouts, interactive features and fixes.',
        explore: 'Explore computer applications, IT and web-development skills training. Compare the official qualification reference with the current provider syllabus.',
        experiment: 'Build a mobile-friendly one-page site for a school club; check keyboard navigation and readable text.',
        verify: 'Confirm the latest qualification version, entry criteria, assessment provider and actual course availability before enrolling.',
        source: nqrSource('https://www.nqr.gov.in/qualification/file/QF_SSC0503_Web%20Developer%20_V3.0_Eng.pdf#page=3', 'Web Developer qualification file (version 3.0)'),
    },
    {
        id: 'graphic-designer', title: 'Graphic designer', sector: 'design', stages: ['school', 'school-leaver', 'college'],
        keywords: ['illustration', 'visual communication', 'design', 'media', 'typography', 'art', 'portfolio'],
        work: 'Develop visual layouts and imagery for communication, branding and published materials.',
        explore: 'Compare graphic design, visual communication and design programmes or skills courses; review portfolio-based learning.',
        experiment: 'Create a school-event poster in two different layouts; ask a friend which is easiest to read.',
        verify: 'Check the current qualification and training centre, portfolio requirements and equipment costs. No professional certification is implied.',
        source: nqrSource('https://www.nqr.gov.in/qualifications/1161', 'Graphic Designer qualification reference', 'The record gives no validity date; use it for role understanding and check a current qualification before enrolment.'),
    },
    {
        id: 'general-duty-assistant', title: 'General duty assistant', sector: 'healthcare', stages: ['school-leaver', 'college'],
        keywords: ['patient support', 'hospital', 'caregiving', 'allied health', 'health assistant', 'GDA'],
        work: 'Support day-to-day patient comfort and basic care activities within the assigned healthcare team and role boundaries.',
        explore: 'Investigate healthcare support skills training and supervised learning opportunities; review the official qualification file.',
        experiment: 'Read about patient privacy and communication; create a fictional checklist for welcoming a patient. Do not practise clinical procedures unsupervised.',
        verify: 'Confirm current training and supervised practice requirements. This support role is not equivalent to a nurse, doctor or other licensed profession.',
        source: nqrSource('https://www.nqr.gov.in/public/qualification/file/Qualification%20File%20-%20STT_General%20Duty%20Assistant.pdf#page=3', 'General Duty Assistant qualification file'),
    },
    {
        id: 'nursing-professional', title: 'Nursing professional', sector: 'healthcare', stages: ['school', 'school-leaver', 'college'],
        keywords: ['B.Sc nursing', 'nurse', 'patient care', 'biology', 'health sciences', 'GNM'],
        work: 'Provide nursing care and support patients as part of a healthcare team; professional responsibilities depend on training and registration.',
        explore: 'Investigate recognised nursing education routes, such as B.Sc Nursing, and examine the Indian Nursing Council’s published admission criteria.',
        experiment: 'Speak with a qualified nurse about a typical shift, communication skills and patient safety; do not perform medical procedures.',
        verify: 'Check the current course entry criteria, recognised institution, clinical training and applicable nursing council registration rules.',
        source: regulator('Indian Nursing Council', 'Eligibility criteria for nursing programmes', 'https://www.indiannursingcouncil.org/eligibility-criteria'),
    },
    {
        id: 'pharmacist', title: 'Pharmacist', sector: 'healthcare', stages: ['school', 'school-leaver', 'college'],
        keywords: ['pharmacy', 'B.Pharm', 'D.Pharm', 'Pharm.D', 'medicine', 'chemistry', 'biology'],
        work: 'Work with medicines and pharmaceutical care within the scope permitted by professional training and registration.',
        explore: 'Investigate pharmacy education routes such as D.Pharm, B.Pharm or Pharm.D; review approved qualifications and institution recognition.',
        experiment: 'Compare the publicly available syllabuses of two pharmacy programmes; list your questions about laboratory work and supervised training.',
        verify: 'Use PCI-approved institution and qualification information; pharmacist registration is handled by State Pharmacy Councils. Do not treat a short course as professional authorisation.',
        source: regulator('Pharmacy Council of India', 'FAQs: approved pharmacy education and pharmacist registration', 'https://pci.gov.in/en/faqs/'),
    },
    {
        id: 'accounts-assistant', title: 'Accounts assistant', sector: 'business', stages: ['school-leaver', 'college'],
        keywords: ['accounting', 'commerce', 'B.Com', 'finance', 'bank reconciliation', 'bookkeeping', 'excel'],
        work: 'Maintain financial transaction records, help reconcile balances and prepare reports for review by senior staff.',
        explore: 'Explore commerce and accounting education or recognised bookkeeping and accounts training; compare spreadsheet and accounting software practice.',
        experiment: 'Make a fictional monthly expense ledger and reconcile it against a fictional bank statement.',
        verify: 'Check current qualification availability and actual employer requirements. This role does not establish chartered accountant status.',
        source: nqrSource('https://nqr.gov.in/qualifications/11243', 'Accounts Assistant qualification reference'),
    },
    {
        id: 'solar-pv-installer', title: 'Solar PV installer – electrical', sector: 'green', stages: ['school-leaver', 'college'],
        keywords: ['solar', 'renewable energy', 'electrical', 'green jobs', 'ITI', 'diploma', 'technician'],
        work: 'Assist with setting up and checking the electrical components of photovoltaic systems, following applicable safety practices and standards.',
        explore: 'Investigate electrical and solar installation skills qualifications, including the NCVET-listed role, and supervised training providers.',
        experiment: 'Read an introductory explanation of solar energy and sketch a conceptual diagram. Do not work on live electrical equipment.',
        verify: 'Review the latest qualification, prerequisites, recognised provider and hands-on safety supervision. Verify any local licensing or employer requirements.',
        source: nqrSource('https://nqr.gov.in/qualifications/11689', 'Solar PV Installer – Electrical qualification', 'The source listed validity through 29 May 2027 when reviewed. This is not evidence of a course seat or available training centre.'),
    },
    {
        id: 'precision-farming-technician', title: 'Precision farming technician', sector: 'green', stages: ['school-leaver', 'college'],
        keywords: ['agriculture', 'farming', 'GIS', 'GPS', 'crop', 'sensors', 'agricultural technology'],
        work: 'Use agricultural data and technology to understand field conditions and support better farming decisions.',
        explore: 'Explore agriculture, agricultural technology and data mapping education, including current training on field data and sensors.',
        experiment: 'Make a crop-calendar or field observation table using fictional data; compare observations by season.',
        verify: 'The linked qualification record is historical. Look for its latest revision or another current recognised training route before enrolling.',
        source: nqrSource('https://www.nqr.gov.in/qualifications/3715', 'Precision Farming Technician qualification', 'The displayed version was valid through 5 January 2026; historical reference only, not a current course offer.'),
    },
    {
        id: 'retail-sales-associate', title: 'Retail sales associate', sector: 'services', stages: ['school-leaver', 'college'],
        keywords: ['retail', 'customer', 'sales', 'business', 'store', 'products', 'service'],
        work: 'Help customers understand products, respond to questions and support effective service in a retail setting.',
        explore: 'Investigate retail operations, business or customer-service training; prioritise practical communication and product knowledge.',
        experiment: 'Practise explaining two fictional products honestly, including their limitations, to a friend.',
        verify: 'Check the latest qualification and provider, training costs and role requirements. Avoid paying anyone who promises a job placement.',
        source: nqrSource('https://nqr.gov.in/qualification/file/Retail%20Sales%20Associate_QF.pdf#page=3', 'Retail Sales Associate qualification file'),
    },
    {
        id: 'food-beverage-associate', title: 'Food and beverage service associate', sector: 'services', stages: ['school-leaver', 'college'],
        keywords: ['hospitality', 'hotel management', 'restaurant', 'food service', 'customer', 'tourism'],
        work: 'Welcome guests, handle orders and assist with food and beverage service in hospitality settings.',
        explore: 'Investigate hotel management, hospitality or food-and-beverage service skills training. Review practical service experience.',
        experiment: 'Practise a fictional guest interaction, including dietary questions and respectful communication.',
        verify: 'Check current training and assessment arrangements, hygienic working practices, employer requirements and actual costs.',
        source: nqrSource('https://nqr.gov.in/sites/default/files/QP_Food%20%26%20Beverage%20Service%20Associate.pdf#page=4', 'Food & Beverage Service – Associate qualification pack'),
    },
    {
        id: 'architect', title: 'Architect', sector: 'professional', stages: ['school', 'school-leaver', 'college'],
        keywords: ['architecture', 'B.Arch', 'building', 'design', 'drawing', 'planning'],
        work: 'Study the planning and design of buildings and spaces, balancing the needs of users, site conditions and design constraints.',
        explore: 'Investigate recognised architectural education, including B.Arch programmes, and compare curricula, studio work and current entrance requirements.',
        experiment: 'Sketch a simple room layout and explain how it could be comfortable and accessible. This is a learning exercise, not a construction plan.',
        verify: 'Check Council of Architecture recognised qualifications and current registration requirements before using the protected professional title.',
        source: regulator('Council of Architecture', 'Recognised qualifications and architect registration', 'https://coa.gov.in/index1.php?lang=1&level=0&lid=4&linkid=3'),
    },
    {
        id: 'legal-practice', title: 'Legal practice (advocate pathway)', sector: 'professional', stages: ['school', 'school-leaver', 'college'],
        keywords: ['law', 'LLB', 'BA LLB', 'advocate', 'legal services', 'legal research', 'AIBE'],
        work: 'Research and interpret legal material and help represent clients within professional rules, depending on training and authorisation.',
        explore: 'Investigate three-year or five-year recognised law education pathways and the current Bar Council of India and All India Bar Examination information.',
        experiment: 'Read a public court judgment or a statute and write a neutral one-page summary. This is a study exercise, not legal advice.',
        verify: 'Confirm institution recognition, current examination and enrolment conditions, and professional practice rules. Admission to an LL.B programme alone is not practice authorisation.',
        source: regulator('Bar Council of India / All India Bar Examination', 'Current AIBE notices and eligibility information', 'https://www.allindiabarexamination.com/'),
    },
] as const satisfies readonly CareerPathway[];

export const CAREER_ACTION_LINKS = [
    { title: 'National Career Service', publisher: 'Ministry of Labour and Employment', url: 'https://ncs.gov.in/', detail: 'Explore employment and career services on the official portal. Independently verify any employer or posting.' },
    { title: 'National Qualification Register', publisher: 'NCVET', url: 'https://www.nqr.gov.in/', detail: 'Check the latest qualification version, standards, provider and other applicable training information.' },
    { title: 'Skill India Digital Hub', publisher: 'Ministry of Skill Development and Entrepreneurship', url: 'https://web.skillindiadigital.gov.in/', detail: 'Explore skills learning, certifications and apprenticeship pathways; confirm actual availability and conditions.' },
    { title: 'National Apprenticeship Training Scheme', publisher: 'Ministry of Education', url: 'https://nats.education.gov.in/', detail: 'Investigate graduate, diploma and vocational apprenticeship opportunities; check current eligibility, employer and vacancy.' },
] as const;
