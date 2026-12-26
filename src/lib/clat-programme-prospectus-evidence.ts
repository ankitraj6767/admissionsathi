import 'server-only';
import { matchesReviewedInstitutionIdentity, rankedSourceMarker } from './reviewed-institution-identity';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import raw from '../../data/verified/clat-2027-programme-prospectus-evidence.json';
import ranked2 from '../../data/verified/nirf-2025-cohort-2.json';
import ranked4 from '../../data/verified/nirf-2025-cohort-4.json';
import ranked5 from '../../data/verified/nirf-2025-cohort-5.json';
const base='https://consortiumofnlus.ac.in/clat-2027/';
const text=(max:number)=>z.string().min(1).max(max);
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const schema=z.object({
    schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-27'),admissionCycle:z.literal('2027–28'),
    sourceDirectory:z.literal(base+'participating_universities.html'),
    eligibilitySources:z.array(z.object({url:z.enum([base+'ug-eligibility.html',base+'pg-eligibility.html']),sha256:hash}).strict()).length(2),
    institutions:z.array(z.object({
        identity:z.object({sourceId:text(80),name:text(220),city:text(120),state:text(120),website:z.string().url(),rankingSource:z.string().url()}).strict(),
        brochure:z.string().url(),sha256:hash,feeCycle:z.enum(['2027–28','2026–27']),note:text(600),
        programmes:z.array(z.object({
            title:text(180),level:z.enum(['UG','PG']),pages:z.array(z.number().int().positive()).min(1).max(5),
            fees:z.array(z.object({label:text(140),amountINR:z.number().int().positive().max(10_000_000),basis:text(200)}).strict()).min(1).max(5),
            eligibility:text(600),duration:text(120),note:z.string().max(600),
        }).strict()).min(1).max(8),
    }).strict()).length(8),
}).strict();
const pinned = {
    'IR-L-U-0134':['GNLU',9,6],
    'IR-L-U-0285':['NLIU',13,3],
    'IR-L-U-0511':['RMLNLU',7,2],
    'IR-L-U-0063':['CNLU',35,2],
    'IR-L-U-0358':['NLUO',25,3],
    'IR-L-U-0600':['NUSRL',16,3],
    'IR-L-U-0677':['NLUJA',18,2],
    'IR-L-U-1035':['HPNLU',14,3],
} as const;
const digest='e32dc95cc3f55a2bfe1223bbbfe98e5858d3e8352779de05f0081dd77ae3db3b';
export function validateClatProgrammeProspectus(value:unknown){
    const parsed=schema.parse(value);
    if(createHash('sha256').update(JSON.stringify(parsed)).digest('hex')!==digest)throw new Error('Reviewed CLAT programme snapshot differs');
    const ranked=[...ranked2.institutions,...ranked4.institutions,...ranked5.institutions];
    const seen=new Set<string>();
    for(const g of parsed.institutions){
        const id=g.identity, p=pinned[id.sourceId as keyof typeof pinned];
        const match=ranked.filter(r=>r.sourceId===id.sourceId);
        if(!p||seen.has(id.sourceId)||match.length!==1||g.programmes.length!==p[2]||
            g.brochure!==base+'nlus/brochure/'+p[0]+'.pdf'||
            Object.entries(id).some(([key,value])=>match[0][key as keyof typeof match[0]]!==value)||
            (g.feeCycle==='2026–27')!==(id.sourceId==='IR-L-U-0677'))throw new Error('Unexpected CLAT canonical identity or source');
        seen.add(id.sourceId);
        const names=new Set<string>();
        for(const r of g.programmes){
            if(names.has(r.title)||r.pages.some(page=>page>p[1])||new Set(r.pages).size!==r.pages.length)throw new Error('Invalid reviewed CLAT programme');
            names.add(r.title);
        }
    }
    return parsed;
}
export const clatProgrammeProspectus=validateClatProgrammeProspectus(raw);
export type ClatProgrammeGroup=(typeof clatProgrammeProspectus.institutions)[number];
type CollegeIdentity={_id:unknown;name:string;cityName?:string|null;stateName?:string|null;status?:string;isDeleted?:boolean;ownership?:string|null;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
export function matchClatProgrammeProspectus(college:CollegeIdentity):ClatProgrammeGroup|null {
    if(!college._id||college.status!=='published'||college.isDeleted!==false||typeof college.dataSourceNote!=='string')return null;
    const matches=clatProgrammeProspectus.institutions.filter(({identity:i})=>{
        const canonical=[...ranked2.institutions,...ranked4.institutions,...ranked5.institutions].find(r=>r.sourceId===i.sourceId);
        return !!canonical&&matchesReviewedInstitutionIdentity(college,{...i,ownership:canonical.ownership},rankedSourceMarker(i.sourceId,i.rankingSource));
    });
    return matches.length===1?matches[0]:null;
}
