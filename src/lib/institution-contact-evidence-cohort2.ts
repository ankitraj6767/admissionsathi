import { z } from 'zod';
import manifest from '../../data/verified/institution-contact-evidence-2.json';
import previous from '../../data/verified/institution-contact-evidence-1.json';
import first from '../../data/verified/official-institution-identities-1.json';
import second from '../../data/verified/official-institution-identities-2.json';
import type { InstitutionContactEvidence } from './institution-contact-evidence';
import type { matchReviewedProgrammeInstitution } from './programme-reference-fallback';

const catalogue=[...first.institutions,...second.institutions];
const prior=new Set(previous.rows.map(r=>r.sourceId));
const txt=(limit:number)=>z.string().trim().min(1).max(limit);
const office=z.object({
    label:txt(160),sourceUrl:z.string().url(),sourceNote:txt(500),
    email:z.string().email().optional(),phone:z.string().regex(/^(?:\+91\d{10}|0\d{10}|1800\d{7})$/).optional(),
    address:txt(300).optional(),cycleLabel:txt(120).optional(),
}).strict().refine(o=>!!(o.email||o.phone),'Published office contact required');
const row=z.object({sourceId:z.string().regex(/^issuer-[a-z0-9-]+$/),institutionName:txt(220),offices:z.array(office).length(1)}).strict();
const schema=z.object({
    schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-26'),
    scope:z.literal('public institution-issued admission office references only; not admissions status or personalised contact advice'),
    rows:z.array(row).length(15),
}).strict();
const sameHost=(host:string,domain:string)=>host===domain||host.endsWith('.'+domain);
const hostname=(raw:string)=>new URL(raw).hostname.replace(/^www\./,'');
function identity(id:string){
    const matches=catalogue.filter(i=>i.sourceId===id);
    return matches.length===1?matches[0]!:null;
}
export function validateRanklessInstitutionContactEvidence(input:unknown){
    const parsed=schema.parse(input),expected=schema.parse(manifest);
    if(JSON.stringify(parsed)!==JSON.stringify(expected))throw new Error('Reviewed office contact snapshot differs');
    const seen=new Set<string>();
    for(const r of parsed.rows){
        const id=identity(r.sourceId);
        if(!id||id.name!==r.institutionName||seen.has(r.sourceId)||prior.has(r.sourceId))throw new Error('Unreviewed government-listed identity');
        seen.add(r.sourceId);
        const domain=hostname(id.website);
        for(const o of r.offices){
            const u=new URL(o.sourceUrl);
            // This exact historical institutional page uses a routing query, not arbitrary redirects.
            const queryAllowed=r.sourceId==='issuer-iiitdm-kurnool'&&u.hostname==='admissions.iiitk.ac.in'&&u.pathname==='/btech2025/'&&u.search==='?q=contactus';
            if(u.protocol!=='https:'||u.username||u.password||u.port||!sameHost(u.hostname,domain)||(u.search&&!queryAllowed))
                throw new Error('Unapproved institutional page');
            if(o.email) {
                const emailDomain=o.email.split('@')[1]?.toLowerCase()??'';
                // Official CUHP documents explicitly identify hpcu.ac.in as institution mail domain.
                const approvedCuhpMail=r.sourceId==='issuer-central-university-himachal-pradesh'&&emailDomain==='hpcu.ac.in';
                if(!sameHost(emailDomain,domain)&&!approvedCuhpMail)throw new Error('Unapproved role mailbox');
            }
        }
    }
    return parsed;
}
let reviewed: ReturnType<typeof validateRanklessInstitutionContactEvidence>|null=null;
try { reviewed=validateRanklessInstitutionContactEvidence(manifest); } catch { /* fail closed */ }
export const ranklessInstitutionContactReviewedOn=reviewed?.retrievedOn;
function sameWebsite(a:string|null|undefined,b:string):boolean{
    if(!a)return false;
    try{
        const x=new URL(a),y=new URL(b);
        return [x,y].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
            &&x.hostname.replace(/^www\./,'')===y.hostname.replace(/^www\./,'')
            &&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search;
    }catch{return false;}
}
type College=Parameters<typeof matchReviewedProgrammeInstitution>[0];
/** Exact rank-neutral importer provenance; never claim a NIRF ranking or infer
 * a different campus. Keep editor profile contact fields separate. */
export function getRanklessInstitutionContactEvidence(college:College):InstitutionContactEvidence[]{
    if(!reviewed||!college._id||college.status!=='published'||college.isDeleted!==false||typeof college.dataSourceNote!=='string')return [];
    const matches=reviewed.rows.filter(r=>{
        const i=identity(r.sourceId);
        if(!i||college.name!==i.name||college.cityName!==i.city||college.stateName!==i.state||!sameWebsite(college.contact?.website,i.website))return false;
        const expected='Official institution identity ('+i.sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.';
        return college.dataSourceNote===expected;
    });
    return matches.length===1?matches:[];
}
