import { z } from 'zod';
import manifest from '../../data/verified/rank-neutral-admission-notices-1.json';
import first from '../../data/verified/official-institution-identities-1.json';
import second from '../../data/verified/official-institution-identities-2.json';

const identities=[...first.institutions,...second.institutions];
const text=(max:number)=>z.string().trim().min(1).max(max);
const day=z.string().regex(/^202[67]-\d\d-\d\d$/).refine(raw=>{
    const date=new Date(raw+'T00:00:00.000Z');
    return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===raw;
});
const timing=z.discriminatedUnion('precision',[
    z.object({precision:z.literal('day'),date:day}).strict(),
    z.object({precision:z.literal('day-range'),startDate:day,endDate:day}).strict(),
    z.object({precision:z.literal('month'),month:z.string().regex(/^202[67]-(0[1-9]|1[0-2])$/)}).strict(),
]);
const milestone=z.object({label:text(180),certainty:z.enum(['published','tentative']),timing}).strict().superRefine((row,ctx)=>{
    if(row.timing.precision==='day-range'&&row.timing.endDate<row.timing.startDate)ctx.addIssue({code:'custom',message:'Reversed date range'});
    if(row.timing.precision==='month'&&row.certainty!=='tentative')ctx.addIssue({code:'custom',message:'Tentative month required'});
});
const schema=z.object({schemaVersion:z.literal(1),reviewedOn:z.literal('2026-12-26'),scope:text(200),
    rows:z.array(z.object({id:z.string().regex(/^[a-z0-9-]+$/),sourceId:z.string().regex(/^issuer-[a-z0-9-]+$/),
        institutionName:text(220),city:text(120),state:text(100),officialWebsite:z.string().url(),governmentSource:z.string().url(),
        campusScope:text(300),programme:text(200),cycle:text(100),sourceUrl:z.string().url(),relatedUrl:z.string().url().optional(),
        summary:text(500),limitation:text(600),milestones:z.array(milestone).max(5),noticeDate:day.optional(),
    }).strict()).length(12),
}).strict();
export type RankNeutralAdmissionNotice=z.infer<typeof schema>['rows'][number];
export type RankNeutralAdmissionMilestone=z.infer<typeof milestone>;
function approvedSource(raw:string,website:string){
    try {
        const url=new URL(raw),base=new URL(website).hostname.replace(/^www\./,'');
        return url.protocol==='https:'&&!url.username&&!url.password&&!url.port
            &&(url.hostname===base||url.hostname.endsWith('.'+base));
    } catch{return false;}
}
/** Static, exact source identity only. No DB row, admission status, rank, seat or eligibility inference. */
export function validateRankNeutralAdmissionNotices(input:unknown){
    const decoded=schema.parse(input),reviewed=schema.parse(manifest);
    if(JSON.stringify(decoded)!==JSON.stringify(reviewed))throw new Error('Unreviewed admission source snapshot');
    const seen=new Set<string>(),sourceIds=new Set<string>();
    for(const row of decoded.rows) {
        const matched=identities.filter(i=>i.sourceId===row.sourceId);
        const id=matched[0];
        if(!id||matched.length!==1||seen.has(row.id)||sourceIds.has(row.sourceId)||row.institutionName!==id.name||row.city!==id.city
            ||row.state!==id.state||row.officialWebsite!==id.website||row.governmentSource!==id.governmentSource)
            throw new Error('Unreviewed or duplicate institution');
        seen.add(row.id);sourceIds.add(row.sourceId);
        if(!approvedSource(row.sourceUrl,id.website)||(row.relatedUrl&&!approvedSource(row.relatedUrl,id.website))
            ||(row.noticeDate&&row.noticeDate>decoded.reviewedOn))throw new Error('Unreviewed issuer source');
    }
    if(decoded.rows.flatMap(r=>r.milestones).length!==15)throw new Error('Incomplete source dates');
    return decoded;
}
let data:ReturnType<typeof validateRankNeutralAdmissionNotices>|null=null;
try{data=validateRankNeutralAdmissionNotices(manifest);}catch{/* fail closed */}
export const rankNeutralAdmissionNotices=data?.rows??[];
export const rankNeutralAdmissionNoticesReviewedOn=data?.reviewedOn;
const dateLabel=(date:string)=>new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00.000Z'));
export function formatRankNeutralAdmissionTiming(value:RankNeutralAdmissionMilestone['timing']):string{
    if(value.precision==='month')return new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(value.month+'-01T00:00:00.000Z'));
    if(value.precision==='day-range')return dateLabel(value.startDate)+' – '+dateLabel(value.endDate);
    return dateLabel(value.date);
}
/** Date provenance label, not a live open/closed inference. */
export function rankNeutralTimingLabel(value:RankNeutralAdmissionMilestone, reviewedOn='2026-12-26'){
    if(value.certainty==='tentative')return 'Tentative in issuer notice';
    const date=value.timing.precision==='day'?value.timing.date:value.timing.precision==='day-range'?value.timing.endDate:value.timing.month;
    return date<reviewedOn?'Historical scheduled date at review':'Published schedule at review; recheck issuer';
}
const normalize=(value:string)=>value.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function filterRankNeutralAdmissionNotices(rows:readonly RankNeutralAdmissionNotice[],query:string,state:string){
    const tokens=normalize(query.slice(0,160)).split(' ').filter(Boolean);
    return rows.filter(row=>(!state||row.state===state)&&tokens.every(token=>normalize([row.institutionName,row.sourceId,row.city,row.state,row.campusScope,row.programme,row.cycle,row.summary,
        ...row.milestones.flatMap(m=>[m.label,formatRankNeutralAdmissionTiming(m.timing)])].join(' ')).includes(token)));
}
