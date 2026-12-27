import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/pharmacy-ranked-programme-reference-r69.json';
import n2 from '../../data/verified/nirf-2025-cohort-2.json';
import n5 from '../../data/verified/nirf-2025-cohort-5.json';
import {matchesReviewedInstitutionIdentity,rankedSourceMarker} from './reviewed-institution-identity';

const digest='184e4f9d9d1268e4a9c81382a84b4fcaf54373baaf1d822714f73c5dc07c2a22';
type Snapshot=typeof raw;
type College={_id?:unknown;slug?:unknown;name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
export function validatePharmacyProgrammeReference(input:unknown):Snapshot{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)throw Error('Reviewed pharmacy programme snapshot differs');
    for(const {identity:i,programmes} of raw.institutions){
        const identity=[...n2.institutions,...n5.institutions].filter(x=>x.sourceId===i.sourceId);
        if(identity.length!==1||!Object.entries(i).every(([k,v])=>identity[0][k as keyof typeof identity[0]]===v))throw Error('Reviewed pharmacy campus identity differs');
        const titles=new Set<string>();
        for(const p of programmes){
            if(titles.has(p.title)||!p.sources.length)throw Error('Invalid pharmacy programme scope');
            titles.add(p.title);
            for(const s of p.sources){
                const u=new URL(s.url),host=new URL(i.website).hostname;
                if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.hostname!==host||! /^[a-f0-9]{64}$/.test(s.sha256))throw Error('Invalid source reference');
                if(i.sourceId==='IR-P-C-35006'&&!u.pathname.startsWith('/jssaher/college-of-pharmacy-ooty/'))throw Error('JSS campus scope changed');
            }
        }
    }
    return raw;
}
let reviewed:Snapshot|null=null;
try{reviewed=validatePharmacyProgrammeReference(raw);}catch{/* fail closed */}
/** Reviewed issuer references only; no inferred live relation or additional read. */
export function matchPharmacyProgrammeReference(college:College,activeProgrammeCount:number|null){
    if(!reviewed||activeProgrammeCount!==0||!college._id||college.status!=='published'||college.isDeleted!==false)return null;
    const matches=reviewed.institutions.filter(({identity:i,profileSlug})=>college.slug===profileSlug&&matchesReviewedInstitutionIdentity(college,i,rankedSourceMarker(i.sourceId,i.rankingSource)));
    return matches.length===1?matches[0]:null;
}
