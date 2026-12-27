import 'server-only';
import {createHash} from 'node:crypto';
import prior from '../../data/verified/college-mcc-ug-historical-guide-crosswalk.json';
import crosswalk from '../../data/verified/college-mcc-ug-round2-historical-guide-crosswalk.json';
import {matchesReviewedInstitutionIdentity} from './reviewed-institution-identity';
import {MCC_UG_R2_INDEX,MCC_UG_R2_SOURCE_SHA256,parseMccUgR2Filters,queryMccUgR2Rows,mccUgR2Href} from './mcc-neetug-round2-ranks';

const EXPECTED_DIGEST='7933059a61bff431387789ca778474638e2d36c9b5f6f4ca9e98536926b566bb';
const matrixBase='https://cdnbbsr.s3waas.gov.in/s3e0f7a4d0ef9b84b83b693bbf3feb8e6e/uploads/2026/09/20260903254511963.pdf';
const reviewedScopes={
    'IR-D-N-15':{code:'200502',page:27,programme:'MBBS',quotas:['Open Seat Quota']},
    'IR-N-C-28507':{code:'200451',page:33,programme:'BDS',quotas:['All India','Delhi University Quota']},
} as const;
const sorted=(v:unknown):unknown=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,x])=>[k,sorted(x)])):v;
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(sorted(v))).digest('hex');
type CollegeIdentity=Parameters<typeof matchesReviewedInstitutionIdentity>[0]&{_id:unknown;slug:string;status?:string;isDeleted?:boolean};

export type CollegeMccUgRound2RankGuide={
    year:2026;round:2;institutionLabel:string;programme:string;issuerInstituteCode:string;sourceUrl:string;
    scopes:{quota:string;href:string;matrixSource:string;groups:number;fresh:number;upgraded:number;allottedCategories:string[];pwdOnly:boolean}[];
};

/** No fuzzy normalization of the separately published Round 2 result label. */
export function validateCollegeMccUgRound2Crosswalk(value:unknown):typeof crosswalk{
    if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid Round 2 crosswalk');
    const {offlineReviewDigest,...payload}=value as typeof crosswalk;
    if(offlineReviewDigest!==EXPECTED_DIGEST||hash(payload)!==EXPECTED_DIGEST)throw new Error('Round 2 crosswalk digest differs');
    const m=value as typeof crosswalk;
    if(m.schemaVersion!==1||m.mode!=='REVIEWED_SOURCE_ONLY_EXACT_COLLEGE_GUIDES'||m.year!==2026||m.round!==2||
        m.source!==MCC_UG_R2_INDEX||m.sourceSha256!==MCC_UG_R2_SOURCE_SHA256||m.matrixSource!==matrixBase||m.rows.length!==2)throw new Error('Invalid Round 2 scope');
    const ids=new Set<string>();
    for(const row of m.rows){
        const expected=reviewedScopes[row.sourceId as keyof typeof reviewedScopes];
        const old=prior.rows.filter(p=>p.sourceId===row.sourceId);
        if(!expected||ids.has(row.sourceId)||old.length!==1||hash(old[0])!==row.round1IdentityRowSha256||
            !old.every(p=>p.slug===row.slug&&p.name===row.name&&p.city===row.city&&p.state===row.state&&p.ownership===row.ownership&&p.website===row.website&&p.exactSourceMarker===row.exactSourceMarker&&p.programme===row.programme&&p.issuerInstituteCode===row.issuerInstituteCode)||
            row.issuerInstituteCode!==expected.code||row.programme!==expected.programme||row.scopes.length!==expected.quotas.length||
            JSON.stringify(row.scopes.map(s=>s.quota))!==JSON.stringify(expected.quotas))throw new Error('Unreviewed Round 2 institution or quota');
        ids.add(row.sourceId);
        for(const scope of row.scopes){
            if(scope.matrixPage!==expected.page||scope.matrixSource!==matrixBase+'#page='+expected.page)throw new Error('Unreviewed Round 2 matrix page');
            const f=parseMccUgR2Filters({institution:row.institutionLabel,programme:row.programme,quota:scope.quota});
            if(f.invalid||f.institution!==row.institutionLabel||f.programme!==row.programme||f.quota!==scope.quota)throw new Error('Invalid literal Round 2 result scope');
            const r=queryMccUgR2Rows(f);
            if(r.total!==scope.groups||r.rows.length!==r.total||r.total===0||r.rows.some(record=>record.institution!==row.institutionLabel||record.programme!==row.programme||record.quota!==scope.quota)||
                r.rows.reduce((n,v)=>n+v.freshAllotmentCount,0)!==scope.fresh||r.rows.reduce((n,v)=>n+v.upgradedCount,0)!==scope.upgraded||
                JSON.stringify(r.rows.map(v=>v.allottedCategory).sort())!==JSON.stringify(scope.allottedCategories))throw new Error('Round 2 result aggregate drift');
        }
    }
    return m;
}
let checked:typeof crosswalk|null=null;
try{checked=validateCollegeMccUgRound2Crosswalk(crosswalk);}catch{/* fail closed without changing Round 1 */}

export function getCollegeMccUgRound2HistoricalRankGuide(college:CollegeIdentity):CollegeMccUgRound2RankGuide|null{
    if(!checked||!college._id||college.status!=='published'||college.isDeleted!==false||!college.slug)return null;
    const matches=checked.rows.filter(row=>college.slug===row.slug&&matchesReviewedInstitutionIdentity(college,row,row.exactSourceMarker));
    if(matches.length!==1)return null;
    const row=matches[0]!;
    return {year:2026,round:2,institutionLabel:row.institutionLabel,programme:row.programme,issuerInstituteCode:row.issuerInstituteCode,sourceUrl:checked.source,
        scopes:row.scopes.map(s=>({quota:s.quota,href:mccUgR2Href(parseMccUgR2Filters({institution:row.institutionLabel,programme:row.programme,quota:s.quota}),1),
            matrixSource:s.matrixSource,groups:s.groups,fresh:s.fresh,upgraded:s.upgraded,allottedCategories:[...s.allottedCategories],pwdOnly:s.allottedCategories.every(c=>c.endsWith(' PwD'))}))};
}
