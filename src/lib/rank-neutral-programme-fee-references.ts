import { z } from 'zod';
import manifest from '../../data/verified/rank-neutral-programme-fee-references-1.json';
import manifest6 from '../../data/verified/rank-neutral-programme-fee-references-6.json';
import manifest5 from '../../data/verified/rank-neutral-programme-fee-references-5.json';
import manifest4 from '../../data/verified/rank-neutral-programme-fee-references-4.json';
import programmeManifest7 from '../../data/verified/rank-neutral-programme-references-7.json';
import { validateRankNeutralProgrammeReferencesCohort7 } from './rank-neutral-programme-references-cohort7';
import manifest3 from '../../data/verified/rank-neutral-programme-fee-references-3.json';
import programmeManifest6 from '../../data/verified/rank-neutral-programme-references-6.json';
import { validateRankNeutralProgrammeReferencesCohort6,matchReviewedRankNeutralProgrammeInstitutionCohort6 } from './rank-neutral-programme-references-cohort6';
import manifest2 from '../../data/verified/rank-neutral-programme-fee-references-2.json';
import { matchReviewedRankNeutralProgrammeInstitution,validateRankNeutralProgrammeReferences } from './rank-neutral-programme-references';
import programmeManifest from '../../data/verified/rank-neutral-programme-references-1.json';
import programmeManifest2 from '../../data/verified/rank-neutral-programme-references-2.json';
import { validateRankNeutralProgrammeReferencesCohort2 } from './rank-neutral-programme-references-cohort2';
const text=(max:number)=>z.string().trim().min(1).max(max);
const feeFact=z.object({
    label:text(120),amount:z.number().int().nonnegative().max(100_000_000),currency:z.literal('INR'),period:text(200),
    category:text(250),refundable:z.boolean().optional(),provisional:z.literal(true).optional(),notes:text(500).optional(),
}).strict();
const schemaFor=(count:number)=>z.object({schemaVersion:z.literal(1),reviewedOn:z.literal('2026-12-26'),scope:text(300),
    rows:z.array(z.object({sourceId:z.string().regex(/^issuer-[a-z0-9-]+$/),institutionName:text(220),city:text(120),state:text(100),
        programmeName:text(180),programmeSourceUrl:z.string().url(),academicCycle:text(100),sourceScope:text(250),sourceUrl:z.string().url(),
        sourceNotes:z.array(text(600)).min(1).max(5),historical:z.boolean(),facts:z.array(feeFact).min(1).max(25),
    }).strict()).length(count),
}).strict();
export type RankNeutralFeeReference=z.infer<ReturnType<typeof schemaFor>>['rows'][number];
function sameIssuer(url:string,base:string){
    try{const u=new URL(url),domain=new URL(base).hostname.replace(/^www\./,'');
        return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(u.hostname===domain||u.hostname.endsWith('.'+domain));
    }catch{return false;}
}
/** Source-only facts, deliberately not the stored-rank-based FeeEvidence schema. */
function validateSnapshot(input:unknown,snapshot:unknown,identities:ReturnType<typeof validateRankNeutralProgrammeReferences>,count:number,expectedFacts:number,priorKeys:ReadonlySet<string>=new Set()){
    const schema=schemaFor(count),decoded=schema.parse(input),expected=schema.parse(snapshot);
    if(JSON.stringify(decoded)!==JSON.stringify(expected))throw new Error('Unreviewed rank-neutral fee reference');
    const keys=new Set<string>();
    const stateFeeSource='https://vnmkv.ac.in/static/documents/admissions/UG_Prospectus26_27_english.pdf#page=63';
    const stateFeeIds=new Set(['issuer-mahatma-phule-krishi-vidyapeeth','issuer-dr-panjabrao-deshmukh-krishi-vidyapeeth']);
    for(const row of decoded.rows){
        const identity=identities.find(i=>i.sourceId===row.sourceId&&i.institutionName===row.institutionName&&i.city===row.city&&i.state===row.state);
        const key=row.sourceId+'\0'+row.programmeName+'\0'+row.academicCycle;
        if(!identity||keys.has(key)||priorKeys.has(key)||!identity.programmes.some(p=>p.programmeName===row.programmeName&&p.programmeSourceUrl===row.programmeSourceUrl)
            ||(!sameIssuer(row.sourceUrl,identity.officialWebsite)&&!(snapshot===manifest5&&stateFeeIds.has(row.sourceId)&&row.sourceUrl===stateFeeSource)))throw new Error('Unreviewed identity, programme or official source');
        keys.add(key);
    }
    if(decoded.rows.flatMap(r=>r.facts).length!==expectedFacts)throw new Error('Incomplete fee source facts');
    return decoded;
}
export function validateRankNeutralFeeReferences(input:unknown){
    return validateSnapshot(input,manifest,validateRankNeutralProgrammeReferences(programmeManifest),12,58);
}
export function validateRankNeutralFeeReferencesCohort2(input:unknown){
    return validateSnapshot(input,manifest2,validateRankNeutralProgrammeReferencesCohort2(programmeManifest2),11,48,
        new Set(manifest.rows.map(r=>r.sourceId+'\0'+r.programmeName+'\0'+r.academicCycle)));
}
export function validateRankNeutralFeeReferencesCohort3(input:unknown){
    return validateSnapshot(input,manifest3,validateRankNeutralProgrammeReferencesCohort6(programmeManifest6),12,54,
        new Set([...manifest.rows,...manifest2.rows].map(r=>r.sourceId+'\0'+r.programmeName+'\0'+r.academicCycle)));
}
export function validateRankNeutralFeeReferencesCohort4(input:unknown){
    return validateSnapshot(input,manifest4,[...validateRankNeutralProgrammeReferencesCohort6(programmeManifest6),...validateRankNeutralProgrammeReferencesCohort7(programmeManifest7)],13,62,
        new Set([...manifest.rows,...manifest2.rows,...manifest3.rows].map(r=>r.sourceId+'\0'+r.programmeName+'\0'+r.academicCycle)));
}
export function validateRankNeutralFeeReferencesCohort5(input:unknown){
    return validateSnapshot(input,manifest5,[...validateRankNeutralProgrammeReferencesCohort6(programmeManifest6),...validateRankNeutralProgrammeReferencesCohort7(programmeManifest7)],10,49,
        new Set([...manifest.rows,...manifest2.rows,...manifest3.rows,...manifest4.rows].map(r=>r.sourceId+'\0'+r.programmeName+'\0'+r.academicCycle)));
}
export function validateRankNeutralFeeReferencesCohort6(input:unknown){
    return validateSnapshot(input,manifest6,[...validateRankNeutralProgrammeReferencesCohort6(programmeManifest6),...validateRankNeutralProgrammeReferencesCohort7(programmeManifest7)],9,39,
        new Set([...manifest.rows,...manifest2.rows,...manifest3.rows,...manifest4.rows,...manifest5.rows].map(r=>r.sourceId+'\0'+r.programmeName+'\0'+r.academicCycle)));
}
let reviewed6:ReturnType<typeof validateRankNeutralFeeReferencesCohort6>|null=null;
try{reviewed6=validateRankNeutralFeeReferencesCohort6(manifest6);}catch{/* fail closed */}
let reviewed5:ReturnType<typeof validateRankNeutralFeeReferencesCohort5>|null=null;
try{reviewed5=validateRankNeutralFeeReferencesCohort5(manifest5);}catch{/* fail closed */}
let reviewed4:ReturnType<typeof validateRankNeutralFeeReferencesCohort4>|null=null;
try{reviewed4=validateRankNeutralFeeReferencesCohort4(manifest4);}catch{/* fail closed */}
let reviewed3:ReturnType<typeof validateRankNeutralFeeReferencesCohort3>|null=null;
try{reviewed3=validateRankNeutralFeeReferencesCohort3(manifest3);}catch{/* fail closed */}
let reviewed:ReturnType<typeof validateRankNeutralFeeReferences>|null=null;
let reviewed2:ReturnType<typeof validateRankNeutralFeeReferencesCohort2>|null=null;
try{reviewed=validateRankNeutralFeeReferences(manifest);}catch{/* fail closed */}
try{reviewed2=validateRankNeutralFeeReferencesCohort2(manifest2);}catch{/* fail closed */}
export const rankNeutralFeeReviewedOn=reviewed?.reviewedOn??reviewed2?.reviewedOn??reviewed3?.reviewedOn??reviewed4?.reviewedOn??reviewed5?.reviewedOn??reviewed6?.reviewedOn;
type CollegeIdentity=Parameters<typeof matchReviewedRankNeutralProgrammeInstitution>[0]&{feeRange?:{min?:number|null;max?:number|null}|null};
/** No fallback if any stored relation (even inactive), denormalised reference,
 * numeric editor fee including zero, or an uncertain database read exists. */
export async function resolveRankNeutralFeeReferences(college:CollegeIdentity,activeProgrammes:readonly unknown[],
    hasStoredRelations:(id:string)=>Promise<boolean|null>):Promise<RankNeutralFeeReference[]>{
    if((!reviewed&&!reviewed2&&!reviewed3&&!reviewed4&&!reviewed5&&!reviewed6)||activeProgrammes.length||college.courses?.length||college.feeRange?.min!=null||college.feeRange?.max!=null)return [];
    const identity=matchReviewedRankNeutralProgrammeInstitution(college)??matchReviewedRankNeutralProgrammeInstitutionCohort6(college);
    if(!identity)return [];
    const candidates=[...(reviewed?.rows??[]),...(reviewed2?.rows??[]),...(reviewed3?.rows??[]),...(reviewed4?.rows??[]),...(reviewed5?.rows??[]),...(reviewed6?.rows??[])].filter(r=>r.sourceId===identity.sourceId&&r.institutionName===identity.institutionName&&r.city===identity.city&&r.state===identity.state);
    if(!candidates.length)return [];
    try{return await hasStoredRelations(String(college._id))===false?candidates:[];}catch{return [];}
}
export function formatRankNeutralFeeAmount(amount:number){
    return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(amount);
}
