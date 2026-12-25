import {z} from 'zod';
import source from '../../data/verified/punjab-ptu-2025-round1-max-ranks.json';
import {PTU_SOURCE_CELLS,PTU_SOURCE_IDENTITIES} from './ptu-source-cells';
export const PTU_PATH='/punjab-ptu-cutoffs';
export const PTU_SOURCE='https://ptu.ac.in/wp-content/uploads/2025/07/Cutoff-Rank-Rd-1-B.Tech-2025-26.pdf';
export const PTU_PORTAL='https://ptu.ac.in/admission-2025-26/centralized-online-counseling/';
const key=z.string().regex(/^college-[1-9]\d*$/);
const rank=z.string().regex(/^[1-9]\d*$/);
const record=z.object({institutionKey:key,programme:z.string().min(1),category:z.string().min(1),quota:z.enum(['Punjab','Other']),maxRankRaw:rank,totalSeatsRaw:rank,page:z.number().int().min(1).max(213),row:z.number().int().positive()}).strict();
const schema=z.object({year:z.literal(2025),session:z.literal('2025-26'),round:z.literal('1st Round'),programme:z.literal('B.Tech. 1st Year'),rankKind:z.literal('Max Rank (rank list not specified)'),sourceVerifiedOn:z.literal('2025-07-01'),issuer:z.literal('I.K. Gujral Punjab Technical University'),reviewedOn:z.literal('2026-12-26'),source:z.literal(PTU_SOURCE),portal:z.literal(PTU_PORTAL),sourceSha256:z.literal('f1d2334862293c4f436cd3e0b455ce298c7237bb847582136dfc2bdb440a15ad'),institutions:z.array(z.object({key,university:z.enum(['IKGPTU','MRSPTU']),name:z.string()}).strict()).length(32),records:z.array(record).length(Object.keys(PTU_SOURCE_CELLS).length)}).strict();
export type PtuRow=z.infer<typeof record>;
export function parsePtuCutoffs(input:unknown){
    const result=schema.parse(input),seen=new Set<string>(),seenCodes=new Set<string>();
    for(const i of result.institutions){const expected=PTU_SOURCE_IDENTITIES[i.key as keyof typeof PTU_SOURCE_IDENTITIES];if(seenCodes.has(i.key)||!expected||expected.some((v,index)=>v!==[i.university,i.name][index]))throw new Error('Unverified source institution identity');seenCodes.add(i.key);}
    for(const r of result.records){const id=r.page+':'+r.row,expected=PTU_SOURCE_CELLS[id as keyof typeof PTU_SOURCE_CELLS],actual=[r.institutionKey,r.programme,r.category,r.quota,r.maxRankRaw,r.totalSeatsRaw];if(seen.has(id)||!expected||expected.some((v,index)=>v!==actual[index]))throw new Error('Unverified Max Rank source cell');seen.add(id);}
    return result;
}
export const ptuData=parsePtuCutoffs(source);
export type PtuFilters={university:'all'|'IKGPTU'|'MRSPTU';institution:string;programme:string;category:string;quota:PtuRow['quota']};
export const DEFAULT_PTU_FILTERS:PtuFilters={university:'all',institution:'all',programme:'all',category:'General',quota:'Punjab'};
export function ptuInstitution(key:string){return ptuData.institutions.find(i=>i.key===key)!;}
export function filterPtuRows(rows:PtuRow[],f:PtuFilters){return rows.filter(r=>r.category===f.category&&r.quota===f.quota&&(f.university==='all'||ptuInstitution(r.institutionKey).university===f.university)&&(f.institution==='all'||r.institutionKey===f.institution)&&(f.programme==='all'||r.programme===f.programme));}
export function ptuProgrammes(rows:PtuRow[],f:PtuFilters){return [...new Set(rows.filter(r=>(f.university==='all'||ptuInstitution(r.institutionKey).university===f.university)&&(f.institution==='all'||r.institutionKey===f.institution)).map(r=>r.programme))].sort();}
export const PTU_CATEGORIES=[...new Set(ptuData.records.map(r=>r.category))].sort();
