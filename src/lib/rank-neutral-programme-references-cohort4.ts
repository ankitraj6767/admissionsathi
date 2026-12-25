import { z } from 'zod';
import manifest from '../../data/verified/rank-neutral-programme-references-4.json';
import previous from '../../data/verified/rank-neutral-programme-references-1.json';
import previous2 from '../../data/verified/rank-neutral-programme-references-2.json';
import previous3 from '../../data/verified/rank-neutral-programme-references-3.json';
import first from '../../data/verified/official-institution-identities-1.json';
import second from '../../data/verified/official-institution-identities-2.json';
import third from '../../data/verified/official-institution-identities-3.json';
import type { matchReviewedProgrammeInstitution } from './programme-reference-fallback';
import type { RankNeutralProgrammeReferenceInstitution } from './rank-neutral-programme-references';
import { matchReviewedRankNeutralProgrammeInstitutionCohort5 } from './rank-neutral-programme-references-cohort5';
const catalogue=[...first.institutions,...second.institutions,...third.institutions];
const prior=new Set([...previous.institutions,...previous2.institutions,...previous3.institutions].map(i=>i.sourceId));
const text=(limit:number)=>z.string().trim().min(1).max(limit);
const https=z.string().url().refine(raw=>{
    try { const x=new URL(raw); return x.protocol==='https:'&&!x.username&&!x.password&&!x.port; } catch { return false; }
});
const programme=z.object({
    programmeName:text(180),level:z.enum(['Undergraduate','Postgraduate','Integrated']),durationLabel:text(150),
    programmeSourceUrl:https,admissionsUrl:https,retrievedOn:z.literal('2026-12-26'),sourceScope:text(250),
    evidenceNote:text(600),additionalSourceUrl:https.optional(),
}).strict();
const schema=z.object({
    schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-26'),purpose:text(300),notes:z.array(text(600)),
    institutions:z.array(z.object({sourceId:z.string().regex(/^issuer-[a-z0-9-]+$/),name:text(220),city:text(120),state:text(100),
        officialWebsite:https,programmes:z.array(programme).min(1).max(3),
    }).strict()).length(12),
}).strict();
const reviewedQueryUrls=new Set([
    'https://www.nitap.ac.in/notices/?type=NOTIFICATION',
    'https://nita.ac.in/userpanel/DisplayPage.aspx?ItemID=135&page=sc',
    'https://nita.ac.in/Department/DisplayDeptPage.aspx?ItemID=gem&nDeptID=caasg&page=cm',
    'https://nita.ac.in/Department/DisplayDeptPage.aspx?ItemID=gce&nDeptID=caaqs&page=ec',
    'https://nitmanipur.ac.in/DisplayPage.aspx?page=iaasc',
]);
function approvedHost(raw:string,domain:string):boolean{
    const x=new URL(raw);
    return (x.hostname===domain||x.hostname.endsWith('.'+domain))&&(!x.search||reviewedQueryUrls.has(raw));
}
function findIdentity(sourceId:string){
    const found=catalogue.filter(i=>i.sourceId===sourceId);
    return found.length===1?found[0]!:null;
}
/** Exact, source-only institution identities; never represent them as ranked institutions or DB course records. */
export function validateRankNeutralProgrammeReferencesCohort4(input:unknown):RankNeutralProgrammeReferenceInstitution[]{
    const decoded=schema.parse(input),expected=schema.parse(manifest);
    if(JSON.stringify(decoded)!==JSON.stringify(expected))throw new Error('Reviewed rank-neutral programme snapshot differs');
    const seen=new Set<string>(),result:RankNeutralProgrammeReferenceInstitution[]=[];
    for(const row of decoded.institutions){
        const id=findIdentity(row.sourceId);
        if(!id||id.ownership!=='Government'||seen.has(row.sourceId)||prior.has(row.sourceId)||id.name!==row.name||id.city!==row.city||id.state!==row.state||id.website!==row.officialWebsite)
            throw new Error('Unreviewed rank-neutral institution');
        seen.add(row.sourceId);
        const domain=new URL(id.website).hostname.replace(/^www\./,'');
        const names=new Set<string>();
        for(const p of row.programmes){
            if(names.has(p.programmeName)||!approvedHost(p.programmeSourceUrl,domain)||!approvedHost(p.admissionsUrl,domain)
                ||(p.additionalSourceUrl&&!approvedHost(p.additionalSourceUrl,domain)))
                throw new Error('Unapproved or duplicate programme source');
            names.add(p.programmeName);
        }
        result.push({sourceId:row.sourceId,institutionName:row.name,city:row.city,state:row.state,officialWebsite:row.officialWebsite,
            governmentSource:id.governmentSource,locationSource:id.locationSource,programmes:row.programmes});
    }
    if(result.flatMap(i=>i.programmes).length!==24)throw new Error('Incomplete reviewed programme snapshot');
    return result;
}
let reviewed:RankNeutralProgrammeReferenceInstitution[]=[];
try{reviewed=validateRankNeutralProgrammeReferencesCohort4(manifest);}catch{ /* fail closed */ }
type College=Parameters<typeof matchReviewedProgrammeInstitution>[0];
function sameWebsite(actual:string|null|undefined,expected:string):boolean{
    if(!actual)return false;
    try{
        const x=new URL(actual),y=new URL(expected);
        return [x,y].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
            &&x.hostname.replace(/^www\./,'')===y.hostname.replace(/^www\./,'')
            &&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search;
    }catch{return false;}
}
/** Strict provenance note from rank-neutral importer. Do not infer NIRF ranks
 * or conflate a different campus with headquarters. */
export function matchReviewedRankNeutralProgrammeInstitutionCohort4(c:College):RankNeutralProgrammeReferenceInstitution|null{
    if(!c._id||c.status!=='published'||c.isDeleted!==false||c.ownership!=='Government'||typeof c.dataSourceNote!=='string')return null;
    const matches=reviewed.filter(r=>c.name===r.institutionName&&c.cityName===r.city&&c.stateName===r.state&&sameWebsite(c.contact?.website,r.officialWebsite)
        &&c.dataSourceNote==='Official institution identity ('+r.sourceId+'): '+r.governmentSource+'. Campus: '+r.locationSource+'. Rank and other metrics not verified.');
    return matches.length===1?matches[0]!:matches.length===0?matchReviewedRankNeutralProgrammeInstitutionCohort5(c):null;
}
