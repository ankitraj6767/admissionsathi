export interface HistoricalRankGuide {
    id: string;
    label: string;
    region: string;
    authority: string;
    period: string;
    metric: string;
    scope: string;
    href: string;
}

/** Catalogue of the site's separate, reviewed source guides. No conversion or
 * comparison between unlike rank lists, rounds, mark scales or quotas.
 */
export const HISTORICAL_RANK_GUIDES: readonly HistoricalRankGuide[] = [
    { id: 'josaa', label: 'JoSAA IIT', region: 'National', authority: 'Joint Seat Allocation Authority', period: '2026 Round 5', metric: 'Opening / closing ranks', scope: 'Selected IIT CSE, Electrical, Mechanical and Aerospace rows; exact AI seat type, category, gender pool and rank-list scope.', href: '/josaa-cutoffs' },
    { id: 'josaa-iiit-gfti', label: 'JoSAA IIIT/GFTI', region: 'National', authority: 'Joint Seat Allocation Authority', period: '2026 Round 5', metric: 'Opening / closing ranks', scope: 'Selected CSE four-year rows in two official source institute-type tables, exact campus/seat/gender/quota and rank-list scope.', href: '/josaa-iiit-gfti-historical-ranks' },
    { id: 'josaa-nit', label: 'JoSAA NIT', region: 'National', authority: 'Joint Seat Allocation Authority', period: '2026 Round 5', metric: 'Opening / closing ranks', scope: 'Selected NIT CSE and ECE across ten NITs; Electrical and Mechanical at NIT Patna/Jamshedpur only; exact quota/seat/gender/rank list.', href: '/josaa-nit-historical-ranks' },
    { id: 'neet', label: 'NEET UG / MCC', region: 'National', authority: 'Medical Counselling Committee', period: 'Historical counselling records', metric: 'Issuer rank source guide', scope: 'Official historic UG counselling links; central and state quota routes must be kept separate.', href: '/neet-historical-ranks' },
    { id: 'maha', label: 'Maharashtra CAP', region: 'Maharashtra', authority: 'State CET Cell', period: '2026 Stage I', metric: 'State merit evidence', scope: 'Selected programme/merit rows; not a raw CET rank or guaranteed admission.', href: '/maharashtra-cap-cutoffs' },
    { id: 'wbjee', label: 'WBJEE', region: 'West Bengal', authority: 'West Bengal Joint Entrance Examinations Board', period: '2026 historical rounds', metric: 'Opening / closing GMR', scope: 'Selected official category and round records; match the applicable seat scope.', href: '/wbjee-historical-ranks' },
    { id: 'telangana', label: 'TG EAPCET', region: 'Telangana', authority: 'Telangana counselling authority', period: '2025 first and second phase', metric: 'Last ranks', scope: 'Selected Osmania University campus programmes and exact category/BOYS–GIRLS columns.', href: '/telangana-eapcet-cutoffs' },
    { id: 'gujarat', label: 'Gujarat ACPC / GUJCET', region: 'Gujarat', authority: 'Admission Committee for Professional Courses', period: '2026–27 first round', metric: 'Last-admitted GUJCET ranks', scope: 'GUJCET home-state rows; not JEE Main All India ranks.', href: '/gujarat-acpc-cutoffs' },
    { id: 'tnea', label: 'TNEA vocational', region: 'Tamil Nadu', authority: 'Tamil Nadu Engineering Admissions', period: '2024 vocational archive', metric: 'Rank and marks, separately sourced', scope: 'Vocational archive only; a published phase is not supplied. Not general academic admissions.', href: '/tnea-vocational-cutoffs' },
    { id: 'kcet', label: 'Karnataka KCET', region: 'Karnataka', authority: 'Karnataka Examinations Authority', period: '2025–26 Session 1', metric: 'Cutoff ranks', scope: 'Selected Rest of Karnataka seat-type records with exact category and programme.', href: '/karnataka-kcet-cutoffs' },
    { id: 'keam', label: 'Kerala KEAM', region: 'Kerala', authority: 'Commissioner for Entrance Examinations', period: '2026 second phase', metric: 'Engineering last ranks', scope: 'Selected published college–branch and category columns; missing entries are not zero.', href: '/kerala-keam-cutoffs' },
    { id: 'ojee', label: 'Odisha OJEE', region: 'Odisha', authority: 'Odisha Joint Entrance Examination', period: '2025 B.Tech report', metric: 'Opening / closing ranks', scope: 'Selected HS quota pairs; round and rank-list type are not supplied by the source.', href: '/odisha-ojee-cutoffs' },
    { id: 'mp', label: 'Madhya Pradesh DTE', region: 'Madhya Pradesh', authority: 'Directorate of Technical Education', period: '2025 B.Tech second round', metric: 'JEE Main common-merit opening / closing ranks', scope: 'Selected eligible and allotted categories, domicile, FW and exact historical allotment counts.', href: '/mp-dte-cutoffs' },
    { id: 'chhattisgarh', label: 'Chhattisgarh DTE', region: 'Chhattisgarh', authority: 'Directorate of Technical Education', period: '2026–27 B.Tech Round 2', metric: 'State opening / closing ranks', scope: 'State Quota source records with exact allotted category, subcategory and gender. Source does not establish a CG PET or JEE rank list.', href: '/chhattisgarh-dte-cutoffs' },
    { id: 'punjab', label: 'Punjab PTU', region: 'Punjab', authority: 'IKGPTU and MRSPTU', period: '2025–26 first round', metric: 'Reported Max Rank', scope: 'Official B.Tech first-year rows; source State Quota and TFW branches retained, rank-list type unspecified.', href: '/punjab-ptu-cutoffs' },
    { id: 'himachal', label: 'Himachal HPCET', region: 'Himachal Pradesh', authority: 'Himachal Pradesh Technical University', period: '2026–27 B.Tech Round 2', metric: 'Published cutoff value (unit unspecified)', scope: 'Official category/subcategory grid. Values cannot be identified as ranks, marks or percentiles from the report.', href: '/himachal-hpcet-cutoffs' },
    { id: 'jacdelhi', label: 'JAC Delhi', region: 'Delhi', authority: 'Joint Admission Counselling Delhi', period: '2026–27 Round 4', metric: 'Published JEE Main overall ranks / CRL', scope: 'Institution-specific rank definitions, exact regional/category pools, campus and priority suffixes; selected B.Tech only.', href: '/jac-delhi-cutoffs' },
    { id: 'uceed', label: 'UCEED B.Des', region: 'National', authority: 'UCEED joint seat allocation', period: '2026 all five rounds', metric: 'Opening / closing ranks, exact rank-list scope', scope: 'Open AIR, category ranks and within-category PwD ranks are separate; excluded blank FN rows are not zero.', href: '/uceed-bdes-historical-ranks' },
    { id: 'ccmt', label: 'CCMT GATE', region: 'National', authority: 'Centralized Counselling for M.Tech', period: '2026 regular Round 3', metric: 'Maximum / minimum GATE score', scope: 'Exact programme, Group and category aggregate. Scores are not ranks, raw marks or percentiles.', href: '/ccmt-gate-historical-scores' },
    { id: 'ccmn', label: 'CCMN JAM', region: 'National', authority: 'Centralized Counselling for M.Sc.', period: '2026 regular rounds 1–3', metric: 'Closing AIR and closing marks', scope: 'Issuer reports closing only (not opening), with exact marks precision, JAM paper and category; excludes special/spot.', href: '/ccmn-jam-historical-results' },
    { id: 'nift', label: 'NIFT UG', region: 'National', authority: 'National Institute of Fashion Technology', period: '2026 UG regular rounds 1–3', metric: 'Opening / closing CMR', scope: 'Official programme/campus/category/quota records, including separately named sponsored programmes.', href: '/nift-ug-historical-ranks' },
    { id: 'nift-pg', label: 'NIFT PG', region: 'National', authority: 'National Institute of Fashion Technology', period: '2026 PG regular rounds 1–3', metric: 'Opening / closing CMR', scope: 'Official postgraduate CMR by exact campus, programme, quota and category; SPOT and UG excluded.', href: '/nift-pg-historical-ranks' },
    { id: 'haryana', label: 'Haryana HSTES', region: 'Haryana', authority: 'Haryana State Technical Education Society', period: '2025–26 previous session, Co No 1/2', metric: 'Reported Min / Max ranks', scope: 'Official selected B.E./B.Tech institution–branch/category tables. No specific rank list or unreported seat/gender definitions inferred.', href: '/haryana-hstes-cutoffs' },
    { id: 'ap', label: 'AP EAPCET', region: 'Andhra Pradesh', authority: 'Andhra Pradesh State Council of Higher Education', period: '2024 end of web counselling', metric: 'Last ranks', scope: 'Exact selected workbook cells; excludes spot, dropouts, special reservations and minority colleges. The issuer provides no numbered round.', href: '/ap-eapcet-cutoffs' },
    { id: 'bihar', label: 'Bihar UGEAC', region: 'Bihar', authority: 'Bihar Combined Entrance Competitive Examination Board', period: '2025 combined first + second round', metric: 'Opening / closing UR or CAT ranks', scope: 'Exact separate UR/CAT columns, source category and General/Female seat type; no separate-round inference.', href: '/bihar-ugeac-cutoffs' },
] as const;

export function matchingHistoricalGuides(term: string, region: string): readonly HistoricalRankGuide[] {
    const terms = term.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return HISTORICAL_RANK_GUIDES.filter(guide => (!region || guide.region === region)
        && terms.every(value => [guide.label, guide.region, guide.authority, guide.period, guide.metric, guide.scope].join(' ').toLowerCase().includes(value)));
}
