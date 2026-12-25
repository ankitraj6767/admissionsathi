import {z} from 'zod';
import source from '../../data/verified/jac-delhi-2026-round4-cutoff-ranks.json';
import {JAC_DELHI_SOURCE_CELLS,JAC_DELHI_SOURCE_IDENTITIES} from './jac-delhi-source-cells';
export const JAC_DELHI_PATH='/jac-delhi-cutoffs';
export const JAC_DELHI_PORTAL='https://jacdelhi.admissions.nic.in/or-cr/page/2/';
const codes=z.enum(['NSUT','DTU','IGDTUW']);
const regions=z.enum(['Delhi Region','Outside Delhi Region']);
const entry=z.object({collegeCode:codes,region:regions,branch:z.string().min(1),programme:z.string().min(1),campus:z.enum(['Main Campus','East Campus','West Campus']).nullable(),categoryCode:z.string().min(1),rankRaw:z.string().regex(/^[1-9]\d*(?:\s*\([IVX]+(?:\([a-zivx]+\))?\))?$/),page:z.union([z.literal(1),z.literal(2)]),tableRow:z.number().int().positive(),tableColumn:z.number().int().positive()}).strict();
const schema=z.object({year:z.literal(2026),session:z.literal('2026-27'),round:z.literal('Round 4'),scope:z.literal('Engineering and source-listed dual degree; B.Arch Paper 2 excluded'),issuer:z.literal('Joint Admission Committee, Delhi'),reviewedOn:z.literal('2026-12-26'),portal:z.literal(JAC_DELHI_PORTAL),institutions:z.array(z.object({code:codes,name:z.string(),source:z.string().url(),rankKind:z.string(),sourceSha256:z.string().regex(/^[a-f0-9]{64}$/)}).strict()).length(3),records:z.array(entry).length(Object.keys(JAC_DELHI_SOURCE_CELLS).length)}).strict();
export type JacDelhiRow=z.infer<typeof entry>;
export function parseJacDelhiCutoffs(input:unknown){
    const result=schema.parse(input),seen=new Set<string>(),seenCodes=new Set<string>();
    for(const i of result.institutions){const expected=JAC_DELHI_SOURCE_IDENTITIES[i.code];if(seenCodes.has(i.code)||expected.some((v,index)=>v!==[i.name,i.source,i.rankKind,i.sourceSha256][index]))throw new Error('Unverified source institution or metric');seenCodes.add(i.code);}
    for(const r of result.records){const id=[r.collegeCode,r.page,r.tableRow,r.tableColumn].join('|'),expected=JAC_DELHI_SOURCE_CELLS[id as keyof typeof JAC_DELHI_SOURCE_CELLS],actual=[r.region,r.branch,r.programme,r.campus,r.categoryCode,r.rankRaw];if(seen.has(id)||!expected||expected.some((v,index)=>v!==actual[index]))throw new Error('Unverified cutoff source rank');seen.add(id);}
    return result;
}
export const jacDelhiData=parseJacDelhiCutoffs(source);
export type JacDelhiFilters={college:'all'|JacDelhiRow['collegeCode'];region:JacDelhiRow['region'];branch:string;categoryCode:string};
export const DEFAULT_JAC_DELHI_FILTERS:JacDelhiFilters={college:'all',region:'Delhi Region',branch:'all',categoryCode:'GNGND'};
export function jacDelhiCollege(code:JacDelhiRow['collegeCode']){return jacDelhiData.institutions.find(i=>i.code===code)!;}
export function filterJacDelhiRows(rows:JacDelhiRow[],f:JacDelhiFilters){return rows.filter(r=>r.categoryCode===f.categoryCode&&r.region===f.region&&(f.college==='all'||r.collegeCode===f.college)&&(f.branch==='all'||r.branch===f.branch));}
export function jacDelhiCategories(rows:JacDelhiRow[],region:JacDelhiFilters['region']){return [...new Set(rows.filter(r=>r.region===region).map(r=>r.categoryCode))].sort();}
export function jacDelhiBranches(rows:JacDelhiRow[],college:JacDelhiFilters['college']){return [...new Map(rows.filter(r=>college==='all'||r.collegeCode===college).map(r=>[r.branch,r.programme])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));}
