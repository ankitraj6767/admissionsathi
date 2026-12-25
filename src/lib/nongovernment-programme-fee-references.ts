import {z} from 'zod';
import manifest from '../../data/verified/nongovernment-programme-fee-references-1.json';
import programmeManifest from '../../data/verified/nongovernment-programme-references-1.json';
import {matchReviewedNongovernmentProgrammeInstitution,validateNongovernmentProgrammeReferences} from './nongovernment-programme-references';
import type {RankNeutralFeeReference} from './rank-neutral-programme-fee-references';
const text=(max:number)=>z.string().trim().min(1).max(max);
const fact=z.object({label:text(120),amount:z.number().int().nonnegative().max(100_000_000),currency:z.literal('INR'),
    period:text(200),category:text(250),refundable:z.boolean().optional(),provisional:z.literal(true).optional(),notes:text(500).optional()}).strict();
const schema=z.object({schemaVersion:z.literal(1),reviewedOn:z.literal('2026-12-26'),scope:text(300),rows:z.array(z.object({
    sourceId:z.string().regex(/^issuer-(private|deemed)-[a-z0-9-]+$/),institutionName:text(220),city:text(120),state:text(100),
    ownership:z.enum(['Private','Deemed']),programmeName:text(180),programmeSourceUrl:z.string().url(),academicCycle:text(100),
    sourceScope:text(250),sourceUrl:z.string().url(),sourceNotes:z.array(text(600)).min(1).max(5),historical:z.boolean(),
    facts:z.array(fact).min(1).max(25)}).strict()).length(8)}).strict();
export type NongovernmentFeeReference=z.infer<typeof schema>['rows'][number] & RankNeutralFeeReference;
function sameIssuer(url:string,base:string){
    try{
        const u=new URL(url),d=new URL(base).hostname.replace(/^www\./,'');
        return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(u.hostname===d||u.hostname.endsWith('.'+d));
    }catch{return false;}
}
/** Source-only evidence, no scalar or inferred overall charges. */
export function validateNongovernmentFeeReferences(input:unknown){
    const decoded=schema.parse(input),expected=schema.parse(manifest);
    if(JSON.stringify(decoded)!==JSON.stringify(expected))throw new Error('Unreviewed programme fee snapshot');
    const identities=validateNongovernmentProgrammeReferences(programmeManifest);
    const keys=new Set<string>();
    for(const row of decoded.rows){
        const matches=identities.filter(i=>i.sourceId===row.sourceId&&i.institutionName===row.institutionName
            &&i.city===row.city&&i.state===row.state&&i.ownership===row.ownership);
        const identity=matches[0],key=row.sourceId+'\0'+row.programmeName+'\0'+row.academicCycle;
        if(!identity||matches.length!==1||keys.has(key)||!identity.programmes.some(p=>p.programmeName===row.programmeName&&p.programmeSourceUrl===row.programmeSourceUrl)
            ||!sameIssuer(row.sourceUrl,identity.officialWebsite))throw new Error('Unreviewed ownership, programme or issuer');
        keys.add(key);
        const facts=new Set<string>();
        for(const item of row.facts){
            const fk=item.label+'\0'+item.period+'\0'+item.category;
            if(facts.has(fk))throw new Error('Duplicate fee component');
            facts.add(fk);
        }
    }
    if(decoded.rows.flatMap(r=>r.facts).length!==42)throw new Error('Incomplete fee component snapshot');
    return decoded;
}
let reviewed:ReturnType<typeof validateNongovernmentFeeReferences>|null=null;
try{reviewed=validateNongovernmentFeeReferences(manifest);}catch{/* fail closed */}
export const nongovernmentFeeReviewedOn=reviewed?.reviewedOn;
type College=Parameters<typeof matchReviewedNongovernmentProgrammeInstitution>[0]&{feeRange?:{min?:number|null;max?:number|null}|null};
/** Require exact published ownership-aware source identity and explicit verified
 * absence of ALL stored relations. Unknown read, editor fee (including 0), or
 * editor programme link suppresses source-only fallback. */
export async function resolveNongovernmentFeeReferences(college:College,activeProgrammes:readonly unknown[],
    hasStoredRelations:(id:string)=>Promise<boolean|null>):Promise<NongovernmentFeeReference[]>{
    if(!reviewed||activeProgrammes.length||college.courses?.length||college.feeRange?.min!=null||college.feeRange?.max!=null)return [];
    const identity=matchReviewedNongovernmentProgrammeInstitution(college);
    if(!identity)return [];
    const matches=reviewed.rows.filter(r=>r.sourceId===identity.sourceId&&r.institutionName===identity.institutionName&&r.city===identity.city
        &&r.state===identity.state&&r.ownership===identity.ownership);
    if(!matches.length)return [];
    try{return await hasStoredRelations(String(college._id))===false?matches:[];}catch{return [];}
}
