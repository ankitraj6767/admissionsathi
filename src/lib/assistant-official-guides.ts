/**
 * Narrow, deterministic navigation for questions explicitly asking for an
 * official historical cutoff or a published admission route. It is not an
 * admission predictor and does not invent or reproduce numeric source rows.
 * All destinations are existing source-backed public guides.
 */
type Guide = { label: string; href: string; scope: string; matches: RegExp };
const HISTORICAL: readonly Guide[] = [
    { label: 'JoSAA NIT historical ranks', href: '/josaa-nit-historical-ranks', scope: 'Selected NIT CSE and ECE across ten NITs; Electrical and Mechanical at NIT Patna/Jamshedpur only; exact quota/seat/gender/rank list.', matches: /\b(?:nits?|jee\s+main)\b/ },
    { label: 'JoSAA IIIT/GFTI historical ranks', href: '/josaa-iiit-gfti-historical-ranks', scope: 'Selected four-year CSE, ECE, Electrical, Electrical and Electronics, and Mechanical rows in two official institute-type tables where published; exact campus, quota, seat, gender and rank-list scope.', matches: /\b(?:iiits?|gftis?)\b/ },
    { label: 'JoSAA historical ranks', href: '/josaa-cutoffs', scope: 'Official 2026 JoSAA IIT Round 5 AI rank pairs for selected programmes; exact rank-list and seat pools matter.', matches: /^(?!.*\b(?:nits?|iiits?|gftis?)\b).*\b(?:josaa|jee\s+advanced)\b/ },
    { label: 'NEET UG historical counselling sources', href: '/neet-historical-ranks', scope: 'Historical MCC UG records; central and state counselling quotas are not interchangeable.', matches: /\b(?:neet\s+ug|mcc\s+ug)\b/ },
    { label: 'Maharashtra medical and AYUSH historical cutoffs', href: '/maharashtra-health-historical-cutoffs', scope: 'Official 2025–26 retrospective first/last AIR and marks for selected Government/Aided MBBS, BDS and BAMS, exact quota categories; no numbered round stated.', matches: /\bmaharashtra\b.*\b(?:mbbs|bds|bams|medical|neet|ayush|health)\b|\b(?:mbbs|bds|bams|medical|neet|ayush|health)\b.*\bmaharashtra\b/ },
    { label: 'Maharashtra CAP historical cutoffs', href: '/maharashtra-cap-cutoffs', scope: 'Official 2026 Stage I state merit evidence, not raw CET rank or a current admission promise.', matches: /\b(?:mht\s*cet|maharashtra\s+cap)\b/ },
    { label: 'WBJEE historical ranks', href: '/wbjee-historical-ranks', scope: 'Official 2026 opening and closing GMR records, with exact category and round scope.', matches: /^(?!.*\b(?:pharmacy|b\.?pharm|pharm\.?d|anm|gnm|jemscn|jenpas|jeca|jelet)\b).*\bwbjee\b/ },
    { label: 'Telangana EAPCET historical ranks', href: '/telangana-eapcet-cutoffs', scope: 'Official 2025 first and second phase last-rank evidence for selected Osmania campus programmes and category columns.', matches: /\b(?:telangana\s+eapcet|tg\s+eapcet|ts\s+eamcet|ts\s+eapcet)\b/ },
    { label: 'Gujarat ACPC historical ranks', href: '/gujarat-acpc-cutoffs', scope: 'Official 2026–27 first-round GUJCET last-admitted ranks; not JEE-Main All India ranks.', matches: /\b(?:gujarat\s+acpc|gujcet)\b/ },
    { label: 'Karnataka KCET historical ranks', href: '/karnataka-kcet-cutoffs', scope: 'Official KEA 2025–26 Session 1 Rest of Karnataka seat-type cutoff ranks for selected college–branch and category records.', matches: /\b(?:karnataka\s+kcet|kcet|kea\s+ugcet)\b/ },
    { label: 'Kerala CEE MBBS/BDS historical ranks', href: '/kerala-medical-historical-ranks', scope: 'Type G government-labelled colleges and 13 exact category columns; Kerala counselling context not MCC or NEET AIR.', matches: /^(?!.*\b(?:allied|ayush|bams|bhms|bsms|bums)\b).*(?:\b(?:kerala|keam)\b.*\b(?:mbbs|bds|neet|medical)\b|\b(?:mbbs|bds|neet|medical)\b.*\b(?:kerala|keam)\b)/ },
    { label: 'Kerala CEE AYUSH/allied historical ranks', href: '/kerala-ayush-allied-historical-ranks', scope: '13 exact programme labels, State quota, G/S and printed category; veterinary excluded, no NEET AIR conversion.', matches: /\b(?:kerala|keam)\b.*\b(?:ayush|allied|bams|bhms|bsms|bums|agriculture|fisheries|forestry|horticulture)\b|\b(?:ayush|allied|bams|bhms|bsms|bums|agriculture|fisheries|forestry|horticulture)\b.*\b(?:kerala|keam)\b/ },
    { label: 'Kerala CEE architecture historical ranks', href: '/kerala-architecture-historical-ranks', scope: 'Exact G/S college types and category columns; second phase explicitly provisional, no NATA marks conversion.', matches: /\b(?:kerala|keam)\b.*\b(?:architecture|b\.?arch)\b|\b(?:architecture|b\.?arch)\b.*\b(?:kerala|keam)\b/ },
    { label: 'Kerala CEE B.Pharm historical ranks', href: '/kerala-pharmacy-historical-ranks', scope: 'Official 10 August 2026 second-phase B.Pharm last ranks by exact G/S and category columns; no marks or admission prediction.', matches: /\b(?:kerala|keam)\b.*\b(?:pharmacy|b\.?pharm)\b|\b(?:pharmacy|b\.?pharm)\b.*\b(?:kerala|keam)\b/ },
    { label: 'JENPAS UG historical ranks', href: '/jenpas-ug-historical-ranks', scope: 'Official 2026 Rounds 1–3 nursing and allied health opening/closing ranks, exact Home State quota, category, programme, stream and institution qualifiers; no inferred rank-list type.', matches: /\bjenpas\s*(?:ug)?\b/ },
    { label: 'JECA MCA historical ranks', href: '/jeca-mca-historical-ranks', scope: 'Official 2026 Rounds 1–3 MCA opening/closing ranks, exact WBJEE Seats, All India/Home State quota and category; no inferred rank-list type.', matches: /\bjeca\b/ },
    { label: 'WBJEE Pharmacy historical ranks', href: '/wbjee-pharmacy-historical-ranks', scope: 'Official 2026 Rounds 1–3 pharmacy aggregate; exact CRL/PMR legend, B.Pharm and PHARM.D with TFW, separate WBJEE/JEE(Main) seat-type and stream pools.', matches: /^(?!.*\bjelet\b).*(?:\bwbjee\b.*\b(?:pharmacy|b\.?pharm|pharm\.?d)\b|\b(?:pharmacy|b\.?pharm|pharm\.?d)\b.*\bwbjee\b)/ },
    { label: 'ANM/GNM historical nursing ranks', href: '/anm-gnm-historical-ranks', scope: 'Official 2026 Rounds 1–3 ANM and GNM training programme opening/closing ranks, separate programme and stream, exact WBJEE Seats/Home State and categories; no inferred rank type.', matches: /\b(?:anm|gnm)\b/ },
    { label: 'JEMScN MSc nursing historical ranks', href: '/jemscn-historical-ranks', scope: 'Official 2026 Rounds 1–3 MSc nursing opening/closing ranks, six exact programmes, WBJEE Seats, All India/Home State quota; no inferred rank type.', matches: /\bjemscn\b/ },
    { label: 'JELET lateral-entry historical ranks', href: '/jelet-lateral-entry-historical-ranks', scope: 'Official 2026 Rounds 1–3 lateral-entry opening/closing ranks, two exact engineering/pharmacy streams, WBJEE Seats, All India/Home State; separate from first-year admission and no inferred rank-list type.', matches: /\bjelet\b/ },
    { label: 'Kerala KEAM historical ranks', href: '/kerala-keam-cutoffs', scope: 'Official CEE 2026 second-phase engineering last-rank records with exact category columns.', matches: /^(?!.*\b(?:mbbs|bds|neet|medical|ayush|allied|bams|bhms|bsms|bums|architecture|b\.?arch|agriculture|fisheries|forestry|horticulture|pharmacy|b\.?pharm|pharm\.?d)\b).*\bkeam\b/ },
    { label: 'Odisha OJEE historical ranks', href: '/odisha-ojee-cutoffs', scope: 'Official 2025 B.Tech opening and closing rank pairs for HS quota; the source does not specify a round or rank-list kind.', matches: /\b(?:odisha\s+ojee|ojee)\b/ },
    { label: 'Bihar UGEAC historical ranks', href: '/bihar-ugeac-cutoffs', scope: 'Official 2025 combined first and second round opening and closing ranks with separate UR and CAT columns.', matches: /\b(?:bihar\s+ugeac|ugeac)\b/ },
    { label: 'Madhya Pradesh DTE historical ranks', href: '/mp-dte-cutoffs', scope: 'Official 2025 B.Tech second-round JEE Main common-merit opening and closing rank pairs; exact eligible/allotted category and domicile matter.', matches: /\b(?:mp\s+dte|madhya\s+pradesh\s+dte)\b/ },
    { label: 'Andhra Pradesh AP EAPCET historical ranks', href: '/ap-eapcet-cutoffs', scope: 'Official 2024 end-of-web-counselling last-rank workbook, selected colleges and programmes; no numbered round stated.', matches: /\b(?:andhra\s+pradesh\s+eapcet|ap\s+eapcet|ap\s+eamcet)\b/ },
    { label: 'Chhattisgarh DTE historical ranks', href: '/chhattisgarh-dte-cutoffs', scope: 'Official 2026–27 B.Tech Round 2 State Quota opening and closing rank pairs; specific entrance rank list is not stated.', matches: /\b(?:chhattisgarh\s+dte|cg\s+dte)\b/ },
    { label: 'Punjab PTU historical ranks', href: '/punjab-ptu-cutoffs', scope: 'Official 2025–26 first-round B.Tech Max Rank cells; rank-list type is unspecified.', matches: /\b(?:punjab\s+ptu|ikgptu)\b/ },
    { label: 'Haryana HSTES historical ranks', href: '/haryana-hstes-cutoffs', scope: 'Official 2025–26 previous-session selected institution–branch Min/Max rank tables, retaining Co No and category scope.', matches: /\b(?:haryana\s+hstes|hstes)\b/ },
    { label: 'Himachal HPCET historical cutoff values', href: '/himachal-hpcet-cutoffs', scope: 'Official 2026–27 Round 2 cutoff values; the report does not identify units, so they are not interpreted as ranks, marks or percentiles.', matches: /\b(?:himachal\s+hpcet|hpcet)\b/ },
    { label: 'JAC Delhi historical ranks', href: '/jac-delhi-cutoffs', scope: 'Official 2026–27 Round 4 institution-specific JEE Main CRL/overall rank records, exact region/category/campus scope.', matches: /\bjac\s+delhi\b/ },
    { label: 'UCEED B.Des historical ranks', href: '/uceed-bdes-historical-ranks', scope: 'Official 2026 rounds 1–5 opening and closing rank pairs with Open AIR, category and within-category PwD rank scopes kept separate.', matches: /\buceed\b/ },
    { label: 'CCMT GATE historical scores', href: '/ccmt-gate-historical-scores', scope: 'Official 2026 regular rounds 1–3 maximum/minimum GATE scores; exact programme, source group and category, not marks or ranks.', matches: /\bccmt\b/ },
    { label: 'CCMN JAM historical results', href: '/ccmn-jam-historical-results', scope: 'Official 2026 regular rounds 1–3 closing AIR and closing marks; the report does not provide opening values.', matches: /\bccmn\b/ },
    { label: 'NIFT PG historical ranks', href: '/nift-pg-historical-ranks', scope: 'Official postgraduate CMR by exact campus, programme, quota and category; SPOT and UG excluded.', matches: /\bnift\s+(?:pg|postgraduate)\b/ },
    { label: 'NIFT UG historical ranks', href: '/nift-ug-historical-ranks', scope: 'Official 2026 UG regular rounds 1–3 Common Merit Rank opening/closing pairs, exact campus, programme and quota labels.', matches: /\bnift\s+ug\b/ },
    { label: 'Tamil Nadu TNEA vocational archive', href: '/tnea-vocational-cutoffs', scope: 'Official 2024 vocational archive with separately reported historical ranks and marks; not the general academic stream.', matches: /\btnea\b.*\bvocational\b|\bvocational\b.*\btnea\b/ },
];
const ROUTES: readonly Guide[] = [
    { label: 'Official MBA admission policies', href: '/mba-admission-policies', scope: 'Selected institution-specific management admission policies and dated criteria, not a guarantee of admission.', matches: /\b(?:mba|iim|cat)\b/ },
    { label: 'Official law admission policies', href: '/law-admission-policies', scope: 'Selected CLAT and AILET institution-specific routes and documented cycles.', matches: /\b(?:law|clat|ailet)\b/ },
    { label: 'Medical and dental admission routes', href: '/medical-admission-routes', scope: 'Selected NEET UG/PG/MDS, INI-CET, MCC central and state or institution routes; the programme and quota matter.', matches: /\b(?:neet\s+(?:ug|pg|mds)|ini\s*cet|mbbs|bds)\b/ },
    { label: 'Teacher education and pharmacy routes', href: '/teacher-pharmacy-admission-routes', scope: 'Selected ITEP, B.Ed., M.Ed., B.Pharm. and Pharm.D. official admission routes with identified cycles.', matches: /\b(?:ncet|itep|b\.?ed|m\.?ed|b\.?pharm|pharm\.?d|pharmacy)\b/ },
    { label: 'Design, architecture and agriculture routes', href: '/design-agriculture-admission-routes', scope: 'Selected UCEED, NATA, ICAR, design, architecture, agriculture and veterinary pathways with documented authority and cycle.', matches: /\b(?:uceed|nata|icar|b\.?arch|b\.?des|agriculture|veterinary)\b/ },
];

export function officialAssistantGuide(question: string): { answer: string; sources: { label: string; url: string }[] } | null {
    const normalized = question.toLowerCase().normalize('NFKC').replace(/[–—_-]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!normalized || normalized.length > 600) return null;
    // Keep individual admission, fees/eligibility and broad recommendation
    // requests on the existing grounded retrieval workflow.
    if (/\b(?:my\s+(?:rank|marks|score|percentile|category)|can\s+i\s+get|will\s+i\s+get|what\s+are\s+my\s+chances|which\s+college|best\s+college|fee|fees|eligibility)\b/.test(normalized)) return null;
    const asksHistorical = /\b(?:historical|archive|previous|past|opening\s+rank|closing\s+rank|last\s+(?:rank|admitted\s+rank)|cut\s*offs?|cutoffs?)\b/.test(normalized);
    const asksRoute = /\b(?:official\s+(?:admission\s+)?(?:route|routes|policy|policies)|admission\s+(?:route|routes|policy|policies)|counselling\s+authority)\b/.test(normalized);
    const matching = (asksHistorical ? HISTORICAL : asksRoute ? ROUTES : []).filter(guide => guide.matches.test(normalized)).slice(0, 2);
    if (!matching.length) return null;
    const lines = matching.map(guide => `- **[${guide.label}](${guide.href})** — ${guide.scope}`);
    return {
        answer: [
            asksHistorical ? 'Use these reviewed historical source guides to check the exact scope:' : 'These reviewed official route guides cover selected programmes:',
            ...lines,
            'They are source references, not current availability, eligibility decisions or a prediction. Check the current issuer notice before applying.',
        ].join('\n\n'),
        sources: matching.map(guide => ({ label: guide.label, url: guide.href })),
    };
}
