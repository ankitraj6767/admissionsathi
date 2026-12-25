import { z } from 'zod';
import manifest from '../../data/verified/rank-neutral-programme-fee-references-1.json';
import { matchReviewedRankNeutralProgrammeInstitution,validateRankNeutralProgrammeReferences } from './rank-neutral-programme-references';
import programmeManifest from '../../data/verified/rank-neutral-programme-references-1.json';
const text=(max:number)=>z.string().trim().min(1).max(max);
const feeFact=z.object({
    label:text(120),amount:z.number().int().nonnegative().max(100_000_000),currency:z.literal('INR'),period:text(200),
    category:text(250),refundable:z.boolean().optional(),provisional:z.literal(true).optional(),notes:text(500).optional(),
}).strict();
const schema=z.object({schemaVersion:z.literal(1),reviewedOn:z.literal('2026-12-26'),scope:text(300),
    rows:z.array(z.object({sourceId:z.string().regex(/^issuer-[a-z0-9-]+$/),institutionName:text(220),city:text(120),state:text(100),
        programmeName:text(180),programmeSourceUrl:z.string().url(),academicCycle:text(100),sourceScope:text(250),sourceUrl:z.string().url(),
        sourceNotes:z.array(text(600)).min(1).max(5),historical:z.boolean(),facts:z.array(feeFact).min(1).max(25),
    }).strict()).length(12),
}).strict();
export type RankNeutralFeeReference=z.infer<typeof schema>['rows'][number];
function sameIssuer(url:string,base:string){
    try{const u=new URL(url),domain=new URL(base).hostname.replace(/^www\./,'');
        return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(u.hostname===domain||u.hostname.endsWith('.'+domain));
    }catch{return false;}
}
/** Source-only facts, deliberately not the stored-rank-based FeeEvidence schema. */
export function validateRankNeutralFeeReferences(input:unknown){
    const decoded=schema.parse(input),expected=schema.parse(manifest);
    if(JSON.stringify(decoded)!==JSON.stringify(expected))throw new Error('Unreviewed rank-neutral fee reference');
    const identities=validateRankNeutralProgrammeReferences(programmeManifest);
    const keys=new Set<string>();
    for(const row of decoded.rows){
        const identity=identities.find(i=>i.sourceId===row.sourceId&&i.institutionName===row.institutionName&&i.city===row.city&&i.state===row.state);
        const key=row.sourceId+'\0'+row.programmeName+'\0'+row.academicCycle;
        if(!identity||keys.has(key)||!identity.programmes.some(p=>p.programmeName===row.programmeName&&p.programmeSourceUrl===row.programmeSourceUrl)
            ||!sameIssuer(row.sourceUrl,identity.officialWebsite))throw new Error('Unreviewed identity, programme or official source');
        keys.add(key);
    }
    if(decoded.rows.flatMap(r=>r.facts).length!==58)throw new Error('Incomplete fee source facts');
    return decoded;
}
let reviewed:ReturnType<typeof validateRankNeutralFeeReferences>|null=null;
try{reviewed=validateRankNeutralFeeReferences(manifest);}catch{/* fail closed */}
export const rankNeutralFeeReviewedOn=reviewed?.reviewedOn;
type CollegeIdentity=Parameters<typeof matchReviewedRankNeutralProgrammeInstitution>[0]&{feeRange?:{min?:number|null;max?:number|null}|null};
/** No fallback if any stored relation (even inactive), denormalised reference,
 * numeric editor fee including zero, or an uncertain database read exists. */
export async function resolveRankNeutralFeeReferences(college:CollegeIdentity,activeProgrammes:readonly unknown[],
    hasStoredRelations:(id:string)=>Promise<boolean|null>):Promise<RankNeutralFeeReference[]>{
    if(!reviewed||activeProgrammes.length||college.courses?.length||college.feeRange?.min!=null||college.feeRange?.max!=null)return [];
    const identity=matchReviewedRankNeutralProgrammeInstitution(college);
    if(!identity)return [];
    const candidates=reviewed.rows.filter(r=>r.sourceId===identity.sourceId&&r.institutionName===identity.institutionName&&r.city===identity.city&&r.state===identity.state);
    if(!candidates.length)return [];
    try{return await hasStoredRelations(String(college._id))===false?candidates:[];}catch{return [];}
}
export function formatRankNeutralFeeAmount(amount:number){
    return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(amount);
}
