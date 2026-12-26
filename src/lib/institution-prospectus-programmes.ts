import 'server-only';
import { matchesReviewedInstitutionIdentity } from './reviewed-institution-identity';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import raw from '../../data/verified/institution-prospectus-programmes-2026-27.json';
import firstRanked from '../../data/verified/nirf-2025-cohort.json';
import fifthRanked from '../../data/verified/nirf-2025-cohort-5.json';
const reviewedRanked=[...firstRanked.institutions,...fifthRanked.institutions];
const digest='ef0e0f031a0d753b3fa928a963387858cb085bc8a4851de47f412ea066168bcf';
const text=(limit:number)=>z.string().trim().min(1).max(limit);
const href=z.string().url().refine(value=>{try{
    const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;
}catch{return false;}});
const feeSchema=z.object({
    label:text(180),amountINR:z.number().int().positive().max(10_000_000),basis:text(250),
    kind:z.enum(['quoted','installment','stated_total','component','additional']),note:text(400).optional(),
}).strict();
const rowSchema=z.object({
    title:text(180),code:text(40).nullable(),
    level:z.enum(['Undergraduate','Postgraduate','Postgraduate diploma','Diploma','Certificate']),
    modes:z.array(z.enum(['ODL','Online'])).min(1).max(2),
    durationLabel:text(300),eligibility:text(1100),admissionMethod:text(600),
    pdfPages:z.array(z.number().int().positive()).min(1).max(8),
    fees:z.array(feeSchema).min(1).max(8),
    medium:text(140).optional(),examPattern:text(100).optional(),programmeUrl:href.optional(),
    modeEvidenceUrl:href.optional(),note:text(500).optional(),
}).strict();
const identitySchema=z.object({
    sourceId:text(80),name:text(220),city:text(120),state:text(120),website:href,exactSourceMarker:text(400),
}).strict();
const groupSchema=z.object({
    identity:identitySchema,academicCycle:text(100),sourceScope:text(280),prospectusUrl:href,
    prospectusSha256:z.string().regex(/^[a-f0-9]{64}$/),admissionsUrl:href,
    admissionNotice:z.object({label:text(240),url:href,milestones:z.array(z.object({label:text(160),date:z.string().date()}).strict()).max(7),note:text(500)}).strict(),
    feeNote:text(1000),programmes:z.array(rowSchema).min(1).max(40),
}).strict();
const schema=z.object({
    schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-27'),
    scope:text(300),institutions:z.array(groupSchema).length(4),
}).strict();
export type InstitutionProspectusProgramme=z.infer<typeof rowSchema>;
export type InstitutionProspectusGroup=z.infer<typeof groupSchema>;
const expected={
    'issuer-ignou-new-delhi':{count:29,domain:'ignou.ac.in',maxPage:490,
        admission:'https://ignouadmission.samarth.edu.in/'},
    'IR-O-U-0108':{count:22,domain:'jmi.ac.in',maxPage:62,
        admission:'https://admission.jmi.ac.in/'},
    'IR-O-U-0056':{count:6,domain:'tezu.ernet.in',maxPage:48,
        admission:'https://www2.tezu.ernet.in/cdoe/admission/'},
    'IR-O-U-0120':{count:9,domain:'du.ac.in',maxPage:192,
        admission:'https://www.sol.du.ac.in/'},
} as const;
function allowedHost(raw:string,domain:string){
    const u=new URL(raw);
    return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&
        (u.hostname===domain||u.hostname.endsWith('.'+domain));
}
/** Read-only dated source cohort, not an invitation to create CollegeCourse rows. */
export function validateInstitutionProspectus(value:unknown) {
    const parsed=schema.parse(value);
    if(createHash('sha256').update(JSON.stringify(parsed)).digest('hex')!==digest)throw new Error('Reviewed institution prospectus snapshot differs');
    const seen=new Set<string>();
    for(const group of parsed.institutions){
        const id=group.identity, cfg=expected[id.sourceId as keyof typeof expected];
        if(!cfg||seen.has(id.sourceId)||group.programmes.length!==cfg.count||
            !allowedHost(id.website,cfg.domain)||!allowedHost(group.prospectusUrl,cfg.domain)||
            !allowedHost(group.admissionNotice.url,cfg.domain)||group.admissionsUrl!==cfg.admission)throw new Error('Unexpected institution prospectus source');
        seen.add(id.sourceId);
        if(id.sourceId==='issuer-ignou-new-delhi'){
            if(id.name!=='Indira Gandhi National Open University'||id.city!=='New Delhi'||id.state!=='Delhi'||
                id.website!=='https://www.ignou.ac.in/'||id.exactSourceMarker!==
                'Official institution identity (issuer-ignou-new-delhi): https://www.education.gov.in/sites/upload_files/mhrd/files/document-reports/MoE_AR_En.pdf#page=236. Campus: https://www.ignou.ac.in/contactUs?nav=9.')throw new Error('Unreviewed IGNOU canonical identity');
        }else{
            const matches=reviewedRanked.filter(r=>r.sourceId===id.sourceId);
            if(matches.length!==1)throw new Error('Ranked identity is missing or duplicated');
            const canonical=matches[0];
            if(id.name!==canonical.name||id.city!==canonical.city||id.state!==canonical.state||
                id.website!==canonical.website||id.exactSourceMarker!=='('+canonical.sourceId+'): '+canonical.rankingSource+'.')
                throw new Error('Ranked prospectus canonical identity mismatch');
        }
        const programmeKeys=new Set<string>();
        for(const r of group.programmes){
            const key=JSON.stringify([r.title,r.code,r.level,[...r.modes].sort()]);
            if(programmeKeys.has(key)||new Set(r.modes).size!==r.modes.length||new Set(r.pdfPages).size!==r.pdfPages.length||
                r.pdfPages.some(p=>p>cfg.maxPage)||[r.programmeUrl,r.modeEvidenceUrl].some(u=>u&&!allowedHost(u,cfg.domain)))throw new Error('Duplicate programme or unapproved source evidence');
            programmeKeys.add(key);
        }
    }
    return parsed;
}
const reviewed=validateInstitutionProspectus(raw);
export const institutionProspectusReviewedOn=reviewed.retrievedOn;
export const institutionProspectusGroups=reviewed.institutions;
export const INSTITUTION_PROSPECTUS_ROUTE='/official-distance-programme-prospectus';
type CollegeIdentity={
    _id:unknown;name:string;cityName?:string|null;stateName?:string|null;status?:string;isDeleted?:boolean;ownership?:string|null;
    contact?:{website?:string|null}|null;dataSourceNote?:string|null;
};
/** Exact published canonical profile fingerprint; no name-only/fuzzy association. */
export function matchInstitutionProspectus(college:CollegeIdentity):InstitutionProspectusGroup|null{
    if(!college._id||college.status!=='published'||college.isDeleted!==false||typeof college.dataSourceNote!=='string')return null;
    const matches=reviewed.institutions.filter(({identity:i})=>{
        const ownership=i.sourceId==='issuer-ignou-new-delhi'?'Government':reviewedRanked.find(r=>r.sourceId===i.sourceId)?.ownership;
        return !!ownership&&matchesReviewedInstitutionIdentity(college,{...i,ownership},i.exactSourceMarker);
    });
    return matches.length===1?matches[0]:null;
}
export function programmeProspectusKey(row:InstitutionProspectusProgramme){
    return JSON.stringify([row.title,row.code,row.level,[...row.modes].sort()]);
}
