import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/general-zero-link-programme-reference-r74.json';
import ranked from '../../data/verified/nirf-2025-cohort-3.json';
import nongovernment from '../../data/verified/official-nongovernment-institution-identities-1.json';
import {matchesReviewedInstitutionIdentity,rankedSourceMarker} from './reviewed-institution-identity';

const digest='b7362b134c222c567facad30993c62843d4de48c611e7a0d83494b37782d1fce';
type Snapshot=typeof raw;
type College={_id?:unknown;slug?:unknown;name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
const sourcePart=(u:string)=>new URL(u).hostname.replace(/^www\./,'');
export function validateGeneralZeroLinkProgrammeReference(input:unknown):Snapshot{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)throw Error('Reviewed general programme snapshot differs');
    const ids=new Set<string>(),slugs=new Set<string>();
    for(const {identity:i,profileSlug,publicEvidence:e,programmes} of raw.institutions){
        const identities=[...ranked.institutions,...nongovernment.institutions].filter(x=>x.sourceId===i.sourceId);
        if(identities.length!==1||!Object.entries(i).every(([k,v])=>identities[0][k as keyof typeof identities[0]]===v)||ids.has(i.sourceId)||slugs.has(profileSlug))throw Error('Reviewed institution identity differs');
        ids.add(i.sourceId);slugs.add(profileSlug);
        const marker='rankingSource' in i&&i.rankingSource?rankedSourceMarker(i.sourceId,i.rankingSource):'Official institution identity ('+i.sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.';
        if(e.sourceNote!==marker||e.publishedProgrammeCount!==0||e.coursesUrl!=='https://admissionsathi-sepia.vercel.app/colleges/'+profileSlug+'/courses')throw Error('Public profile reference differs');
        const titles=new Set<string>();
        for(const p of programmes){
            if(titles.has(p.title)||!p.sources.length)throw Error('Duplicate or absent programme source');
            titles.add(p.title);
            for(const s of p.sources){
                const u=new URL(s.url),domain=sourcePart(i.website),host=sourcePart(s.url);
                if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||(u.hash&&!/^#page=[1-9][0-9]*$/.test(u.hash))||(host!==domain&&!host.endsWith('.'+domain)))throw Error('Invalid issuer reference');
            }
        }
    }
    return structuredClone(raw);
}
let reviewed:Snapshot|null=null;
try{reviewed=validateGeneralZeroLinkProgrammeReference(raw);}catch{/* fail closed */}
/** Only the exact published profile with a known zero published programme count;
 * not a claim that all-status stored relations are absent. No additional read. */
export function matchGeneralZeroLinkProgrammeReference(college:College,activeProgrammeCount:number|null){
    if(!reviewed||activeProgrammeCount!==0||!college._id||college.status!=='published'||college.isDeleted!==false)return null;
    const matches=reviewed.institutions.filter(({identity:i,profileSlug,publicEvidence:e})=>college.slug===profileSlug&&matchesReviewedInstitutionIdentity(college,i,e.sourceNote)&&
        ('rankingSource' in i&&i.rankingSource?true:college.dataSourceNote===e.sourceNote));
    return matches.length===1?matches[0]:null;
}
