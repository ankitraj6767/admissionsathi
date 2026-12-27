import {getVerifiedPredictorEntrypoint,type VerifiedPredictorSlug} from './verified-predictor-entrypoints';

type EvidenceLink={label:string;href:string;detail:string;source?:string};
type PolicyLink={label:string;href:string};
type Spec={shortName:string;primary?:VerifiedPredictorSlug;links?:readonly EvidenceLink[];policy?:PolicyLink};
const lawPolicy={href:'/law-admission-policies',label:'Official law admission policies'};
const mbaPolicy={href:'/mba-admission-policies',label:'Official MBA admission policies'};

/** Exact canonical exam family identity, not category or fuzzy alias matching.
 * Historical routes remain separate source contexts and never assert acceptance. */
const specs:Readonly<Record<string,Spec>>={
    'jee-main':{shortName:'JEE Main',primary:'jee-main-college-predictor',links:[
        {label:'JoSAA NIT historical opening & closing ranks',href:'/josaa-nit-historical-ranks',source:'JoSAA • 2026 Round 5',detail:'Selected NIT programmes only; exact quota, seat type, gender and rank list matter.'},
        {label:'JoSAA IIIT/GFTI historical opening & closing ranks',href:'/josaa-iiit-gfti-historical-ranks',source:'JoSAA • 2026 Round 5',detail:'Selected IIIT/GFTI programmes and institute types; preserve exact quota, seat and rank list.'},
        {label:'JoSAA final-stage historical interval audit',href:'/josaa-final-stage-backtest',source:'JoSAA • 2023–2026 final ordinary rounds',detail:'Fixed selected NIT CSE scope, past-only calibration and held-out 2026 observations with disclosed misses and abstentions; not a future probability.'},
    ]},
    'jee-advanced':{shortName:'JEE Advanced',primary:'jee-advanced-college-predictor',links:[
        {label:'JoSAA historical opening & closing ranks',href:'/josaa-cutoffs',source:'JoSAA • 2026 Round 5',detail:'Selected IIT programmes; compare the applicable seat type, gender pool and rank list.'},
        {label:'Separate JEE Advanced CRL planning range',href:'/rank-evidence',source:'Official 2021–2026 score–rank evidence',detail:'Planning interval conditional on CRL eligibility; not a current rank conversion, category rank or IIT seat prediction.'},
        {label:'Separate JEE Advanced category-rank historical evidence',href:'/jee-advanced-category-rank-evidence',source:'Official JIC • 2021–2026 category tables',detail:'Distinct GEN-EWS, OBC-NCL, SC and ST lists with held-out broad historical intervals; CRL-PwD historical evidence only. Not a category conversion or admission prediction.'},
    ]},
    bitsat:{shortName:'BITSAT',links:[{label:'BITSAT official final campus and programme cutoffs',href:'/bitsat-historical-cutoffs',source:'BITS Pilani • 2025–26 and 2026–27',detail:'Published final score thresholds out of 390, with tie conditions and missing prior-year entries; no rank conversion or forecast.'}]},
    'neet-ug':{shortName:'NEET UG',primary:'neet-ug-college-predictor',links:[
        {label:'NTA historical score and AIR bounds',href:'/neet-ug-score-evidence',source:'NTA • 2026 aggregate score counts',detail:'Published historical aggregate bounds and 2024–2026 qualifying minima; not future AIR, eligibility or admission cutoffs.'},
        {label:'NTA 2025 strict aggregate AIR anchor bounds',href:'/neet-ug-2025-rank-anchors',source:'NTA • 2025 original result-release aggregate selected rank/score anchors',detail:'Strict historical above/below score anchors conditional on assigned AIR, with ties and insufficient evidence disclosed; no interpolation or future rank.'},
        {label:'MCC UG historical counselling sources',href:'/neet-historical-ranks',detail:'Historical official MCC documents, not a current rank or seat forecast.'},
        {label:'MCC UG second special stray MBBS evidence',href:'/neet-ug-mcc-second-special-stray-ranks',source:'MCC • 2026 final second special stray',detail:'Restricted later-round observed groups only; do not mix with Round 1.'},
    ],policy:{href:'/medical-admission-routes',label:'Official medical admission routes'}},
    'neet-pg':{shortName:'NEET PG',primary:'neet-pg-college-predictor',links:[
        {label:'Separate NMC medical PG programme matrix',href:'/official-medical-pg-programmes',source:'NMC • 6 November 2026 snapshot',detail:'Published approved intake and source programme labels, not counselling vacancies, eligibility or acceptance of NEET PG for every row.'},
        {label:'MCC PG Round 2 fresh or upgraded allotment evidence',href:'/neet-pg-mcc-round2-historical-ranks',source:'MCC • 2026 final Round 2',detail:'Plain current-round fresh/upgraded allocations only; retained or ambiguous entries excluded.'},
        {label:'NEET PG 2025 historical score qualification thresholds',href:'/neet-pg-historical-qualification',source:'NBEMS • 2025 result and January 2026 revision for 2025–26',detail:'Historical original and revised qualifying score criteria; not 2026 eligibility, rank or admission.'},
    ]},
    'cuet-ug':{shortName:'CUET UG',primary:'cuet-college-predictor',links:[{label:'DU Economics yearly UR score evidence',href:'/du-cuet-economics-yearly-evidence',source:'University of Delhi • 2025 and 2026 Round 1',detail:'Exact programme and college labels; annual score values are not equated across cycles.'}]},
    'cuet-pg':{shortName:'CUET PG',links:[{label:'DU CUET PG official historical allocation scores',href:'/du-cuet-pg-historical-scores',source:'University of Delhi • 2026–27 Round I',detail:'Five selected two-year PG programmes, exact CUET paper and separately printed C1/C2 category, not a national rank or admission probability.'}]},
    cat:{shortName:'CAT',primary:'cat-college-predictor',policy:mbaPolicy,links:[{label:'IIM Guwahati published Stage 2 profile score',href:'/iim-guwahati-profile-score',source:'IIM Guwahati • MBA 2027–29 CAT 2026 policy',detail:'Official 65% CAT and 35% profile educational composite only; no published shortlist threshold or admission probability.'}]},
    clat:{shortName:'CLAT',primary:'clat-college-predictor',links:[
        {label:'CLAT PG LL.M. historical ranks',href:'/clat-pg-historical-ranks',source:'Consortium of NLUs • 2026 first provisional list',detail:'Separate postgraduate AIR and category-rank summaries. Match the exact reservation type, and for category rank select the exact programme/list and verify the same rank basis.'},
    ],policy:lawPolicy},
    wbjee:{shortName:'WBJEE',links:[
        {label:'WBJEE historical opening & closing ranks',href:'/wbjee-historical-ranks',detail:'Official 2026 GMR records; verify the category, round and seat scope.'},
    ]},
    gate:{shortName:'GATE',links:[
        {label:'CCMT historical GATE scores',href:'/ccmt-gate-historical-scores',detail:'Official 2026 regular Rounds 1–3 programme, group and category scores. These are not ranks, raw marks or percentiles.'},
        {label:'CCMT exact Round 2–3 score movement',href:'/ccmt-gate-round-movement',detail:'Same literal institute, programme, group and category only; no score forecast.'},
    ]},
    'mht-cet':{shortName:'MHT CET',links:[
        {label:'Maharashtra CAP historical state merit',href:'/maharashtra-cap-cutoffs',detail:'2026 state merit records, not your raw exam rank or an admission prediction.'},
    ]},
    ailet:{shortName:'AILET',policy:lawPolicy},
    xat:{shortName:'XAT',policy:mbaPolicy},
    mat:{shortName:'MAT',policy:mbaPolicy},
};

export function getExamDecisionEvidence(slug:string,shortName:string|null|undefined):{links:readonly EvidenceLink[];policy:PolicyLink|null}{
    const spec=Object.hasOwn(specs,slug)?specs[slug]:undefined;
    if(!spec||spec.shortName!==shortName)return {links:[],policy:null};
    const primary=spec.primary?getVerifiedPredictorEntrypoint(spec.primary):undefined;
    const links:EvidenceLink[]=[];
    if(primary)links.push({label:primary.action,href:primary.href,source:primary.source,detail:primary.scope+(slug==='clat'?' For category rank, select the exact programme/list and verify the same rank basis.':'')});
    for(const link of spec.links??[])if(!links.some(existing=>existing.href===link.href))links.push(link);
    return {links,policy:spec.policy??null};
}
