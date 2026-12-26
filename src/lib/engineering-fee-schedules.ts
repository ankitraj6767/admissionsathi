import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import raw from '../../data/verified/engineering-fee-schedules-2026-27.json';
import jo from '../../data/verified/josaa-2026-btech-programme-membership.json';
import { getVerifiedBTechMembershipCandidates } from '@/lib/josaa-btech-programme-membership';

const text=(max:number)=>z.string().min(1).max(max);
const url=z.string().url().refine(s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;}catch{return false;}});
const sourceSchema=z.object({
    url,sha256:z.string().regex(/^[a-f0-9]{64}$/).nullable(),method:z.enum(['issuer_profile','issuer_pdf','issuer_html','indexed_pdf']),
    section:text(180),pdfPage:z.number().int().positive().optional(),
}).strict();
const feeSchema=z.object({
    label:text(140),amountINR:z.number().int().nonnegative().max(10_000_000),basis:text(180),category:text(180),
    kind:z.enum(['tuition','academic','one_time','deposit','hostel','mess','other','combined']),
}).strict();
const scheduleSchema=z.object({
    sourceId:text(100),josaaInstituteCode:z.string().regex(/^[1-4][0-9]{2}$/),programmeScope:text(240),
    academicCycle:z.literal('2026–27'),source:sourceSchema,additionalSources:z.array(sourceSchema).max(3),
    fees:z.array(feeSchema).min(1).max(20),note:text(900),
}).strict();
const schema=z.object({
    schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-27'),purpose:text(220),
    institutions:z.array(scheduleSchema).length(20),
}).strict();
const digest='185e1bdcac58308ab2913b90f834a6552db320bb3a1c564c1289e30101cb75a5';
const priorFeeGroups=new Set(['IR-E-U-0456','IR-E-I-1074','IR-E-U-0306','IR-E-I-1075','IR-E-U-0467','IR-G-C-45375']);
function sourceHost(s:string) { return new URL(s).hostname.replace(/^www\./,''); }
export function validateEngineeringFeeSchedules(value:unknown){
    const parsed=schema.parse(value);
    if(createHash('sha256').update(JSON.stringify(parsed)).digest('hex')!==digest)throw new Error('Reviewed engineering fee snapshot differs');
    const byId=new Map(jo.institutions.map(g=>[g.identity.sourceId,g]));
    const seen=new Set<string>();let facts=0,sources=0;
    for(const g of parsed.institutions){
        const p=byId.get(g.sourceId);
        if(!p||seen.has(g.sourceId)||priorFeeGroups.has(g.sourceId)||g.josaaInstituteCode!==p.josaaInstituteCode||
            !g.programmeScope.includes('B.Tech'))throw new Error('Unexpected engineering fee identity/scope');
        seen.add(g.sourceId);
        for(const s of [g.source,...g.additionalSources]){
            if(s.method==='issuer_profile'){
                if(s.url!==p.sourceUrl||s.sha256!==p.sourceSha256||s.pdfPage!==undefined)throw new Error('Unreviewed JoSAA fee profile evidence');
            }else {
                const officialHost=sourceHost(p.identity.officialWebsite), host=sourceHost(s.url);
                if(!(host===officialHost||host.endsWith('.'+officialHost)||
                    (officialHost.startsWith('web.')&&host.endsWith('.'+officialHost.slice(4)))||
                    (officialHost==='iitjammu.ac.in'&&host==='w.iitjammu.ac.in')))throw new Error('Unapproved institute fee domain');
                if(s.method==='indexed_pdf'){
                    if(g.sourceId!=='IR-E-U-0092'||s.sha256!==null||s.pdfPage!==2)throw new Error('Unexpected indexed source exception');
                }else if(s.sha256===null||(s.method==='issuer_pdf')!==(s.pdfPage!==undefined))throw new Error('Fee source fingerprint/page missing');
            }
            sources++;
        }
        const keys=new Set<string>();
        for(const f of g.fees){
            const key=JSON.stringify([f.label,f.category,f.basis]);
            if(keys.has(key)||(f.amountINR===0&&f.kind!=='tuition'))throw new Error('Duplicate or unexpected zero engineering fee fact');
            keys.add(key);facts++;
        }
    }
    if(facts!==152||sources!==23)throw new Error('Reviewed engineering fee count mismatch');
    return parsed;
}
const reviewed=validateEngineeringFeeSchedules(raw);
export const ENGINEERING_FEE_REVIEWED_ON=reviewed.retrievedOn;
export type EngineeringFeeSchedule=z.infer<typeof scheduleSchema>;
type College={_id:unknown;name:string;cityName?:string|null;stateName?:string|null;status?:string;isDeleted?:boolean;ownership?:string|null;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
export function matchEngineeringFeeSchedule(college:College):EngineeringFeeSchedule|null{
    if(!college._id||college.status!=='published'||college.isDeleted!==false||typeof college.dataSourceNote!=='string')return null;
    const candidates=getVerifiedBTechMembershipCandidates().filter(i=>college.name===i.name&&college.cityName===i.city&&college.stateName===i.state&&college.contact?.website===i.officialWebsite&&college.ownership===i.ownership&&college.dataSourceNote!.includes(i.exactSourceMarker));
    if(candidates.length!==1)return null;
    const schedule=reviewed.institutions.find(g=>g.sourceId===candidates[0].sourceId);
    return schedule?structuredClone(schedule):null;
}
