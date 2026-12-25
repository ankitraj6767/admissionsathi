/** Reviewed official public authorities. These are navigation references, never profile-level approvals. */
export const VERIFICATION_REVIEWED_ON = '2026-12-25';
export const VERIFICATION_REVIEWED_LABEL = '25 December 2026 (UTC)';
export const NIRF_EDITION_REVIEW = {
    checkedOn: VERIFICATION_REVIEWED_ON,
    latestPublishedEditionObserved: 2025,
    edition2026Verified: false,
    issuerUrl: 'https://www.nirfindia.org/Home/Index',
    publishedEditionUrl: 'https://www.nirfindia.org/Rankings/2025/Ranking.html',
    reviewSummary: 'The official ranking menu showed 2025 through 2016; the proposed 2026 ranking archive returned not found. No official 2026 ranking edition was verified during this review. Check the issuer for any publication since that date.',
} as const;

export const VERIFICATION_FIELDS = [
    { id: 'general', label: 'General university / college' },
    { id: 'technical', label: 'Engineering, technology & management' },
    { id: 'medicine', label: 'Medicine (MBBS and PG)' },
    { id: 'dental', label: 'Dental education' },
    { id: 'pharmacy', label: 'Pharmacy' },
    { id: 'architecture', label: 'Architecture' },
    { id: 'nursing', label: 'Nursing' },
    { id: 'law', label: 'Law' },
    { id: 'other', label: 'Other or uncertain' },
] as const;
export const VERIFICATION_MODES = [
    { id: 'campus', label: 'On-campus / regular' },
    { id: 'distance-online', label: 'Distance or online' },
] as const;
export type VerificationField = typeof VERIFICATION_FIELDS[number]['id'];
export type VerificationMode = typeof VERIFICATION_MODES[number]['id'];
export type VerificationKind = 'recognition' | 'approval' | 'accreditation' | 'official-notices';
export interface VerificationLink {
    label: string;
    url: string;
}
export interface VerificationAuthority {
    id: string;
    shortName: string;
    title: string;
    kind: VerificationKind;
    fields: readonly VerificationField[] | 'all';
    distanceOnly?: boolean;
    scope: string;
    checks: readonly string[];
    caution: string;
    primary: VerificationLink;
    supporting?: readonly VerificationLink[];
    status: 'portal-reviewed' | 'information-only';
}

export const VERIFICATION_AUTHORITIES = [
    {
        id: 'ugc', shortName: 'UGC', title: 'University Grants Commission', kind: 'recognition', fields: 'all',
        scope: 'Official university categories, degree-awarding authority and institution notices.',
        checks: ['Match the exact university or degree-awarding body and official website.', 'For an affiliated college, separately verify affiliation, the actual campus, programme and award.', 'Check current UGC notices and any statutory professional regulator.'],
        caution: 'A university appearing in a list is not a blanket approval of every affiliated college, programme, campus or mode. Institutions of national importance or other statutory bodies may have separate legal frameworks.',
        primary: { label: 'Open official university directory', url: 'https://www.ugc.gov.in/universitydetails/university?type=LZ1FUMk6U2JWGNLvhWfVSA%3D%3D' },
        supporting: [
            { label: 'UGC institutions violating regulations / fake-university notices', url: 'https://www.ugc.gov.in/universitydetails/HEIs_Violating_Regulations?tab=fakeuni' },
            { label: 'Official UGC public verification notice', url: 'https://www.ugc.gov.in/pdfnews/8745845_Public-Notice-Fake-University.pdf#page=1' },
        ], status: 'portal-reviewed',
    },
    {
        id: 'ugc-deb', shortName: 'UGC DEB', title: 'Distance Education Bureau', kind: 'recognition', fields: 'all', distanceOnly: true,
        scope: 'Academic-session-specific recognition of open/distance learning and online programmes.',
        checks: ['Select the admission academic year/session and exact mode (open/distance or online).', 'Match the exact institution and programme, not simply the university name.', 'Check applicable mode restrictions and whether the provider is the recognised institution rather than an unauthorised franchise.'],
        caution: 'A regular on-campus programme or prior-year recognition does not establish eligibility to enrol in an online or distance offering now. The portal may need filters before results appear.',
        primary: { label: 'Open DEB recognition lookup', url: 'https://deb.ugc.ac.in/Recognition' },
        supporting: [
            { label: 'Official DEB student FAQs', url: 'https://deb.ugc.ac.in/FAQ' },
            { label: 'DEB home and notices', url: 'https://deb.ugc.ac.in/' },
        ], status: 'portal-reviewed',
    },
    {
        id: 'aicte', shortName: 'AICTE', title: 'All India Council for Technical Education', kind: 'approval', fields: ['technical', 'architecture', 'pharmacy', 'other'],
        scope: 'Technical education approval information, where applicable to the institution and programme.',
        checks: ['Open the approved universities/institutes dashboard and select the applicable academic year, level and programme.', 'Match the exact institution, campus and course; read its approval decision or official extension letter.', 'Read current closed-course, closed-institute and unapproved notices where relevant.'],
        caution: 'Approval requirements differ by institution type, programme and regulatory authority. Do not assume that absence in one dashboard independently proves an institution unlawful or that every institution requires the same approval.',
        primary: { label: 'Open AICTE approved institutes dashboard', url: 'https://facilities.aicte-india.org/dashboard/pages/angulardashboard.php#!/approved' },
        supporting: [{ label: 'AICTE official dashboard', url: 'https://facilities.aicte-india.org/dashboard/pages/angulardashboard.php' }], status: 'portal-reviewed',
    },
    {
        id: 'nmc', shortName: 'NMC', title: 'National Medical Commission', kind: 'recognition', fields: ['medicine'],
        scope: 'Medical institution and course records, current recognition and related seat-matrix notices.',
        checks: ['Search by college and course; distinguish MBBS from the exact postgraduate qualification.', 'Match the university, location, current academic session and recognition/permission details.', 'Read the relevant current notices and any separate official information for institutes of national importance.'],
        caution: 'One recognised course does not establish recognition of every specialty or a current seat. Check the official counselling/admission authority for the relevant round and year.',
        primary: { label: 'Search medical colleges and courses', url: 'https://nmc.org.in/information-desk-college-and-course-search' },
        status: 'portal-reviewed',
    },
    {
        id: 'pci', shortName: 'PCI', title: 'Pharmacy Council of India', kind: 'approval', fields: ['pharmacy'],
        scope: 'Separate official lists for approved pharmacy programme types.',
        checks: ['Open the list for the exact award (D.Pharm, B.Pharm, Pharm.D or M.Pharm).', 'Match the institute, PCI code, examining authority and decision.', 'Confirm the academic session, programme-specific conditions and any current updates.'],
        caution: 'Approval for one pharmacy qualification is not approval for another. Check all applicable affiliation and other regulatory requirements as well.',
        primary: { label: 'Approved degree institutions (B.Pharm)', url: 'https://www.pci.gov.in/en/approved-institute/approved-degree-institutions-us-12/' },
        supporting: [
            { label: 'Approved diploma institutions (D.Pharm)', url: 'https://www.pci.gov.in/en/approved-institute/approved-diploma-institutions-u-s-12/' },
            { label: 'Approved Pharm.D institutions', url: 'https://www.pci.gov.in/en/approved-institute/approved-institutions-for-pharm-d/' },
            { label: 'Approved M.Pharm institutions', url: 'https://www.pci.gov.in/en/approved-institute/approved-institutions-for-m-pharm-courses/' },
            { label: 'Official PCI admission and approval notice', url: 'https://www.pci.gov.in/media/documents/POLICY-14011_19_2025-POLICY_.pdf#page=1' },
        ], status: 'portal-reviewed',
    },
    {
        id: 'coa', shortName: 'CoA', title: 'Council of Architecture', kind: 'approval', fields: ['architecture'],
        scope: 'Official architecture institution lists by academic year and UG, PG or diploma level.',
        checks: ['Select the list for your academic year and award level.', 'Match the exact architectural institution, college or campus and qualification.', 'Read the approval handbook or programme-specific official notice where applicable.'],
        caution: 'An institute’s presence in an architecture list does not establish approval of an unrelated planning, design or engineering programme.',
        primary: { label: 'Open official architecture institution lists', url: 'https://coa.gov.in/architectural_institutions.php' },
        status: 'portal-reviewed',
    },
    {
        id: 'ndc', shortName: 'NDC', title: 'National Dental Commission', kind: 'recognition', fields: ['dental'],
        scope: 'Official dental college search on the regulator’s existing dciindia.gov.in portal.',
        checks: ['Select the exact dental course or specialty and state; match the institution name and location.', 'Read current institutional/course recognition or permission records.', 'Check the official admission/counselling authority for the current session separately.'],
        caution: 'The official dental portal uses the legacy dciindia.gov.in domain and currently identifies itself as National Dental Commission. Neither a listing nor an historical rank alone establishes a current admission offer.',
        primary: { label: 'Open official dental college search', url: 'https://dciindia.gov.in/CollegeSearch.aspx?ColName=&CourseId=1&SplId=0&StateId=' },
        supporting: [{ label: 'Official dental regulator website and notices', url: 'https://dciindia.gov.in/Home.aspx' }], status: 'portal-reviewed',
    },
    {
        id: 'inc', shortName: 'INC', title: 'Indian Nursing Council', kind: 'recognition', fields: ['nursing'],
        scope: 'State Nursing Council-recognised institutions and programmes found suitable in published inspection lists.',
        checks: ['Choose the appropriate academic year and exact programme (such as B.Sc Nursing or GNM).', 'Match the institution and address, and read suitability/recognition and any withdrawal notice.', 'Confirm applicable State Nursing Council recognition and current admission requirements.'],
        caution: 'One nursing programme or year listed does not establish suitability for a different course or year.',
        primary: { label: 'Open official nursing institution lists and notices', url: 'https://www.indiannursingcouncil.org/nursing-institute-for-the-year-2025-26-and-2026-27' },
        supporting: [{ label: 'Public nursing institution report', url: 'https://online.indiannursingcouncil.org/Reports/YearlyReportByState.aspx' }], status: 'portal-reviewed',
    },
    {
        id: 'bci', shortName: 'BCI', title: 'Bar Council of India', kind: 'official-notices', fields: ['law'],
        scope: 'Legal education notices, current restrictions and approval guidance for law courses and centres.',
        checks: ['Review the current legal education notices and prohibited-centre lists.', 'Request the institution’s current approval of affiliation or recognised degree documentation for your exact law course.', 'Verify unclear or missing information with the Bar Council before relying on any college claim.'],
        caution: 'These are regulatory notices, not a complete positive approved-college lookup verified during this review. Absence from a prohibited list is not proof of approval.',
        primary: { label: 'Official BCI legal education notices', url: 'https://www.barcouncilofindia.org/info/notifications/le' },
        supporting: [{ label: 'Official BCI website', url: 'https://www.barcouncilofindia.org/' }], status: 'information-only',
    },
    {
        id: 'nba', shortName: 'NBA', title: 'National Board of Accreditation', kind: 'accreditation', fields: ['technical', 'architecture', 'pharmacy', 'other'],
        scope: 'Programme-level accreditation records, levels and accreditation periods.',
        checks: ['Search by institution and exact programme or branch; match its level and campus.', 'Check the accreditation period, including end date and any later extension.', 'Confirm that the programme is covered for the relevant period, not merely an adjacent department.'],
        caution: 'NBA accreditation is programme-specific. It is not a ranking, a blanket accreditation of every course or a substitute for statutory recognition and approval.',
        primary: { label: 'Search official NBA accredited programmes', url: 'https://www.nbaind.org/accreditationprogram/AccreditedProgram' },
        status: 'portal-reviewed',
    },
    {
        id: 'naac', shortName: 'NAAC', title: 'National Assessment and Accreditation Council', kind: 'accreditation', fields: 'all',
        scope: 'Institution-level assessment and accreditation of colleges and universities.',
        checks: ['Request the exact institution’s current accreditation certificate and validity period.', 'Verify the certificate or current published result through NAAC when its public resources are available.', 'Check whether the certificate covers the same institution and campus; review the current framework rather than assuming a historical grade remains valid.'],
        caution: 'NAAC’s public website did not load during this review. The link below is UGC’s official description of NAAC, not a current public accreditation result lookup. No institution’s NAAC status has been checked here.',
        primary: { label: 'Official UGC information about NAAC', url: 'https://www.ugc.gov.in/Aboutus/NAAC' },
        supporting: [{ label: 'NAAC official website (availability may vary)', url: 'https://www.naac.gov.in/' }], status: 'information-only',
    },
] as const satisfies readonly VerificationAuthority[];

export const VERIFICATION_CHECKLIST = [
    { id: 'identity', label: 'Match the exact institution, campus, address and degree-awarding body.' },
    { id: 'programme', label: 'Confirm the exact programme title, level, study mode and admission academic session.' },
    { id: 'recognition', label: 'Read current recognition, affiliation and applicable regulator approval records.' },
    { id: 'validity', label: 'Check accreditation or approval dates and any current adverse or withdrawal notices.' },
    { id: 'admission', label: 'Cross-check official admission routes and the current prospectus before paying.' },
    { id: 'evidence', label: 'Save official source links and ask the relevant authority about discrepancies.' },
] as const;
