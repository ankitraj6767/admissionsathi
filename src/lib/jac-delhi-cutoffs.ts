import {JAC_DELHI_PORTAL} from './jac-delhi-filters';
import 'server-only';
import {z} from 'zod';
import source from '../../data/verified/jac-delhi-2026-round4-cutoff-ranks.json';
import {JAC_DELHI_SOURCE_CELLS,JAC_DELHI_SOURCE_IDENTITIES} from './jac-delhi-source-cells';
const codes=z.enum(['NSUT','DTU','IGDTUW']);
const regions=z.enum(['Delhi Region','Outside Delhi Region']);
const entry=z.object({collegeCode:codes,region:regions,branch:z.string().min(1),programme:z.string().min(1),campus:z.enum(['Main Campus','East Campus','West Campus']).nullable(),categoryCode:z.string().min(1),rankRaw:z.string().regex(/^[1-9]\d*(?:\s*\([IVX]+(?:\([a-zivx]+\))?\))?$/),page:z.union([z.literal(1),z.literal(2)]),tableRow:z.number().int().positive(),tableColumn:z.number().int().positive()}).strict();
const schema=z.object({year:z.literal(2026),session:z.literal('2026-27'),round:z.literal('Round 4'),scope:z.literal('Engineering and source-listed dual degree; B.Arch Paper 2 excluded'),issuer:z.literal('Joint Admission Committee, Delhi'),reviewedOn:z.literal('2026-12-26'),portal:z.literal(JAC_DELHI_PORTAL),institutions:z.array(z.object({code:codes,name:z.string(),source:z.string().url(),rankKind:z.string(),sourceSha256:z.string().regex(/^[a-f0-9]{64}$/)}).strict()).length(3),records:z.array(entry).length(Object.keys(JAC_DELHI_SOURCE_CELLS).length)}).strict();
export {JAC_DELHI_PATH,JAC_DELHI_PORTAL,packJacDelhiRows,unpackJacDelhiRows,publicJacDelhiInstitutions,DEFAULT_JAC_DELHI_FILTERS,filterJacDelhiRows,jacDelhiCategories,jacDelhiBranches} from './jac-delhi-filters';
export type JacDelhiRow=z.infer<typeof entry>;
export function parseJacDelhiCutoffs(input:unknown){
    const result=schema.parse(input),seen=new Set<string>(),seenCodes=new Set<string>();
    for(const i of result.institutions){const expected=JAC_DELHI_SOURCE_IDENTITIES[i.code];if(seenCodes.has(i.code)||expected.some((v,index)=>v!==[i.name,i.source,i.rankKind,i.sourceSha256][index]))throw new Error('Unverified source institution or metric');seenCodes.add(i.code);}
    for(const r of result.records){const id=[r.collegeCode,r.page,r.tableRow,r.tableColumn].join('|'),expected=JAC_DELHI_SOURCE_CELLS[id as keyof typeof JAC_DELHI_SOURCE_CELLS],actual=[r.region,r.branch,r.programme,r.campus,r.categoryCode,r.rankRaw];if(seen.has(id)||!expected||expected.some((v,index)=>v!==actual[index]))throw new Error('Unverified cutoff source rank');seen.add(id);}
    return result;
}
export const jacDelhiData=parseJacDelhiCutoffs(source);
export function jacDelhiCollege(code:JacDelhiRow['collegeCode']){return jacDelhiData.institutions.find(i=>i.code===code)!;}
