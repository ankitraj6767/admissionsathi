import 'server-only';
import { matchesReviewedInstitutionIdentity, rankedSourceMarker } from './reviewed-institution-identity';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import raw from '../../data/verified/design-agriculture-programme-evidence-2026-27.json';
import r1 from '../../data/verified/nirf-2025-cohort.json';
import r2 from '../../data/verified/nirf-2025-cohort-2.json';
import r3 from '../../data/verified/nirf-2025-cohort-3.json';
import r4 from '../../data/verified/nirf-2025-cohort-4.json';
import r5 from '../../data/verified/nirf-2025-cohort-5.json';
const text=(n:number)=>z.string().min(1).max(n);
const url=z.string().url().refine(s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;}catch{return false;}});
const src=z.object({url,sha256:z.string().regex(/^[a-f0-9]{64}$/),method:z.enum(['pdf','html']),pages:z.array(z.number().int().positive()).max(4)}).strict();
const programme=z.object({title:text(200),unit:text(150),duration:text(160).nullable(),admissionCycle:z.enum(['2026–27','Official course catalogue (not batch-specific)']),
    route:text(500),eligibility:text(850),admissionSources:z.array(src).min(1).max(3),curriculum:text(650).nullable(),curriculumSources:z.array(src).max(3),
    reportedIntake:z.number().int().positive().max(500).nullable(),note:text(800).nullable()}).strict();
const fee=z.object({label:text(140),amountINR:z.number().int().positive().max(10_000_000),basis:text(300)}).strict();
const schedule=z.object({name:text(180),scope:z.array(text(220)).min(1).max(7),cycle:z.literal('2026–27'),source:src,
    fees:z.array(fee).min(1).max(15),note:text(1100)}).strict();
const identity=z.object({sourceId:text(90),name:text(250),city:text(100),state:text(100),ownership:text(50),website:url,rankingSource:url}).strict();
const schema=z.object({schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-27'),institutions:z.array(z.object({
    programmes:z.array(programme).min(1).max(30),schedules:z.array(schedule).max(8),identity}).strict()).length(5)}).strict();
const pinned='7dbf048e8a4a6eb804745d56b95f366bcfad4813740201bb2cc1616ba58b6e1f';
const expected:Record<string,number>={'IR-G-U-0360':9,'IR-G-U-0048':8,'IR-G-U-0554':6,'IR-A-U-0626':8,'IR-A-U-0127':3};
const host=(s:string)=>new URL(s).hostname.replace(/^www\./,'');
export function validateDesignAgricultureEvidence(input:unknown){
    const m=schema.parse(input);
    if(createHash('sha256').update(JSON.stringify(m)).digest('hex')!==pinned)throw new Error('Reviewed design and agriculture snapshot differs');
    const known=[...r1.institutions,...r2.institutions,...r3.institutions,...r4.institutions,...r5.institutions];
    const ids=new Set<string>(),sources=new Map<string,string>();let programmes=0,schedules=0,facts=0;
    for(const g of m.institutions){
        const i=g.identity,matches=known.filter(r=>r.sourceId===i.sourceId);
        if(ids.has(i.sourceId)||matches.length!==1||!['Architecture and Planning','Agriculture and Allied Sectors'].includes(matches[0].category)||g.programmes.length!==expected[i.sourceId]||
            Object.entries(i).some(([k,v])=>matches[0][k as keyof typeof matches[0]]!==v))throw new Error('Unreviewed exact design/agriculture institution');
        ids.add(i.sourceId);
        function checkSource(s:z.infer<typeof src>){
            const base=host(i.website),actual=host(s.url);
            const reviewedSpaAlias=i.sourceId==='IR-A-U-0626'&&s.url==='https://www.spab.ac.in/Admission2026/SPA_Bhopal_Information_Brochure_JAAP_PG_26.pdf';
            if(!(actual===base||actual.endsWith('.'+base)||reviewedSpaAlias)||(s.method==='pdf')!==(s.pages.length>0)||
                new Set(s.pages).size!==s.pages.length||(sources.has(s.url)&&sources.get(s.url)!==s.sha256))throw new Error('Unreviewed issuer or source page');
            sources.set(s.url,s.sha256);
        }
        const titleKeys=new Set<string>();
        for(const p of g.programmes){
            const key=p.title+':'+p.unit;
            if(titleKeys.has(key)||!!p.curriculum!==!!p.curriculumSources.length||
                (p.admissionCycle!=='2026–27'&&p.reportedIntake!==null))throw new Error('Duplicate or unscoped programme source');
            titleKeys.add(key);programmes++;
            [...p.admissionSources,...p.curriculumSources].forEach(checkSource);
        }
        const names=new Set<string>();
        for(const s of g.schedules){
            if(names.has(s.name)||new Set(s.scope).size!==s.scope.length||new Set(s.fees.map(f=>f.label+':'+f.basis)).size!==s.fees.length)throw new Error('Duplicate fee source scope');
            names.add(s.name);checkSource(s.source);schedules++;facts+=s.fees.length;
        }
        if(i.sourceId==='IR-A-U-0626'&&g.schedules.length)throw new Error('Selected SPA Bhopal brochure has no verified fee schedule');
    }
    if(programmes!==34||schedules!==8||facts!==33||sources.size!==8)throw new Error('Reviewed design/agriculture source counts differ');
    return m;
}
const reviewed=validateDesignAgricultureEvidence(raw);
export type DesignAgricultureSource=z.infer<typeof src>;
export const DESIGN_AGRICULTURE_REVIEWED_ON=reviewed.retrievedOn;
type College={_id:unknown;name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;
    contact?:{website?:string|null}|null;dataSourceNote?:string|null};
export function matchDesignAgricultureEvidence(college:College){
    if(!college._id||college.status!=='published'||college.isDeleted!==false||typeof college.dataSourceNote!=='string')return null;
    const matches=reviewed.institutions.filter(({identity:i})=>matchesReviewedInstitutionIdentity(college,i,rankedSourceMarker(i.sourceId,i.rankingSource)));
    return matches.length===1?structuredClone(matches[0]):null;
}
