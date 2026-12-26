import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import raw from '../../data/verified/management-programme-evidence-2026-29.json';
import n1 from '../../data/verified/nirf-2025-cohort.json';
import n2 from '../../data/verified/nirf-2025-cohort-2.json';
import n3 from '../../data/verified/nirf-2025-cohort-3.json';
import n4 from '../../data/verified/nirf-2025-cohort-4.json';
import n5 from '../../data/verified/nirf-2025-cohort-5.json';
const text=(max:number)=>z.string().min(1).max(max);
const url=z.string().url().refine(s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;}catch{return false;}});
const sourceSchema=z.object({url,sha256:z.string().regex(/^[a-f0-9]{64}$/).nullable(),method:z.enum(['html','pdf','indexed']),pages:z.array(z.number().int().positive()).max(3)}).strict();
const feeSchema=z.object({label:text(160),amountINR:z.number().int().positive().max(10_000_000),basis:text(250)}).strict();
const cycle=z.enum(['2026–28','2027–29']);
const programmeSchema=z.object({title:text(180),duration:z.literal('2 years'),mode:z.enum(['Full-time residential','Full-time; residential status not asserted from selected source']),
    admissionCycle:cycle,route:text(500),eligibilityNote:text(650),admissionSources:z.array(sourceSchema).min(1).max(2),
    curriculumNote:text(650),curriculumSources:z.array(sourceSchema).min(1).max(2),feeCycle:cycle.nullable(),feeSource:sourceSchema.nullable(),
    fees:z.array(feeSchema).max(12),feeNote:text(650).nullable()}).strict();
const identitySchema=z.object({sourceId:text(80),name:text(250),city:text(100),state:text(100),website:url,ownership:text(50),rankingSource:url}).strict();
const schema=z.object({schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-27'),
    institutions:z.array(z.object({programmes:z.array(programmeSchema).min(1).max(3),identity:identitySchema}).strict()).length(10)}).strict();
const digest='ba2b3c33d43327cec7f3fbe273f99a0743ad5de0c8ed4da2b3cd103fe41b1174';
const host=(s:string)=>new URL(s).hostname.replace(/^www\./,'');
const indexedHost=new Set(['iimtrichy.ac.in','iimj.ac.in']);
export function validateManagementProgrammeEvidence(value:unknown){
    const m=schema.parse(value);
    if(createHash('sha256').update(JSON.stringify(m)).digest('hex')!==digest)throw new Error('Reviewed management programme snapshot differs');
    const known=[...n1.institutions,...n2.institutions,...n3.institutions,...n4.institutions,...n5.institutions];
    const ids=new Set<string>(),sourceUrls=new Set<string>();let programmes=0,facts=0;
    for(const group of m.institutions){
        const i=group.identity,match=known.filter(k=>k.sourceId===i.sourceId);
        if(ids.has(i.sourceId)||match.length!==1||match[0].category!=='Management'||
            Object.entries(i).some(([k,v])=>match[0][k as keyof typeof match[0]]!==v))throw new Error('Unreviewed management profile identity');
        ids.add(i.sourceId);
        const titles=new Set<string>();
        for(const p of group.programmes){
            if(titles.has(p.title)||!!p.fees.length!==!!p.feeSource||!!p.fees.length!==!!p.feeNote||!!p.fees.length!==!!p.feeCycle||
                (p.feeCycle!==null&&p.feeCycle!=='2026–28'))throw new Error('Invalid management fee or title scope');
            titles.add(p.title);programmes++;facts+=p.fees.length;
            for(const s of [...p.admissionSources,...p.curriculumSources,...(p.feeSource?[p.feeSource]:[])]){
                const base=host(i.website),actual=host(s.url);
                if(!(actual===base||actual.endsWith('.'+base))||
                    (s.method==='indexed'?(s.sha256!==null||!indexedHost.has(actual)):(s.sha256===null))||
                    (s.method==='pdf')!==(s.pages.length>0)||new Set(s.pages).size!==s.pages.length)throw new Error('Unverified management issuer source');
                sourceUrls.add(s.url);
            }
            const feeKeys=p.fees.map(f=>f.label+':'+f.basis);
            if(new Set(feeKeys).size!==feeKeys.length)throw new Error('Duplicate management fee fact');
        }
    }
    if(programmes!==19||facts!==95||sourceUrls.size!==42)throw new Error('Reviewed management evidence counts differ');
    return m;
}
const reviewed=validateManagementProgrammeEvidence(raw);
export type ManagementProgramme=z.infer<typeof programmeSchema>;
export const MANAGEMENT_PROGRAMME_REVIEWED_ON=reviewed.retrievedOn;
type College={_id:unknown;name:string;cityName?:string|null;stateName?:string|null;status?:string;isDeleted?:boolean;ownership?:string|null;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
export function matchManagementProgrammeEvidence(college:College){
    if(!college._id||college.status!=='published'||college.isDeleted!==false||typeof college.dataSourceNote!=='string')return null;
    const g=reviewed.institutions.filter(({identity:i})=>college.name===i.name&&college.cityName===i.city&&college.stateName===i.state&&
        college.contact?.website===i.website&&college.ownership===i.ownership&&college.dataSourceNote!.includes('('+i.sourceId+'): '+i.rankingSource+'.'));
    return g.length===1?structuredClone(g[0]):null;
}
