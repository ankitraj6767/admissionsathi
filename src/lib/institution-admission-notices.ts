import 'server-only';
import { z } from 'zod';
import manifest from '../../data/verified/institution-admission-notices-2027.json';
import p1 from '../../data/verified/programmes-1.json';
import p2 from '../../data/verified/programmes-2.json';
import p3 from '../../data/verified/programmes-3.json';
import { validateProgrammeReferences } from './programme-reference-fallback';

const domains: Record<string,string[]> = {
    'IR-L-U-0111':['nationallawuniversitydelhi.in'], 'IR-L-U-0238':['nls.ac.in'], 'IR-M-S-8890':['iima.ac.in'],
    'IR-M-S-8909':['iimk.ac.in'], 'IR-M-S-8959':['iiml.ac.in'], 'IR-M-S-8918':['iimidr.ac.in'],
    'IR-P-U-0391':['admissions.bits-pilani.ac.in'], 'IR-E-U-0013':['design.iith.ac.in'],
};
const text=(max:number)=>z.string().trim().min(1).max(max);
const date=z.string().regex(/^202[67]-\d\d-\d\d$/).refine(value=>{
    const parsed=new Date(value+'T00:00:00.000Z');
    return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value;
});
const timing=z.discriminatedUnion('precision',[
    z.object({precision:z.literal('day'),date}).strict(),
    z.object({precision:z.literal('day-time'),date,time:z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),timeZone:z.literal('not-stated')}).strict(),
    z.object({precision:z.literal('day-range'),startDate:date,endDate:date}).strict(),
    z.object({precision:z.literal('approximate'),label:text(100)}).strict(),
]);
const milestone=z.object({label:text(140),certainty:z.enum(['published','tentative','subject-to-change','approximate']),timing}).strict().superRefine((row,ctx)=>{
    if(row.timing.precision==='day-range'&&row.timing.startDate>row.timing.endDate)ctx.addIssue({code:'custom',message:'Reversed range'});
    if((row.certainty==='approximate')!==(row.timing.precision==='approximate'))ctx.addIssue({code:'custom',message:'Approximate precision required'});
});
const rowSchema=z.object({
    id:z.string().regex(/^[a-z0-9-]+$/),sourceId:z.string().regex(/^IR-[A-Z]-[A-Z]+-\d+$/),
    institutionName:text(220),city:text(120),state:text(100),programmes:z.array(text(180)).min(1).max(2),
    field:z.enum(['Law','Management','Pharmacy','Design']),cycle:z.enum(['2027','2027–28','2027–29']),
    kind:z.enum(['Counselling schedule','Document preparation','Published selection timetable','Selection policy','Tentative timing notice','Calendar pending']),
    sourceUrl:z.string().url(),sourceAccess:z.enum(['issuer-source','issuer-indexed']),
    summary:text(520),limitation:text(600),milestones:z.array(milestone).max(5),relatedUrls:z.array(z.string().url()).max(3),noticeDate:date.optional(),
}).strict();
const institutions=validateProgrammeReferences([p1,p2,p3]);
const schema=z.object({
    schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-26'),
    scope:z.literal('reviewed institution notices for 2027-cycle programmes; not live admissions status or personal eligibility'),
    rows:z.array(rowSchema).length(12),
}).strict().superRefine((input,ctx)=>{
    const ids=new Set<string>();
    for(const row of input.rows) {
        const issue=(message:string)=>ctx.addIssue({code:'custom',message});
        if(ids.has(row.id))issue('Duplicate notice');ids.add(row.id);
        const known=rowSchema.safeParse(manifest.rows.find(r=>r.id===row.id));
        if(!known.success||JSON.stringify(known.data)!==JSON.stringify(row))issue('Unreviewed notice or timing');
        const institution=institutions.find(i=>i.sourceId===row.sourceId);
        if(!institution||institution.institutionName!==row.institutionName||institution.city!==row.city||institution.state!==row.state
            ||row.programmes.some(p=>institution.programmes.filter(x=>x.programmeName===p).length!==1))issue('Unreviewed institution or programme');
        const allowed=Object.hasOwn(domains,row.sourceId)?domains[row.sourceId]:[];
        for(const raw of [row.sourceUrl,...row.relatedUrls])try {
            const u=new URL(raw);
            if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||!allowed.some(d=>u.hostname===d||u.hostname.endsWith('.'+d)))issue('Unapproved issuer link');
        }catch{issue('Invalid issuer link');}
        if(row.kind==='Calendar pending'&&row.milestones.length)issue('Pending calendar must not carry invented dates');
        if(row.kind==='Tentative timing notice'&&row.milestones.some(m=>m.certainty!=='tentative'))issue('Tentative notice must remain tentative');
        if(row.noticeDate&&row.noticeDate>input.retrievedOn)issue('Notice date is future to review');
    }
});
export type InstitutionAdmissionNotice=z.infer<typeof rowSchema>;
export type InstitutionAdmissionMilestone=z.infer<typeof milestone>;
export function validateInstitutionAdmissionNotices(input:unknown){return schema.parse(input);}
const checked=schema.safeParse(manifest);
export const institutionAdmissionNotices=checked.success?checked.data.rows:[];
export const institutionAdmissionNoticesReviewedOn=checked.success?checked.data.retrievedOn:undefined;
