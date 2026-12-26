import { z } from 'zod';
import manifest from '../../data/verified/rank-neutral-institution-scholarship-sources-1.json';
import manifest2 from '../../data/verified/rank-neutral-institution-scholarship-sources-2.json';
import manifest3 from '../../data/verified/rank-neutral-institution-scholarship-sources-3.json';
import fourth from '../../data/verified/official-institution-identities-4.json';
import fifth from '../../data/verified/official-institution-identities-5.json';
import first from '../../data/verified/official-institution-identities-1.json';
import second from '../../data/verified/official-institution-identities-2.json';
import third from '../../data/verified/official-institution-identities-3.json';
import type { matchReviewedProgrammeInstitution } from './programme-reference-fallback';
const catalogue=[...first.institutions,...second.institutions];
const allCatalogue=[...catalogue,...third.institutions,...fourth.institutions,...fifth.institutions];
const txt=(max:number)=>z.string().trim().min(1).max(max);
const rowSchema=z.object({
    sourceId:z.string().regex(/^issuer-[a-z0-9-]+$/),institutionName:txt(220), sourceKind:txt(100),
    cycleLabel:txt(150),sourceUrl:z.string().url(),reviewNote:txt(450),
}).strict();
const schemaFor=(count:number)=>z.object({schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-26'),scope:txt(200),rows:z.array(rowSchema).length(count)}).strict();
export type RankNeutralInstitutionScholarshipSource=z.infer<typeof rowSchema>;
function sameWebsite(actual:string|null|undefined,expected:string){
    if(!actual)return false;
    try {
        const a=new URL(actual),b=new URL(expected);
        return [a,b].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
            &&a.hostname.replace(/^www\./,'')===b.hostname.replace(/^www\./,'')
            &&a.pathname.replace(/\/$/,'')===b.pathname.replace(/\/$/,'')&&a.search===b.search;
    }catch{return false;}
}
function sameIssuer(url:string,official:string){
    try{
        const u=new URL(url),domain=new URL(official).hostname.replace(/^www\./,'');
        return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(u.hostname===domain||u.hostname.endsWith('.'+domain));
    }catch{return false;}
}
/** Exact institutional reference provenance; do not assign ranking, fee, scholarship eligibility or DB records. */
function validateSnapshot(input:unknown, snapshot:typeof manifest, institutions:typeof catalogue, count:number, prior:ReadonlySet<string>=new Set()){
    const schema=schemaFor(count), data=schema.parse(input),expected=schema.parse(snapshot);
    if(JSON.stringify(data)!==JSON.stringify(expected))throw new Error('Unreviewed financial aid policy reference');
    const seen=new Set<string>();
    for(const row of data.rows){
        const matches=institutions.filter(i=>i.sourceId===row.sourceId&&i.name===row.institutionName);
        if(matches.length!==1||seen.has(row.sourceId)||prior.has(row.sourceId)||!sameIssuer(row.sourceUrl,matches[0]!.website))
            throw new Error('Unreviewed or duplicate issuer reference');
        seen.add(row.sourceId);
    }
    return data;
}
export function validateRankNeutralInstitutionScholarshipSources(input:unknown){
    return validateSnapshot(input,manifest,catalogue,15);
}
export function validateRankNeutralInstitutionScholarshipSourcesCohort2(input:unknown){
    return validateSnapshot(input,manifest2,third.institutions,12,new Set(manifest.rows.map(r=>r.sourceId)));
}
export function validateRankNeutralInstitutionScholarshipSourcesCohort3(input:unknown){
    return validateSnapshot(input,manifest3,[...fourth.institutions,...fifth.institutions],16,new Set([...manifest.rows,...manifest2.rows].map(r=>r.sourceId)));
}
let reviewed3:ReturnType<typeof validateRankNeutralInstitutionScholarshipSourcesCohort3>|null=null;
try{reviewed3=validateRankNeutralInstitutionScholarshipSourcesCohort3(manifest3);}catch{/* fail closed */}
let reviewed:ReturnType<typeof validateRankNeutralInstitutionScholarshipSources>|null=null;
let reviewed2:ReturnType<typeof validateRankNeutralInstitutionScholarshipSourcesCohort2>|null=null;
try{reviewed=validateRankNeutralInstitutionScholarshipSources(manifest);}catch{/* fail closed */}
try{reviewed2=validateRankNeutralInstitutionScholarshipSourcesCohort2(manifest2);}catch{/* fail closed */}
export const rankNeutralInstitutionScholarshipSourcesReviewedOn=reviewed?.retrievedOn??reviewed2?.retrievedOn??reviewed3?.retrievedOn;
type CollegeIdentity=Parameters<typeof matchReviewedProgrammeInstitution>[0];
export function getRankNeutralInstitutionScholarshipSources(college:CollegeIdentity):RankNeutralInstitutionScholarshipSource[]{
    if((!reviewed&&!reviewed2&&!reviewed3)||!college._id||college.status!=='published'||college.isDeleted!==false||typeof college.dataSourceNote!=='string')return [];
    const matches=[...(reviewed?.rows??[]),...(reviewed2?.rows??[]),...(reviewed3?.rows??[])].filter(row=>{
        if(reviewed3?.rows.includes(row)&&college.ownership!=='Government')return false;
        const ids=allCatalogue.filter(i=>i.sourceId===row.sourceId&&i.name===row.institutionName);
        if(ids.length!==1)return false;
        const id=ids[0]!;
        return college.name===id.name&&college.cityName===id.city&&college.stateName===id.state&&sameWebsite(college.contact?.website,id.website)
            &&college.dataSourceNote==='Official institution identity ('+id.sourceId+'): '+id.governmentSource+'. Campus: '+id.locationSource+'. Rank and other metrics not verified.';
    });
    return matches.length===1?matches:[];
}
