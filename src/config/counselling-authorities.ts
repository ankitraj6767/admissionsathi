/** Reviewed official orientation links, not a live schedule or full seat list.
 * Sources were checked 26 December 2026. The displayed 2026 route scope must
 * not be carried forward as a guarantee of 2027 rules. */
export const COUNSELLING_SOURCES_REVIEWED_ON = '2026-12-26';
export const COUNSELLING_DISCIPLINES = ['Engineering & architecture', 'Medical & dental', 'AYUSH', 'Other professional courses'] as const;
export type CounsellingDiscipline = (typeof COUNSELLING_DISCIPLINES)[number];

export interface OfficialCounsellingRoute {
    id: string;
    scope: 'national' | 'state';
    state?: { slug: string; name: string };
    name: string;
    authority: string;
    disciplines: readonly CounsellingDiscipline[];
    coverage: string;
    examContext: string;
    portalUrl: string;
    sourceUrl: string;
    sourceLabel: string;
    portalNote?: string;
    additionalSource?: { url: string; label: string };
}

export const OFFICIAL_COUNSELLING_ROUTES: readonly OfficialCounsellingRoute[] = [
    {
        id: 'josaa', scope: 'national', name: 'JoSAA joint seat allocation', authority: 'Joint Seat Allocation Authority',
        disciplines: ['Engineering & architecture'],
        coverage: 'The 2026 scheme coordinates admissions for participating IITs, IISc and the NIT+ system. Check the current institute and programme list.',
        examContext: 'JEE Main / JEE Advanced routes depend on the programme and institution. The examination registration is separate from JoSAA.',
        portalUrl: 'https://josaa.nic.in/', sourceUrl: 'https://josaa.nic.in/participating-institutes/', sourceLabel: 'Official participating institution list',
    },
    {
        id: 'csab-special', scope: 'national', name: 'CSAB Special Rounds', authority: 'Central Seat Allocation Board',
        disciplines: ['Engineering & architecture'],
        coverage: 'A separate allocation route for selected vacant NIT+ seats after JoSAA, under the relevant cycle’s rules.',
        examContext: 'Check the JEE Main rank requirements and fresh registration rules for CSAB; participation in JoSAA does not itself complete CSAB registration.',
        portalUrl: 'https://csab.nic.in/', sourceUrl: 'https://csab.nic.in/csab-special/', sourceLabel: 'Official CSAB Special Rounds',
    },
    {
        id: 'mcc-ug', scope: 'national', name: 'MCC undergraduate medical counselling', authority: 'Medical Counselling Committee, DGHS',
        disciplines: ['Medical & dental'],
        coverage: 'For MBBS/BDS seats and other seats covered by MCC’s undergraduate scheme, including the specified All India and institutional routes. State quota routes can be separate.',
        examContext: 'NEET UG examination and MCC seat counselling use distinct processes. Confirm the exact quota and institution in the current bulletin.',
        portalUrl: 'https://mcc.nic.in/ug-medical-counselling/', sourceUrl: 'https://mcc.nic.in/about-department/', sourceLabel: 'Official MCC scope',
    },
    {
        id: 'mcc-pg', scope: 'national', name: 'MCC postgraduate medical counselling', authority: 'Medical Counselling Committee, DGHS',
        disciplines: ['Medical & dental'],
        coverage: 'MCC coordinates the states and institutions covered by the postgraduate medical counselling scheme. Check the applicable course and PG/DNB notice.',
        examContext: 'Use the separate exam issuer for examination registration, then consult MCC for the applicable allocation route. Do not assume every PG seat uses MCC.',
        portalUrl: 'https://mcc.nic.in/pg-medical-counselling/', sourceUrl: 'https://mcc.nic.in/about-pg-medical/', sourceLabel: 'Official PG counselling scope',
    },
    {
        id: 'aaccc', scope: 'national', name: 'AACCC AYUSH counselling', authority: 'Ayush Admissions Central Counseling Committee',
        disciplines: ['AYUSH'],
        coverage: 'All India and designated institutional AYUSH UG/PG seats covered by AACCC. Separate state/UT routes may cover other seats.',
        examContext: 'NEET UG or AIAPGET qualification is relevant for the respective levels; check current AACCC registration, category and eligibility rules.',
        portalUrl: 'https://aaccc.gov.in/', sourceUrl: 'https://aaccc.gov.in/counselling-admissions/', sourceLabel: 'Official AYUSH counselling scope',
    },
    {
        id: 'bihar-ugeac', scope: 'state', state: { slug: 'bihar', name: 'Bihar' }, name: 'BCECEB / UGEAC', authority: 'Bihar Combined Entrance Competitive Examination Board',
        disciplines: ['Engineering & architecture'],
        coverage: 'The 2026 UGEAC route covers designated undergraduate engineering admissions in Bihar. Use the Board’s separate notices for other programmes.',
        examContext: 'UGEAC B.E./B.Tech uses the applicable JEE Main result under the 2026 prospectus. Counselling registration and choice submission are separate.',
        portalUrl: 'https://bceceboard.bihar.gov.in/', sourceUrl: 'https://bceceboard.bihar.gov.in/pdf_Pros/PROS_UGEAC26.pdf', sourceLabel: '2026 UGEAC official prospectus',
    },
    {
        id: 'delhi-jac', scope: 'state', state: { slug: 'delhi', name: 'Delhi' }, name: 'JAC Delhi', authority: 'Joint Admission Committee, Delhi',
        disciplines: ['Engineering & architecture'],
        coverage: 'B.Tech/B.Arch programmes at participating Delhi government-funded universities under JAC Delhi; this is not a universal Delhi admissions portal.',
        examContext: 'The JAC Delhi portal describes selection using JEE Main ranks, followed by its own counselling and participation requirements.',
        portalUrl: 'https://jacdelhi.admissions.nic.in/', sourceUrl: 'https://jacdelhi.admissions.nic.in/about-jac-delhi/', sourceLabel: 'Official JAC Delhi scope',
    },
    {
        id: 'gujarat-acpc', scope: 'state', state: { slug: 'gujarat', name: 'Gujarat' }, name: 'ACPC', authority: 'Admission Committee for Professional Courses',
        disciplines: ['Engineering & architecture', 'Other professional courses'],
        coverage: 'Admission procedures for specified professional degree courses in Gujarat. Select the correct course and year on the committee website.',
        examContext: 'The relevant programme bulletin controls the qualifying exam/merit route and registration; do not assume one entrance result applies across courses.',
        portalUrl: 'https://gujacpc.admissions.nic.in/', sourceUrl: 'https://gujacpc.admissions.nic.in/about-acpc/', sourceLabel: 'Official ACPC authority',
    },
    {
        id: 'haryana-hstes', scope: 'state', state: { slug: 'haryana', name: 'Haryana' }, name: 'HSTES technical admissions', authority: 'Haryana State Technical Education Society',
        disciplines: ['Engineering & architecture', 'Other professional courses'],
        coverage: 'Designated graduate and diploma technical admissions, with programme-specific rules and schedules.',
        examContext: 'For 2026 B.E./B.Tech the authority describes JEE Main rank; other programmes have different examination and selection routes.',
        portalUrl: 'https://www.hstes.org.in/', sourceUrl: 'https://www.hstes.org.in/Introduction', sourceLabel: 'Official HSTES scope',
    },
    {
        id: 'karnataka-kea', scope: 'state', state: { slug: 'karnataka', name: 'Karnataka' }, name: 'KEA', authority: 'Karnataka Examinations Authority',
        disciplines: ['Engineering & architecture', 'Medical & dental', 'AYUSH', 'Other professional courses'],
        coverage: 'The KEA admissions portal provides separate links for UGCET, UGNEET, PGCET and other programme processes. Choose the designated course.',
        examContext: 'Examination application, option entry and allotment are course-specific; check the correct notice before taking action.',
        portalUrl: 'https://cetonline.karnataka.gov.in/kea/', sourceUrl: 'https://cetonline.karnataka.gov.in/kea/', sourceLabel: 'Official KEA Admission section',
    },
    {
        id: 'kerala-cee', scope: 'state', state: { slug: 'kerala', name: 'Kerala' }, name: 'CEE Kerala / KEAM', authority: 'Commissioner for Entrance Examinations, Kerala',
        disciplines: ['Engineering & architecture', 'Medical & dental', 'AYUSH', 'Other professional courses'],
        coverage: 'Entrance and centralised allotment services for selected professional UG/PG routes, including KEAM-related courses.',
        examContext: 'The 2026 prospectus establishes course-specific rank lists and option registration; the applicable exam may differ across streams.',
        portalUrl: 'https://cee.kerala.gov.in/cee/index.php', sourceUrl: 'https://cee.kerala.gov.in/keamonline2026/pdf/Prospectus.pdf', sourceLabel: 'Official 2026 KEAM prospectus',
    },
    {
        id: 'maharashtra-cet', scope: 'state', state: { slug: 'maharashtra', name: 'Maharashtra' }, name: 'State CET Cell / CAP', authority: 'State Common Entrance Test Cell, Maharashtra',
        disciplines: ['Engineering & architecture', 'Other professional courses'],
        coverage: 'The state CET Cell publishes entrance notices and links to course-specific Centralised Admission Process (CAP) pages.',
        examContext: 'CET exam registration and the relevant CAP admission process are distinct; check the selected programme’s qualifying-route and document rules.',
        portalUrl: 'https://cetcell.mahacet.org/', sourceUrl: 'https://cetcell.mahacet.org/wp-content/uploads/2023/12/MHT-CET-2026-Information-Brochure-Updated-on-10.02.2026.pdf', sourceLabel: 'Official MHT-CET 2026 information brochure',
    },
    {
        id: 'odisha-ojee', scope: 'state', state: { slug: 'odisha', name: 'Odisha' }, name: 'OJEE counselling', authority: 'Odisha Joint Entrance Examination Committee',
        disciplines: ['Engineering & architecture', 'Medical & dental', 'AYUSH', 'Other professional courses'],
        coverage: 'The official OJEE portal links the designated professional course entrance and seat counselling streams, including a state MBBS/BDS counselling section.',
        examContext: 'The qualifying exam and registration route vary by programme; select the matching notice and applicable seat type.',
        portalUrl: 'https://ojee.nic.in/', sourceUrl: 'https://ojee.nic.in/about-ojee/', sourceLabel: 'Official OJEE scope',
        additionalSource: { url: 'https://ojee.nic.in/couselling-for-mbbs_bds_courses/', label: 'Official Odisha MBBS/BDS counselling page' },
    },
    {
        id: 'tamil-nadu-tnea', scope: 'state', state: { slug: 'tamil-nadu', name: 'Tamil Nadu' }, name: 'TNEA', authority: 'Directorate of Technical Education, Tamil Nadu',
        disciplines: ['Engineering & architecture'],
        coverage: 'Designated Tamil Nadu engineering admissions use the TNEA registration, preference submission and allotment process.',
        examContext: 'Review the programme-specific eligibility and academic merit requirements; TNEA is not the JEE Main application portal.',
        portalUrl: 'https://www.tneaonline.org/', sourceUrl: 'https://static.tneaonline.org/docs/4_Instructions_for_Registration_in_English_2026.pdf?t=1780358400023#page=2', sourceLabel: 'Official TNEA 2026 instructions',
        additionalSource: { url: 'https://govt-diffabled.tneaonline.org/', label: 'Official TNEA page identifying general portal' },
        portalNote: 'The general portal is identified by the official special-category page; direct portal access could not be independently checked during this review. Use the published instruction PDF if it is unavailable.',
    },
    {
        id: 'west-bengal-wbjee', scope: 'state', state: { slug: 'west-bengal', name: 'West Bengal' }, name: 'WBJEEB / WBJEE', authority: 'West Bengal Joint Entrance Examinations Board',
        disciplines: ['Engineering & architecture', 'Other professional courses'],
        coverage: 'The WBJEE route covers designated undergraduate engineering, technology, pharmacy and architecture courses, with separate counselling notices and exam information.',
        examContext: 'The relevant board examination and counselling notice have distinct instructions. Check the specific programme and cycle.',
        portalUrl: 'https://wbjeeb.nic.in/wbjee/', sourceUrl: 'https://wbjeeb.nic.in/wbjee-2/', sourceLabel: 'Official board scope',
    },
];

export const EXAM_REGISTRATION_PORTALS = [
    { name: 'JEE Main', publisher: 'National Testing Agency', url: 'https://jeemain.nta.nic.in/', context: 'Entrance exam notices, exam registration and results.' },
    { name: 'JEE Advanced', publisher: 'Organising IIT / Joint Admission Board', url: 'https://jeeadv.ac.in/', context: 'Advanced examination information; JoSAA is the separate seat allocation route.' },
    { name: 'NEET UG', publisher: 'National Testing Agency', url: 'https://neet.nta.nic.in/', context: 'Entrance exam information; MCC, AACCC or a state authority may handle the relevant seat route.' },
] as const;

export const COUNSELLING_CHECKLIST = [
    'Find the issuer and the current academic cycle for your programme, seat type and institution.',
    'Review the complete current eligibility, quota, document, registration and participation rules; exam qualification alone may not complete counselling registration.',
    'Check the official calendar, fee and refund rules, choice procedure and seat matrix before submitting anything.',
    'Read the allotment, acceptance, upgrade/withdrawal and reporting instructions applicable to your actual round.',
    'Use only the official portal for credentials, certificates, fees and candidate data. Do not assume a third-party counselling service can allocate seats.',
] as const;
