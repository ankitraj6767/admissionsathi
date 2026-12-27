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
    ]},
    'jee-advanced':{shortName:'JEE Advanced',primary:'jee-advanced-college-predictor',links:[
        {label:'JoSAA historical opening & closing ranks',href:'/josaa-cutoffs',source:'JoSAA • 2026 Round 5',detail:'Selected IIT programmes; compare the applicable seat type, gender pool and rank list.'},
        {label:'Separate JEE Advanced CRL planning range',href:'/rank-evidence',source:'Official 2021–2026 score–rank evidence',detail:'Planning interval conditional on CRL eligibility; not a current rank conversion, category rank or IIT seat prediction.'},
    ]},
    'neet-ug':{shortName:'NEET UG',primary:'neet-ug-college-predictor',links:[
        {label:'NTA historical score and AIR bounds',href:'/neet-ug-score-evidence',source:'NTA • 2026 aggregate score counts',detail:'Published historical aggregate bounds and 2024–2026 qualifying minima; not future AIR, eligibility or admission cutoffs.'},
        {label:'MCC UG historical counselling sources',href:'/neet-historical-ranks',detail:'Historical official MCC documents, not a current rank or seat forecast.'},
    ],policy:{href:'/medical-admission-routes',label:'Official medical admission routes'}},
    'neet-pg':{shortName:'NEET PG',primary:'neet-pg-college-predictor',links:[
        {label:'Separate NMC medical PG programme matrix',href:'/official-medical-pg-programmes',source:'NMC • 6 November 2026 snapshot',detail:'Published approved intake and source programme labels, not counselling vacancies, eligibility or acceptance of NEET PG for every row.'},
    ]},
    'cuet-ug':{shortName:'CUET UG',primary:'cuet-college-predictor'},
    cat:{shortName:'CAT',primary:'cat-college-predictor',policy:mbaPolicy},
    clat:{shortName:'CLAT',primary:'clat-college-predictor',links:[
        {label:'CLAT PG LL.M. historical ranks',href:'/clat-pg-historical-ranks',source:'Consortium of NLUs • 2026 first provisional list',detail:'Separate postgraduate AIR and category-rank summaries. Match the exact reservation type, and for category rank select the exact programme/list and verify the same rank basis.'},
    ],policy:lawPolicy},
    wbjee:{shortName:'WBJEE',links:[
        {label:'WBJEE historical opening & closing ranks',href:'/wbjee-historical-ranks',detail:'Official 2026 GMR records; verify the category, round and seat scope.'},
    ]},
    gate:{shortName:'GATE',links:[
        {label:'CCMT historical GATE scores',href:'/ccmt-gate-historical-scores',detail:'Official 2026 regular Rounds 1–3 programme, group and category scores. These are not ranks, raw marks or percentiles.'},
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
