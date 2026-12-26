import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import raw from '../../data/verified/engineering-fee-schedules-2026-27-cohort2.json';
import earlier from '../../data/verified/engineering-fee-schedules-2026-27.json';
import jo from '../../data/verified/josaa-2026-btech-programme-membership.json';
import { getVerifiedBTechMembershipCandidates } from '@/lib/josaa-btech-programme-membership';
const text=(n:number)=>z.string().min(1).max(n);
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const url=z.string().url().refine(s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;}catch{return false;}});
const sourceSchema=z.object({
    url,sha256:hash.nullable(),method:z.enum(['issuer_pdf','issuer_html','issuer_image','indexed']),section:text(200),pages:z.array(z.number().int().positive()).max(4),
}).strict();
const feeSchema=z.object({
    label:text(160),amountINR:z.number().nonnegative().max(10_000_000).refine(n=>Math.abs(n*100-Math.round(n*100))<0.0001),
    basis:text(180),category:text(180),kind:z.enum(['tuition','academic','one_time','deposit','hostel','mess','other','combined']),
}).strict();
const groupSchema=z.object({
    sourceId:text(100),josaaInstituteCode:z.string().regex(/^[1-4][0-9]{2}$/),feeScope:z.enum(['academic','specific_admission','hostel_only']),programmeScope:text(300),
    programmeCodes:z.array(z.string().regex(/^[A-Z0-9]{4}$/)).min(1).max(30),academicCycle:z.literal('2026–27'),
    source:sourceSchema,additionalSources:z.array(sourceSchema).max(3),fees:z.array(feeSchema).min(1).max(20),
    note:text(900),admissionNote:text(600),
}).strict();
const rulesSchema=z.object({
    officialLanding:z.literal('https://josaa.nic.in/information-bulletin/'),
    pdf:z.literal('https://cdnbbsr.s3waas.gov.in/s313111c20aee51aeb480ecbd988cd8cc9/uploads/2026/06/20260601632081678.pdf'),
    sha256:hash,iitPages:z.tuple([z.literal(12),z.literal(88),z.literal(89)]),nitPages:z.tuple([z.literal(12),z.literal(93),z.literal(94)]),
    restrictionUrl:z.literal('https://josaa.nic.in/restrictions-at-institutes-academic-programs-level/'),
    iitEligibility:text(700),nitEligibility:text(700),
}).strict();
const schema=z.object({schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-27'),academicCycle:z.literal('2026–27'),rules:rulesSchema,institutions:z.array(groupSchema).length(20)}).strict();
const digest='889ab59a3692c8a533de318fcc917cd015ffbd0f04e7a68baebdecafb13b4440';
const excluded=new Set([...earlier.institutions.map(g=>g.sourceId),'IR-E-U-0456','IR-E-I-1074','IR-E-U-0306','IR-E-I-1075','IR-E-U-0467','IR-G-C-45375']);
const indexedIds=new Set(['IR-E-U-0946','issuer-nit-arunachal-pradesh','IR-E-U-0025']);
const host=(s:string)=>new URL(s).hostname.replace(/^www\./,'');
export function validateEngineeringFeeCohort2(value:unknown){
    const parsed=schema.parse(value);
    if(createHash('sha256').update(JSON.stringify(parsed)).digest('hex')!==digest)throw new Error('Reviewed engineering cohort 2 snapshot differs');
    const byId=new Map(jo.institutions.map(g=>[g.identity.sourceId,g]));
    const seen=new Set<string>();let facts=0,sources=0,programmeLinks=0,indexed=0;
    for(const g of parsed.institutions){
        const p=byId.get(g.sourceId);
        if(!p||excluded.has(g.sourceId)||seen.has(g.sourceId)||g.josaaInstituteCode!==p.josaaInstituteCode||
            !g.programmeCodes.every(c=>p.programmes.some(row=>row.programmeCode===c))||
            new Set(g.programmeCodes).size!==g.programmeCodes.length)throw new Error('Unreviewed cohort 2 identity or programme scope');
        seen.add(g.sourceId);
        for(const s of [g.source,...g.additionalSources]){
            const official=host(p.identity.officialWebsite),source=host(s.url);
            if(!(official===source||source.endsWith('.'+official)))throw new Error('Unapproved cohort 2 issuer host');
            if(s.method==='indexed'){
                if(!indexedIds.has(g.sourceId)||s.sha256!==null)throw new Error('Unexpected indexed source');
                indexed++;
            }else if(s.sha256===null||(s.method==='issuer_pdf')!==(s.pages.length>0))throw new Error('Missing reviewed source fingerprint');
            if(new Set(s.pages).size!==s.pages.length)throw new Error('Duplicate PDF source page');
            sources++;
        }
        const keys=new Set<string>();
        for(const f of g.fees){
            const key=JSON.stringify([f.label,f.category,f.basis]);
            if(keys.has(key)||(f.amountINR===0&&f.kind!=='tuition')||
                (g.feeScope==='hostel_only'&&f.kind!=='hostel'))throw new Error('Invalid cohort 2 fee fact');
            facts++;keys.add(key);
        }
        programmeLinks+=g.programmeCodes.length;
    }
    if(facts!==148||sources!==22||programmeLinks!==156||indexed!==4||
        parsed.institutions.filter(g=>g.feeScope==='hostel_only').length!==1||
        parsed.institutions.filter(g=>g.feeScope==='specific_admission').length!==1)throw new Error('Reviewed cohort 2 counts differ');
    return parsed;
}
const reviewed=validateEngineeringFeeCohort2(raw);
export const ENGINEERING_FEE_COHORT2_REVIEWED_ON=reviewed.retrievedOn;
export const ENGINEERING_JOSAA_RULES_2026=Object.freeze(reviewed.rules);
export type EngineeringFeeCohort2Group=z.infer<typeof groupSchema>;
type College={_id:unknown;name:string;cityName?:string|null;stateName?:string|null;status?:string;isDeleted?:boolean;ownership?:string|null;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
export function matchEngineeringFeeCohort2(college:College){
    if(!college._id||college.status!=='published'||college.isDeleted!==false||typeof college.dataSourceNote!=='string')return null;
    const candidates=getVerifiedBTechMembershipCandidates().filter(i=>college.name===i.name&&college.cityName===i.city&&college.stateName===i.state&&college.contact?.website===i.officialWebsite&&college.ownership===i.ownership&&college.dataSourceNote!.includes(i.exactSourceMarker));
    if(candidates.length!==1)return null;
    const g=reviewed.institutions.find(row=>row.sourceId===candidates[0].sourceId);
    const p=jo.institutions.find(row=>row.identity.sourceId===candidates[0].sourceId);
    if(!g||!p)return null;
    return {schedule:structuredClone(g),programmes:p.programmes.filter(r=>g.programmeCodes.includes(r.programmeCode)).map(r=>({...r})),admissionRoute:p.admissionRoute,
        eligibility:g.josaaInstituteCode.startsWith('1')?reviewed.rules.iitEligibility:reviewed.rules.nitEligibility,
        eligibilityPages:g.josaaInstituteCode.startsWith('1')?reviewed.rules.iitPages:reviewed.rules.nitPages};
}
