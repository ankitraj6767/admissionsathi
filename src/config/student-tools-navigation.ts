import type { NavNode } from '@/types/navigation';
import { HISTORICAL_RANK_GUIDES } from '@/config/historical-rank-guides';

export const STUDENT_TOOL_LINKS = [
    { url: '/admission-planner', headerGroup: 'Planning & career', label: 'Admission planner', icon: 'CalendarDays', description: 'Plan applications and deadlines', headerParent: '/counselling', footerParent: '/predictors' },
    { url: '/compare-programmes', headerGroup: 'Tools', label: 'Compare exact programmes', icon: 'BookOpenCheck', description: 'Compare source-linked programme fee evidence and scope', headerParent: '/colleges', footerParent: '/colleges' },
    { url: '/college-match', headerGroup: 'Tools', label: 'Find my college match', icon: 'Target', description: 'Shortlist by your preferences', headerParent: '/colleges', footerParent: '/predictors' },
    { url: '/cat-minimum-percentile-criteria', headerGroup: 'Official rank evidence', label: 'CAT IIM minimum criteria', icon: 'BarChart3', description: 'Official programme and category percentile criteria', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/jee-main-historical-rank-match', headerGroup: 'Historical rank evidence', label: 'JEE Main historical rank match', icon: 'BarChart3', description: 'Exact JoSAA 2026 seat-pool and rank-list comparison', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/clat-pg-historical-ranks', headerGroup: 'Official rank evidence', label: 'CLAT PG LL.M. historical ranks', icon: 'BarChart3', description: 'Official 2026 Round 1 programme and category rank evidence', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/clat-historical-ranks', headerGroup: 'Historical rank evidence', label: 'CLAT UG historical ranks', icon: 'BarChart3', description: 'Official Round I 2026 reservation and AIR cutoffs', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/neet-ug-score-evidence', headerGroup: 'Official rank evidence', label: 'NEET UG historical score bounds', icon: 'BarChart3', description: 'NTA aggregate score counts and historical rank bounds', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/neet-ug-mcc-historical-ranks', headerGroup: 'Historical rank evidence', label: 'MCC NEET UG historical ranks', icon: 'BarChart3', description: 'National Round I 2026 observed allotted rank ranges', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/neet-pg-mcc-historical-ranks', headerGroup: 'Historical rank evidence', label: 'MCC NEET PG historical ranks', icon: 'BarChart3', description: 'National Round I 2026 observed allotted rank ranges', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/du-cuet-historical-scores', headerGroup: 'Historical rank evidence', label: 'DU CUET historical scores', icon: 'BarChart3', description: 'Official 2026 Round I programme and category thresholds', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/rank-evidence', headerGroup: 'Official rank evidence', label: 'Rank evidence & estimator', icon: 'BarChart3', description: 'Official score–rank evidence and historical cutoffs', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/historical-admission-ranks', headerGroup: 'Historical rank evidence', label: 'All historical rank source guides', icon: 'BookOpenCheck', description: 'Choose the official exam, region, cycle and metric', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/josaa-cutoffs', headerGroup: 'Historical rank evidence', label: 'JoSAA historical cutoffs', icon: 'BarChart3', description: 'Official 2026 IIT Round 5 opening and closing ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/josaa-iiit-gfti-historical-ranks', headerGroup: 'Historical rank evidence', label: 'JoSAA IIIT/GFTI historical ranks', icon: 'BarChart3', description: 'Official selected IIIT and GFTI 2026 engineering rank pairs', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/josaa-nit-historical-ranks', headerGroup: 'Historical rank evidence', label: 'JoSAA NIT historical ranks', icon: 'BarChart3', description: 'Official 2026 Round 5 selected NIT engineering rank pairs', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/admission-calendar', headerGroup: 'Official dates & notices', label: 'Admission calendar', icon: 'CalendarDays', description: 'Official exam and scholarship dates', headerParent: '/exams', footerParent: '/exams' },
    { url: '/education-cost-planner', headerGroup: 'Funding & scholarships', label: 'Education cost planner', icon: 'Calculator', description: 'Plan multi-year costs with your own figures', headerParent: '/education-loans', footerParent: '/education-loans' },
    { url: '/education-funding', headerGroup: 'Funding & scholarships', label: 'Official funding resources', icon: 'Landmark', description: 'Scholarships, education loan portals and financial literacy', headerParent: '/education-loans', footerParent: '/education-loans' },
    { url: '/college-decision', headerGroup: 'Tools', label: 'College choice worksheet', icon: 'ClipboardList', description: 'Compare colleges using your own criteria', headerParent: '/colleges', footerParent: '/predictors' },
    { url: '/official-exam-catalogue', headerGroup: 'Official exam catalogue', label: 'Official examination catalogue', icon: 'BookOpenCheck', description: 'Reviewed issuer identities and source-linked milestones', headerParent: '/exams', footerParent: '/exams' },
    { url: '/official-exam-calendar', headerGroup: 'Official exam catalogue', label: 'Exam source calendar', icon: 'CalendarDays', description: 'Reviewed issuer dates, editions and historical notices', headerParent: '/exams', footerParent: '/exams' },
    { url: '/official-exam-resources', headerGroup: 'Official preparation resources', label: 'Official exam resources', icon: 'BookOpenCheck', description: 'Issuer-provided preparation links', headerParent: '/exams', footerParent: '/resources' },
    { url: '/career-explorer', headerGroup: 'Planning & career', label: 'Career explorer', icon: 'Compass', description: 'Explore study routes and career pathways', headerParent: '/counselling', footerParent: '/counselling' },
    { url: '/scholarship-finder', headerGroup: 'Funding & scholarships', label: 'Scholarship finder', icon: 'Award', description: 'Explore reviewed government scholarship schemes', headerParent: '/education-loans', footerParent: '/education-loans' },
    { url: '/counselling-authorities', headerGroup: 'Official counselling portals', label: 'Official counselling authorities', icon: 'Landmark', description: 'Find the official national and state seat-allocation portals', headerParent: '/counselling', footerParent: '/counselling' },
    { url: '/official-institution-catalogue', headerGroup: 'Recognition & accreditation', label: 'Official institution catalogue', icon: 'BookOpenCheck', description: 'Explore reviewed UGC-listed institution records', headerParent: '/colleges', footerParent: '/colleges' },
    { url: '/official-distance-programme-prospectus', headerGroup: 'Official programme evidence', label: 'Official programme prospectuses', icon: 'BookOpenCheck', description: 'Reviewed institution programme, eligibility and fee evidence', headerParent: '/courses', footerParent: '/courses' },
    { url: '/official-medical-pg-programmes', headerGroup: 'Official programme evidence', label: 'NMC postgraduate medical programme matrix', icon: 'BookOpenCheck', description: 'Regulator-listed 2026–27 programme and approved intake references', headerParent: '/courses', footerParent: '/courses' },
    { url: '/official-technical-course-nomenclature', headerGroup: 'Official programme evidence', label: 'Technical course nomenclature', icon: 'BookOpenCheck', description: 'AICTE handbook technical programme titles by level', headerParent: '/courses', footerParent: '/courses' },
    { url: '/official-allied-health-degree-nomenclature', headerGroup: 'Official programme evidence', label: 'Allied and healthcare degree names', icon: 'BookOpenCheck', description: 'UGC Gazette 2026 allied and healthcare degree nomenclature', headerParent: '/courses', footerParent: '/courses' },
    { url: '/official-historical-degree-nomenclature', headerGroup: 'Official programme evidence', label: 'Historical UGC degree nomenclature', icon: 'BookOpenCheck', description: 'Dated nontechnical Gazette titles and amendments', headerParent: '/courses', footerParent: '/courses' },
    { url: '/official-online-distance-programmes', headerGroup: 'Official programme evidence', label: 'Online & distance programme listings', icon: 'BookOpenCheck', description: 'UGC-DEB July 2026–27 programme references', headerParent: '/courses', footerParent: '/courses' },
    { url: '/institution-verification', headerGroup: 'Recognition & accreditation', label: 'Institution verification', icon: 'ShieldCheck', description: 'Check official recognition and accreditation authorities', headerParent: '/colleges', footerParent: '/colleges' },
    { url: '/neet-historical-ranks', headerGroup: 'Historical rank evidence', label: 'NEET counselling source guide', icon: 'BookOpenCheck', description: 'Official MCC historical counselling records', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/maharashtra-cap-cutoffs', headerGroup: 'Historical rank evidence', label: 'Maharashtra CAP historical cutoffs', icon: 'BarChart3', description: 'Official 2026 Stage I state merit evidence', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/maharashtra-health-historical-cutoffs', headerGroup: 'Historical rank evidence', label: 'Maharashtra health historical cutoffs', icon: 'BarChart3', description: 'Official 2025–26 first/last AIR and marks for selected medical and AYUSH courses', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/wbjee-historical-ranks', headerGroup: 'Historical rank evidence', label: 'WBJEE historical ranks', icon: 'BarChart3', description: 'Official 2026 opening and closing GMR evidence', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/institution-admission-notices', headerGroup: 'Official dates & notices', label: 'Official institution notices', icon: 'BookOpenCheck', description: 'Review dated announcements from institutions', headerParent: '/exams', footerParent: '/exams' },
    { url: '/mba-admission-policies', headerGroup: 'Official admission policies', label: 'MBA admission policies', icon: 'BookOpenCheck', description: 'Official IIM and management admission routes', headerParent: '/courses', footerParent: '/counselling' },
    { url: '/law-admission-policies', headerGroup: 'Official admission policies', label: 'Law admission policies', icon: 'BookOpenCheck', description: 'Official CLAT and AILET institution routes', headerParent: '/courses', footerParent: '/counselling' },
    { url: '/medical-admission-routes', headerGroup: 'Official admission policies', label: 'Medical & dental admission routes', icon: 'BookOpenCheck', description: 'Official NEET, INI-CET and state counselling routes', headerParent: '/courses', footerParent: '/counselling' },
    { url: '/teacher-pharmacy-admission-routes', headerGroup: 'Official admission policies', label: 'Teacher education & pharmacy routes', icon: 'BookOpenCheck', description: 'Official ITEP, B.Ed., B.Pharm. and Pharm.D. pathways', headerParent: '/courses', footerParent: '/counselling' },
    { url: '/design-agriculture-admission-routes', headerGroup: 'Official admission policies', label: 'Design, agriculture & architecture routes', icon: 'BookOpenCheck', description: 'Official UCEED, NATA, ICAR and related programmes', headerParent: '/courses', footerParent: '/counselling' },
    { url: '/telangana-eapcet-cutoffs', headerGroup: 'Historical rank evidence', label: 'Telangana EAPCET historical ranks', icon: 'BarChart3', description: 'Official 2025 phase and category last ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/gujarat-acpc-cutoffs', headerGroup: 'Historical rank evidence', label: 'Gujarat ACPC historical ranks', icon: 'BarChart3', description: 'Official 2026 GUJCET first-round last-admitted ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/tnea-vocational-cutoffs', headerGroup: 'Historical rank evidence', label: 'Tamil Nadu TNEA vocational cutoffs', icon: 'BarChart3', description: 'Official 2024 vocational rank and mark archive', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/karnataka-pgcet-historical-ranks', headerGroup: 'Historical rank evidence', label: 'Karnataka PGCET MBA/MCA ranks', icon: 'BarChart3', description: 'Official 2025 first, second and final round cutoff ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/karnataka-kcet-cutoffs', headerGroup: 'Historical rank evidence', label: 'Karnataka KCET historical cutoffs', icon: 'BarChart3', description: 'Official 2025 Session 1 selected cutoff ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/kerala-keam-cutoffs', headerGroup: 'Historical rank evidence', label: 'Kerala KEAM historical ranks', icon: 'BarChart3', description: 'Official 2026 second-phase engineering last ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/kerala-architecture-historical-ranks', headerGroup: 'Historical rank evidence', label: 'Kerala CEE architecture historical ranks', icon: 'BarChart3', description: 'Official first and provisional second-phase architecture last ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/kerala-pharmacy-historical-ranks', headerGroup: 'Historical rank evidence', label: 'Kerala CEE B.Pharm historical ranks', icon: 'BarChart3', description: 'Official 2026 second-phase B.Pharm last ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/jenpas-ug-historical-ranks', headerGroup: 'Historical rank evidence', label: 'JENPAS UG historical ranks', icon: 'BarChart3', description: 'Official 2026 Rounds 1–3 nursing and allied health opening and closing ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/jeca-mca-historical-ranks', headerGroup: 'Historical rank evidence', label: 'JECA MCA historical ranks', icon: 'BarChart3', description: 'Official 2026 Rounds 1–3 MCA opening and closing ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/wbjee-pharmacy-historical-ranks', headerGroup: 'Historical rank evidence', label: 'WBJEE Pharmacy historical ranks', icon: 'BarChart3', description: 'Official 2026 Rounds 1–3 pharmacy opening and closing CRL/PMR ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/anm-gnm-historical-ranks', headerGroup: 'Historical rank evidence', label: 'ANM/GNM historical nursing ranks', icon: 'BarChart3', description: 'Official 2026 Rounds 1–3 ANM(R) and GNM training programme ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/jemscn-historical-ranks', headerGroup: 'Historical rank evidence', label: 'JEMScN MSc nursing historical ranks', icon: 'BarChart3', description: 'Official 2026 Rounds 1–3 MSc nursing ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/jelet-lateral-entry-historical-ranks', headerGroup: 'Historical rank evidence', label: 'JELET lateral-entry historical ranks', icon: 'BarChart3', description: 'Official 2026 Rounds 1–3 engineering and pharmacy lateral-entry ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/tamil-nadu-mba-historical-ranks', headerGroup: 'Historical rank evidence', label: 'Tamil Nadu MBA historical rank cutoffs', icon: 'BarChart3', description: 'Official 2025 MBA category rank cutoff matrix', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/tamil-nadu-mca-historical-ranks', headerGroup: 'Historical rank evidence', label: 'Tamil Nadu MCA historical rank cutoffs', icon: 'BarChart3', description: 'Official 2025 MCA category rank cutoff matrix', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/tamil-nadu-mca-historical-marks', headerGroup: 'Historical rank evidence', label: 'Tamil Nadu MCA TANCET mark cutoffs', icon: 'BarChart3', description: 'Official 2025 MCA TANCET mark cutoff matrix, separate from rank table', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/maharashtra-ug-management-historical-merit', headerGroup: 'Historical rank evidence', label: 'Maharashtra UG management historical merit cutoffs', icon: 'BarChart3', description: 'Official 2024–25 CAP Round-I management All India merit numbers', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/maharashtra-bca-historical-merit', headerGroup: 'Historical rank evidence', label: 'Maharashtra BCA/integrated MCA historical merit cutoffs', icon: 'BarChart3', description: 'Official 2024–25 CAP Round-I BCA/integrated MCA All India merit numbers', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/maharashtra-ug-management-state-historical-merit', headerGroup: 'Historical rank evidence', label: 'Maharashtra UG management State-seat cutoffs', icon: 'BarChart3', description: 'Official selected 2024–25 management State seat merit and score cells', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/maharashtra-bca-state-historical-merit', headerGroup: 'Historical rank evidence', label: 'Maharashtra BCA/integrated MCA State-seat cutoffs', icon: 'BarChart3', description: 'Official selected 2024–25 BCA/integrated MCA State seat merit and score cells', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/kerala-ayush-allied-historical-ranks', headerGroup: 'Historical rank evidence', label: 'Kerala CEE AYUSH/allied historical ranks', icon: 'BarChart3', description: 'Official AYUSH and allied second-phase last ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/kerala-medical-historical-ranks', headerGroup: 'Historical rank evidence', label: 'Kerala CEE MBBS/BDS historical ranks', icon: 'BarChart3', description: 'Official CEE medical and dental second-phase last ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/kerala-pg-medical-historical-ranks', headerGroup: 'Historical rank evidence', label: 'Kerala CEE PG medical last ranks', icon: 'BarChart3', description: 'Official 2026 PG medical second-phase Last Rank Table', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/kerala-pg-dental-historical-ranks', headerGroup: 'Historical rank evidence', label: 'Kerala CEE PG dental last ranks', icon: 'BarChart3', description: 'Official 2026 PG dental second-phase Last Rank Table', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/kerala-llm-historical-ranks', headerGroup: 'Historical rank evidence', label: 'Kerala CEE LL.M last ranks', icon: 'BarChart3', description: 'Official 2026 LL.M second-phase Last Rank Table', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/kerala-pg-nursing-historical-ranks', headerGroup: 'Historical rank evidence', label: 'Kerala CEE PG nursing last ranks', icon: 'BarChart3', description: 'Official 2026 PG nursing second-phase Last Rank Table', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/odisha-ojee-cutoffs', headerGroup: 'Historical rank evidence', label: 'Odisha OJEE historical ranks', icon: 'BarChart3', description: 'Official 2025 B.Tech opening/closing rank pairs', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/bihar-ugeac-cutoffs', headerGroup: 'Historical rank evidence', label: 'Bihar UGEAC historical ranks', icon: 'BarChart3', description: 'Official 2025 combined first and second round', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/mp-dte-cutoffs', headerGroup: 'Historical rank evidence', label: 'Madhya Pradesh DTE historical ranks', icon: 'BarChart3', description: 'Official 2025 B.Tech second-round common-merit rank pairs', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/ap-eapcet-cutoffs', headerGroup: 'Historical rank evidence', label: 'Andhra Pradesh EAPCET historical ranks', icon: 'BarChart3', description: 'Official 2024 end-of-web-counselling records', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/chhattisgarh-dte-cutoffs', headerGroup: 'Historical rank evidence', label: 'Chhattisgarh DTE historical ranks', icon: 'BarChart3', description: 'Official 2026 round-two State Quota rank pairs', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/punjab-ptu-cutoffs', headerGroup: 'Historical rank evidence', label: 'Punjab PTU historical ranks', icon: 'BarChart3', description: 'Official 2025–26 first-round Max Rank records', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/haryana-hstes-cutoffs', headerGroup: 'Historical rank evidence', label: 'Haryana HSTES historical ranks', icon: 'BarChart3', description: 'Official 2025–26 published Min/Max rank tables', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/himachal-hpcet-cutoffs', headerGroup: 'Historical rank evidence', label: 'Himachal HPCET historical cutoffs', icon: 'BarChart3', description: 'Official 2026 Round 2 values; units not stated', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/ipu-mba-historical-ranks', headerGroup: 'Historical rank evidence', label: 'GGSIPU MBA historical ranks', icon: 'BarChart3', description: 'Official 2026–27 Round 3 CAT, CMAT and CET rank lists', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/ipu-btech-historical-ranks', headerGroup: 'Historical rank evidence', label: 'GGSIPU B.Tech historical ranks', icon: 'BarChart3', description: 'Official 2026–27 Rounds 2 and 3 rank pairs; exact category', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/jac-delhi-cutoffs', headerGroup: 'Historical rank evidence', label: 'JAC Delhi historical ranks', icon: 'BarChart3', description: 'Official 2026–27 Round 4 institution/category ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/nift-ug-historical-ranks', headerGroup: 'Historical rank evidence', label: 'NIFT UG historical ranks', icon: 'BarChart3', description: 'Official 2026 regular rounds 1–3 CMR opening/closing pairs', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/nift-pg-historical-ranks', headerGroup: 'Historical rank evidence', label: 'NIFT PG historical ranks', icon: 'BarChart3', description: 'Official 2026 postgraduate regular-round CMR pairs', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/uceed-bdes-historical-ranks', headerGroup: 'Historical rank evidence', label: 'UCEED B.Des historical ranks', icon: 'BarChart3', description: 'Official 2026 opening/closing ranks across five rounds', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/bitsat-historical-cutoffs', headerGroup: 'Historical rank evidence', label: 'BITSAT final cutoffs', icon: 'BarChart3', description: '2025–26 / 2026–27 final cutoffs · BITSAT score / 390', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/neet-pg-mcc-round2-historical-ranks', headerGroup: 'Historical rank evidence', label: 'NEET PG MCC Round 2', icon: 'BarChart3', description: '2026 final Round 2 · Observed allotted ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/neet-ug-mcc-second-special-stray-ranks', headerGroup: 'Historical rank evidence', label: 'NEET UG MCC second special stray', icon: 'BarChart3', description: '2026 final second special stray round · Observed allotted ranks', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/du-cuet-economics-yearly-evidence', headerGroup: 'Historical rank evidence', label: 'CUET DU Economics yearly evidence', icon: 'BarChart3', description: '2025 and 2026 Round 1 · Published programme-specific UR scores', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/ccmt-gate-round-movement', headerGroup: 'Historical rank evidence', label: 'CCMT GATE round movement', icon: 'BarChart3', description: '2026 regular rounds 2–3 · Published minimum GATE score change', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/nift-ug-round-movement', headerGroup: 'Historical rank evidence', label: 'NIFT UG round movement', icon: 'BarChart3', description: '2026 regular rounds 1–3 · Observed closing CMR change', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/josaa-final-stage-backtest', headerGroup: 'Historical rank evidence', label: 'JoSAA final-stage interval audit', icon: 'BarChart3', description: 'Past-only calibration and 2026 holdout; misses and abstentions', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/du-cuet-pg-historical-scores', headerGroup: 'Historical rank evidence', label: 'DU CUET PG historical scores', icon: 'BarChart3', description: 'Official selected two-year PG Round I allocation scores', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/ccmt-gate-historical-scores', headerGroup: 'Historical rank evidence', label: 'CCMT GATE historical scores', icon: 'BarChart3', description: 'Official 2026 regular rounds 1–3 maximum/minimum GATE scores', headerParent: '/predictors', footerParent: '/predictors' },
    { url: '/ccmn-jam-historical-results', headerGroup: 'Historical rank evidence', label: 'CCMN JAM historical results', icon: 'BarChart3', description: 'Official 2026 regular rounds closing AIR and marks', headerParent: '/predictors', footerParent: '/predictors' },
] as const;

// The database must recognise inactive/archived rows for every bootstrap
// route, including future additions. Match only the exact path (optionally
// trailing slash/query/fragment), never an unrelated descendant or prefix.
export function studentToolUrlPattern(): RegExp {
    const paths = STUDENT_TOOL_LINKS.map(({ url }) => url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return new RegExp('^(?:' + paths.join('|') + ')/*(?:[?#]|$)');
}

const normalizedPath = (url: string) => url.split(/[?#]/, 1)[0].replace(/\/+$/, '');

function containsRoute(nodes: NavNode[], route: string): boolean {
    return nodes.some((node) => normalizedPath(node.url) === route || containsRoute(node.children, route));
}

function containsPublicRoute(nodes: NavNode[], route: string): boolean {
    return nodes.some(node => node.visibility === 'public' && !node.requiredPermission &&
        (normalizedPath(node.url) === route || containsPublicRoute(node.children, route)));
}

const historicalHub = '/historical-admission-ranks';
const historicalHubGuides = new Set(HISTORICAL_RANK_GUIDES.map(guide => guide.href));

/**
 * Older installations have no CMS rows for the new student tools. Supply links
 * inside their existing public navigation groups, but never replace configured
 * nodes. A CMS entry (even inactive/archived) makes that route editor-controlled:
 * adding and then disabling the entry suppresses the bootstrap shortcut.
 */
export function studentToolNavigation(
    nodes: NavNode[],
    menu: 'header' | 'footer',
    configuredUrls: string[] = [],
    usingFallback = false,
): NavNode[] {
    const configured = new Set(configuredUrls.map(normalizedPath));
    const tools = new Set(STUDENT_TOOL_LINKS.map((link) => link.url as string));
    const pruneFallback = (items: NavNode[]): NavNode[] => items
        .filter((node) => !(usingFallback && tools.has(normalizedPath(node.url)) && configured.has(normalizedPath(node.url))))
        .map((node) => {
            const tool = usingFallback && menu === 'header' ? STUDENT_TOOL_LINKS.find((entry) => entry.url === normalizedPath(node.url)) : undefined;
            return { ...node, ...(tool && !node.columnGroup ? { columnGroup: tool.headerGroup } : {}), children: pruneFallback(node.children) };
        });

    let result = pruneFallback(nodes);
    for (const tool of STUDENT_TOOL_LINKS) {
        if (configured.has(tool.url) || containsRoute(result, tool.url)) continue;
        // The footer is a compact way back into the catalogue, not another
        // complete mega menu. Collapse only autogenerated links already
        // reachable through a visible official source hub. Always retain
        // explicitly configured links and respect disabling the hub.
        if (menu === 'footer' && historicalHubGuides.has(tool.url) && containsPublicRoute(result, historicalHub)) continue;

        const parentUrl = menu === 'header' ? tool.headerParent : tool.footerParent;
        result = result.map((node) => {
            if (normalizedPath(node.url) !== parentUrl || !node.children.length || node.visibility !== 'public' || node.requiredPermission) return node;
            const child: NavNode = {
                id: `bootstrap-${menu}-${tool.url.slice(1)}`,
                label: tool.label,
                url: tool.url,
                icon: tool.icon,
                description: tool.description,
                itemType: 'link',
                columnGroup: menu === 'header' ? tool.headerGroup : undefined,
                isNew: false,
                isFeatured: true,
                openInNewTab: false,
                visibility: 'public',
                children: [],
            };
            return { ...node, children: [...node.children, child] };
        });
    }
    return result;
}
