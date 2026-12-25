import { z } from 'zod';
import manifest from '../../data/verified/nongovernment-admission-notices-1.json';
import manifest2 from '../../data/verified/nongovernment-admission-notices-2.json';
import catalogue from '../../data/verified/official-nongovernment-institution-identities-1.json';
import type { RankNeutralAdmissionNotice } from './rank-neutral-admission-notices';

const text=(n:number)=>z.string().trim().min(1).max(n);
const day=z.string().regex(/^202[67]-\d\d-\d\d$/).refine(raw=>{
    const date=new Date(raw+'T00:00:00.000Z');
    return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===raw;
});
const timing=z.discriminatedUnion('precision',[
    z.object({precision:z.literal('day'),date:day}).strict(),
    z.object({precision:z.literal('day-range'),startDate:day,endDate:day}).strict(),
]);
const milestone=z.object({label:text(180),certainty:z.enum(['published','tentative']),timing}).strict().superRefine((v,ctx)=>{
    if(v.timing.precision==='day-range'&&v.timing.endDate<v.timing.startDate)ctx.addIssue({code:'custom',message:'Reversed dates'});
});
const schema=z.object({schemaVersion:z.literal(1),reviewedOn:z.literal('2026-12-26'),scope:text(250),
    rows:z.array(z.object({id:z.string().regex(/^[a-z0-9-]+$/),sourceId:z.string().regex(/^issuer-(private|deemed)-[a-z0-9-]+$/),
        institutionName:text(220),city:text(120),state:text(120),ownership:z.enum(['Private','Deemed']),officialWebsite:z.string().url(),governmentSource:z.string().url(),
        campusScope:text(300),programme:text(220),cycle:text(140),sourceUrl:z.string().url(),relatedUrl:z.string().url().optional(),
        summary:text(500),limitation:text(600),milestones:z.array(milestone).max(5),noticeDate:day.optional(),
    }).strict()).min(1).max(19),
}).strict();
export type NongovernmentAdmissionNotice=z.infer<typeof schema>['rows'][number] & RankNeutralAdmissionNotice;
function approvedIssuer(raw:string,website:string){
    try {
        const url=new URL(raw),base=new URL(website).hostname.replace(/^www\./,'');
        return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&(url.hostname===base||url.hostname.endsWith('.'+base));
    }catch{return false;}
}
function validateSnapshot(input:unknown, pinned:unknown, expectedRows:number, expectedMilestones:number){
    const data=schema.parse(input),expected=schema.parse(pinned);
    if(data.rows.length!==expectedRows)throw new Error('Incomplete institution notice cohort');
    if(JSON.stringify(data)!==JSON.stringify(expected))throw new Error('Unreviewed admissions source snapshot');
    const sourceIds=new Set<string>(),ids=new Set<string>();
    for(const row of data.rows){
        const matches=catalogue.institutions.filter(i=>i.sourceId===row.sourceId),id=matches[0];
        if(!id||matches.length!==1||sourceIds.has(row.sourceId)||ids.has(row.id)||row.institutionName!==id.name
            ||row.city!==id.city||row.state!==id.state||row.ownership!==id.ownership||row.officialWebsite!==id.website
            ||row.governmentSource!==id.governmentSource)throw new Error('Unreviewed campus or ownership');
        sourceIds.add(row.sourceId);ids.add(row.id);
        if(!approvedIssuer(row.sourceUrl,id.website)||(row.relatedUrl&&!approvedIssuer(row.relatedUrl,id.website))
            ||(row.noticeDate&&row.noticeDate>data.reviewedOn))throw new Error('Unreviewed institution notice');
        if(new Set(row.milestones.map(m=>m.label)).size!==row.milestones.length)throw new Error('Duplicate scheduled milestone');
    }
    if(data.rows.flatMap(r=>r.milestones).length!==expectedMilestones)throw new Error('Incomplete scheduled source evidence');
    return data;
}
export function validateNongovernmentAdmissionNotices(input:unknown){
    return validateSnapshot(input,manifest,10,29);
}
export function validateNongovernmentAdmissionNoticesCohort2(input:unknown){
    const result=validateSnapshot(input,manifest2,9,8);
    const first=validateNongovernmentAdmissionNotices(manifest);
    const usedSources=new Set(first.rows.map(r=>r.sourceId)),usedIds=new Set(first.rows.map(r=>r.id));
    if(result.rows.some(r=>usedSources.has(r.sourceId)||usedIds.has(r.id)))throw new Error('Duplicate institution notice across reviewed cohorts');
    return result;
}
let reviewed:ReturnType<typeof validateNongovernmentAdmissionNotices>|null=null;
let supplemental:ReturnType<typeof validateNongovernmentAdmissionNoticesCohort2>|null=null;
try{reviewed=validateNongovernmentAdmissionNotices(manifest);}catch{/* fail closed */}
try{supplemental=validateNongovernmentAdmissionNoticesCohort2(manifest2);}catch{/* fail closed */}
export const nongovernmentAdmissionNotices:readonly NongovernmentAdmissionNotice[]=[...(reviewed?.rows??[]),...(supplemental?.rows??[])];
export const nongovernmentAdmissionNoticesReviewedOn=reviewed?.reviewedOn??supplemental?.reviewedOn;
