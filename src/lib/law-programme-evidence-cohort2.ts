import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import raw from '../../data/verified/law-programme-evidence-cohort2-2025-28.json';
import first from '../../data/verified/clat-2027-programme-prospectus-evidence.json';
import r1 from '../../data/verified/nirf-2025-cohort.json';
import r2 from '../../data/verified/nirf-2025-cohort-2.json';
import r3 from '../../data/verified/nirf-2025-cohort-3.json';
import r4 from '../../data/verified/nirf-2025-cohort-4.json';
import r5 from '../../data/verified/nirf-2025-cohort-5.json';
const text=(max:number)=>z.string().min(1).max(max);
const url=z.string().url().refine(s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;}catch{return false;}});
const sourceSchema=z.object({url,sha256:z.string().regex(/^[a-f0-9]{64}$/).nullable(),method:z.enum(['html','pdf','indexed']),pages:z.array(z.number().int().positive()).max(4)}).strict();
const feeSchema=z.object({label:text(140),amountINR:z.number().int().positive().max(10_000_000),basis:text(250)}).strict();
const pSchema=z.object({title:text(180),duration:text(70),admissionCycle:z.enum(['2025–26','2026–27','2027–28']),route:text(550),eligibilityNote:text(700),
    admissionSources:z.array(sourceSchema).min(1).max(2),curriculumCycle:text(100),curriculumNote:text(650),curriculumSources:z.array(sourceSchema).min(1).max(2),
    feeCycle:text(100).nullable(),feeSource:sourceSchema.nullable(),fees:z.array(feeSchema).max(15),feeNote:text(650).nullable()}).strict();
const identity=z.object({sourceId:text(90),name:text(250),city:text(100),state:text(100),ownership:text(50),website:url,rankingSource:url}).strict();
const schema=z.object({schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-27'),
    institutions:z.array(z.object({programmes:z.array(pSchema).min(2).max(4),identity}).strict()).length(6)}).strict();
const pinned='e5e3be4934ff07f8e7a31df8947a0d3a0cd1a8df4805aeb885f3e4a745fd208c';
const clat='https://consortiumofnlus.ac.in/clat-2027/';
const brochures:Record<string,string>={'IR-L-U-0238':'NLSIU','IR-L-N-18':'NALSAR','IR-L-U-0585':'WBNUJS','IR-L-U-0880':'MNLUN'};
const host=(s:string)=>new URL(s).hostname.replace(/^www\./,'');
export function validateLawProgrammeCohort2(input:unknown){
    const m=schema.parse(input);
    if(createHash('sha256').update(JSON.stringify(m)).digest('hex')!==pinned)throw new Error('Reviewed law cohort 2 differs');
    const known=[...r1.institutions,...r2.institutions,...r3.institutions,...r4.institutions,...r5.institutions];
    const oldIds=new Set(first.institutions.map(g=>g.identity.sourceId)),ids=new Set<string>(),sources=new Set<string>();let facts=0,programmes=0,indexed=0;
    for(const g of m.institutions){
        const i=g.identity,match=known.filter(r=>r.sourceId===i.sourceId);
        if(oldIds.has(i.sourceId)||ids.has(i.sourceId)||match.length!==1||match[0].category!=='Law'||
            Object.entries(i).some(([k,v])=>match[0][k as keyof typeof match[0]]!==v))throw new Error('Unreviewed law source profile');
        ids.add(i.sourceId);
        const titles=new Set<string>();
        for(const p of g.programmes){
            if(titles.has(p.title)||!!p.fees.length!==!!p.feeCycle||!!p.fees.length!==!!p.feeSource||!!p.fees.length!==!!p.feeNote)throw new Error('Unexpected programme fee scope');
            titles.add(p.title);programmes++;facts+=p.fees.length;
            const keys=p.fees.map(f=>f.label+':'+f.basis);if(new Set(keys).size!==keys.length)throw new Error('Duplicate scope fee fact');
            for(const s of [...p.admissionSources,...p.curriculumSources,...(p.feeSource?[p.feeSource]:[])]){
                const base=host(i.website),actual=host(s.url);
                const eligibility=first.eligibilitySources.find(r=>r.url===s.url&&r.sha256===s.sha256);
                const brochure=brochures[i.sourceId]&&s.url===clat+'nlus/brochure/'+brochures[i.sourceId]+'.pdf';
                if(!(actual===base||actual.endsWith('.'+base)||eligibility||brochure)||
                    (s.method==='indexed'?(s.sha256!==null||actual!=='symlaw.ac.in'):s.sha256===null)||
                    (s.method==='pdf')!==(s.pages.length>0)||new Set(s.pages).size!==s.pages.length)throw new Error('Unverified law source URL or hash');
                if(!sources.has(s.url)&&s.method==='indexed')indexed++;
                sources.add(s.url);
            }
        }
    }
    if(programmes!==19||facts!==84||sources.size!==22||indexed!==6)throw new Error('Reviewed law counts differ');
    return m;
}
const reviewed=validateLawProgrammeCohort2(raw);
export const LAW_PROGRAMME_COHORT2_REVIEWED_ON=reviewed.retrievedOn;
export type LawProgrammeCohort2=z.infer<typeof pSchema>;
type College={_id:unknown;name:string;cityName?:string|null;stateName?:string|null;status?:string;isDeleted?:boolean;ownership?:string|null;
    contact?:{website?:string|null}|null;dataSourceNote?:string|null};
export function matchLawProgrammeCohort2(college:College){
    if(!college._id||college.status!=='published'||college.isDeleted!==false||typeof college.dataSourceNote!=='string')return null;
    const m=reviewed.institutions.filter(({identity:i})=>college.name===i.name&&college.cityName===i.city&&college.stateName===i.state&&
        college.ownership===i.ownership&&college.contact?.website===i.website&&college.dataSourceNote!.includes('('+i.sourceId+'): '+i.rankingSource+'.'));
    return m.length===1?structuredClone(m[0]):null;
}
