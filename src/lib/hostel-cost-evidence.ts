import { z } from 'zod';
import manifest from '../../data/verified/hostel-cost-evidence-1.json';
import { matchReviewedProgrammeInstitution } from './programme-reference-fallback';

const domains:Record<string,string>={
    'IR-E-U-0456':'iitm.ac.in','IR-E-U-0306':'iitb.ac.in','IR-E-U-0467':'nitt.edu',
    'IR-E-U-0013':'iith.ac.in','IR-A-U-0627':'spav.ac.in','IR-C-C-6415':'lsr.edu.in',
    'IR-C-C-6377':'hinducollege.ac.in','IR-L-U-0238':'nls.ac.in',
};
export const hostelCostBasisLabels={
    per_semester:'Per semester',per_academic_year:'Per academic year',per_month:'Per month',
    one_time_at_admission:'At admission, one time',specified_period:'For stated period',
} as const;
const txt=(n:number)=>z.string().trim().min(1).max(n);
const factSchema=z.object({
    label:txt(150),amount:z.number().int().positive().max(10000000),currency:z.literal('INR'),
    basis:z.enum(['per_semester','per_academic_year','per_month','one_time_at_admission','specified_period']),
    note:txt(500),refundable:z.boolean().optional(),
}).strict();
const rowSchema=z.object({
    sourceId:z.string().regex(/^IR-[A-Z]-[A-Z]+-\d+$/),institutionName:txt(220),sourceUrl:z.string().url(),
    sourceSection:txt(220),academicYear:z.string().regex(/^20\d{2}-\d{2}$/),period:txt(120),category:txt(300),
    status:z.enum(['published','historical','provisional']),notes:txt(600),facts:z.array(factSchema).min(1).max(20),
}).strict();
const key=(r:{sourceId:string;category:string;period:string})=>r.sourceId+'|'+r.category+'|'+r.period;
const schema=z.object({
    schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-26'),
    scope:z.literal('institution-issued hostel and mess fee components only; no inference of current room availability or total cost'),
    rows:z.array(rowSchema).length(15),
}).strict().superRefine((data,ctx)=>{
    const seen=new Set<string>();
    for(const row of data.rows) {
        const issue=(message:string)=>ctx.addIssue({code:'custom',message});
        const domain=Object.hasOwn(domains,row.sourceId)?domains[row.sourceId]:undefined;
        if(seen.has(key(row)))issue('Duplicate fee scope');
        seen.add(key(row));
        const exact=rowSchema.safeParse(manifest.rows.find(r=>key(r)===key(row)));
        if(!exact.success||JSON.stringify(exact.data)!==JSON.stringify(row))issue('Unreviewed cost evidence');
        try {
            const u=new URL(row.sourceUrl);
            if(!domain||u.protocol!=='https:'||u.username||u.password||u.port||u.search||
                (u.hostname!==domain&&!u.hostname.endsWith('.'+domain)))issue('Unapproved issuer source');
        }catch{issue('Invalid issuer source');}
    }
});
export type HostelCostSchedule=z.infer<typeof rowSchema>;
export function validateHostelCostEvidence(input:unknown){return schema.parse(input);}
const reviewed=schema.safeParse(manifest);
export const hostelCostReviewedOn=reviewed.success?reviewed.data.retrievedOn:undefined;
/** Source references are independent of, not substitutes for, catalogue or
 * programme fee fields. Never infer an annual scalar by combining components. */
export function getHostelCostEvidence(college:Parameters<typeof matchReviewedProgrammeInstitution>[0]):HostelCostSchedule[] {
    if(!reviewed.success)return [];
    const identity=matchReviewedProgrammeInstitution(college);
    return identity?reviewed.data.rows.filter(r=>r.sourceId===identity.sourceId&&r.institutionName===identity.institutionName):[];
}
