import { z } from 'zod';
import manifest from '../../data/verified/nongovernment-programme-references-1.json';
import first from '../../data/verified/rank-neutral-programme-references-1.json';
import second from '../../data/verified/rank-neutral-programme-references-2.json';
import identities from '../../data/verified/official-nongovernment-institution-identities-1.json';
import type { matchReviewedProgrammeInstitution } from './programme-reference-fallback';
import type { RankNeutralProgrammeReferenceInstitution } from './rank-neutral-programme-references';
const catalogue=identities.institutions;
const prior=new Set([...first.institutions,...second.institutions].map(i=>i.sourceId));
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
    institutions:z.array(z.object({sourceId:z.string().regex(/^issuer-(?:private|deemed)-[a-z0-9-]+$/),name:text(220),city:text(120),state:text(100),ownership:z.enum(['Private','Deemed']),
        officialWebsite:https,programmes:z.array(programme).min(1).max(3),
    }).strict()).length(14),
}).strict();
function approvedHost(raw:string,domain:string,sourceId:string):boolean{
    const x=new URL(raw);
    // Exact issuer academic programme routing query, never arbitrary redirect.
    const allowedQuery=sourceId==='issuer-deemed-vignan-foundation-science-technology-research'
        &&raw==='https://vignan.ac.in/newvignan/subprogram.php?subprogram=bpharmacy&type=ug';
    return (x.hostname===domain||x.hostname.endsWith('.'+domain))&&(!x.search||allowedQuery);
}
function findIdentity(sourceId:string){
    const found=catalogue.filter(i=>i.sourceId===sourceId);
    return found.length===1?found[0]!:null;
}
/** Exact, source-only institution identities; never represent them as ranked institutions or DB course records. */
export type NongovernmentProgrammeReferenceInstitution=RankNeutralProgrammeReferenceInstitution & {ownership:'Private'|'Deemed'};
export function validateNongovernmentProgrammeReferences(input:unknown):NongovernmentProgrammeReferenceInstitution[]{
    const decoded=schema.parse(input),expected=schema.parse(manifest);
    if(JSON.stringify(decoded)!==JSON.stringify(expected))throw new Error('Reviewed private/deemed programme snapshot differs');
    const seen=new Set<string>(),result:NongovernmentProgrammeReferenceInstitution[]=[];
    for(const row of decoded.institutions){
        const id=findIdentity(row.sourceId);
        if(!id||seen.has(row.sourceId)||prior.has(row.sourceId)||id.name!==row.name||id.city!==row.city||id.state!==row.state||id.ownership!==row.ownership||id.website!==row.officialWebsite)
            throw new Error('Unreviewed private/deemed institution ownership or campus');
        seen.add(row.sourceId);
        const domain=new URL(id.website).hostname.replace(/^www\./,'');
        const names=new Set<string>();
        for(const p of row.programmes){
            if(names.has(p.programmeName)||!approvedHost(p.programmeSourceUrl,domain,row.sourceId)||!approvedHost(p.admissionsUrl,domain,row.sourceId)
                ||(p.additionalSourceUrl&&!approvedHost(p.additionalSourceUrl,domain,row.sourceId)))
                throw new Error('Unapproved or duplicate programme source');
            names.add(p.programmeName);
        }
        result.push({sourceId:row.sourceId,institutionName:row.name,city:row.city,state:row.state,officialWebsite:row.officialWebsite,ownership:row.ownership,
            governmentSource:id.governmentSource,locationSource:id.locationSource,programmes:row.programmes});
    }
    if(result.flatMap(i=>i.programmes).length!==20)throw new Error('Incomplete reviewed programme snapshot');
    return result;
}
let reviewed:NongovernmentProgrammeReferenceInstitution[]=[];
try{reviewed=validateNongovernmentProgrammeReferences(manifest);}catch{ /* fail closed */ }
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
export function matchReviewedNongovernmentProgrammeInstitution(c:College):NongovernmentProgrammeReferenceInstitution|null{
    if(!c._id||c.status!=='published'||c.isDeleted!==false||typeof c.dataSourceNote!=='string')return null;
    const matches=reviewed.filter(r=>c.ownership===r.ownership&&c.name===r.institutionName&&c.cityName===r.city&&c.stateName===r.state&&sameWebsite(c.contact?.website,r.officialWebsite)
        &&c.dataSourceNote==='Official institution identity ('+r.sourceId+'): '+r.governmentSource+'. Campus: '+r.locationSource+'. Rank and other metrics not verified.');
    return matches.length===1?matches[0]!:null;
}
