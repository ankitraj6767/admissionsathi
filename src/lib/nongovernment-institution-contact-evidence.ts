import { z } from 'zod';
import manifest from '../../data/verified/nongovernment-institution-contact-evidence-1.json';
import third from '../../data/verified/institution-contact-evidence-3.json';
import first from '../../data/verified/institution-contact-evidence-1.json';
import second from '../../data/verified/institution-contact-evidence-2.json';
import catalogue from '../../data/verified/official-nongovernment-institution-identities-1.json';
import type { InstitutionContactEvidence } from './institution-contact-evidence';
import type { matchReviewedProgrammeInstitution } from './programme-reference-fallback';

const prior=new Set([...first.rows,...second.rows,...third.rows].map(r=>r.sourceId));
const txt=(limit:number)=>z.string().trim().min(1).max(limit);
const office=z.object({
    label:txt(160),sourceUrl:z.string().url(),sourceNote:txt(550),
    email:z.string().email().optional(),phone:z.string().regex(/^(?:\+91\d{10}|0\d{10}|1800\d{7})$/).optional(),
    address:txt(300).optional(),cycleLabel:txt(120).optional(),
}).strict().refine(o=>!!(o.email||o.phone)||o.label.endsWith('(source only)'),'Direct office channel or explicitly labelled source-only reference required');
const row=z.object({sourceId:z.string().regex(/^issuer-(?:private|deemed)-[a-z0-9-]+$/),institutionName:txt(220),ownership:z.enum(['Private','Deemed']),offices:z.array(office).length(1)}).strict();
const schema=z.object({
    schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-26'),
    scope:z.literal('public institution-issued admissions office channels and exact admissions source references only; not admissions status or personalised advice'),
    rows:z.array(row).length(19),
}).strict();
const sameHost=(host:string,domain:string)=>host===domain||host.endsWith('.'+domain);
const hostname=(raw:string)=>new URL(raw).hostname.replace(/^www\./,'');
function identity(id:string){
    const matches=catalogue.institutions.filter(i=>i.sourceId===id);
    return matches.length===1?matches[0]!:null;
}
export function validateNongovernmentInstitutionContactEvidence(input:unknown){
    const parsed=schema.parse(input),expected=schema.parse(manifest);
    if(JSON.stringify(parsed)!==JSON.stringify(expected))throw new Error('Reviewed institution office snapshot differs');
    const seen=new Set<string>();
    for(const r of parsed.rows){
        const id=identity(r.sourceId);
        if(!id||id.name!==r.institutionName||id.ownership!==r.ownership||seen.has(r.sourceId)||prior.has(r.sourceId))throw new Error('Unreviewed private/deemed-list identity');
        seen.add(r.sourceId);
        const domain=hostname(id.website);
        for(const o of r.offices){
            const u=new URL(o.sourceUrl);
            if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||!sameHost(u.hostname,domain))throw new Error('Unapproved institutional page');
            // Explicit issuer Bengaluru page publishes this exact alternate role mailbox.
            // Do not infer an alternate institutional website or allow arbitrary mailboxes.
            const apuRole=r.sourceId==='issuer-private-azim-premji-university-bengaluru'
                &&o.sourceUrl==='https://azimpremjiuniversity.edu.in/bengaluru'&&o.email==='admissions@apu.edu.in';
            if(o.email&&!sameHost(o.email.split('@')[1]?.toLowerCase()??'',domain)&&!apuRole)throw new Error('Unapproved role mailbox');
        }
    }
    return parsed;
}
let reviewed:ReturnType<typeof validateNongovernmentInstitutionContactEvidence>|null=null;
try{reviewed=validateNongovernmentInstitutionContactEvidence(manifest);}catch{/* fail closed */}
export const nongovernmentInstitutionContactReviewedOn=reviewed?.retrievedOn;
function sameWebsite(a:string|null|undefined,b:string):boolean{
    if(!a)return false;
    try{
        const x=new URL(a),y=new URL(b);
        return [x,y].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
            &&x.hostname.replace(/^www\./,'')===y.hostname.replace(/^www\./,'')
            &&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search;
    }catch{return false;}
}
type College=Parameters<typeof matchReviewedProgrammeInstitution>[0]&{ownership?:string|null};
export function getNongovernmentInstitutionContactEvidence(college:College):InstitutionContactEvidence[]{
    if(!reviewed||!college._id||college.status!=='published'||college.isDeleted!==false||typeof college.dataSourceNote!=='string')return [];
    const matches=reviewed.rows.filter(r=>{
        const i=identity(r.sourceId);
        if(!i||college.ownership!==i.ownership||college.name!==i.name||college.cityName!==i.city||college.stateName!==i.state||!sameWebsite(college.contact?.website,i.website))return false;
        const expected='Official institution identity ('+i.sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.';
        return college.dataSourceNote===expected;
    });
    return matches.length===1?matches:[];
}
