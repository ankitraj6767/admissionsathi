import {HSTES_SOURCE,HSTES_YEAR_EVIDENCE} from './hstes-filters';
import 'server-only';
import {z} from 'zod';
import source from '../../data/verified/haryana-hstes-2025-be-btech-rank-pairs.json';
import {HSTES_SOURCE_CELLS,HSTES_SOURCE_IDENTITIES} from './hstes-source-cells';
const codes=z.enum(['6','4','1','45']);
const rank=z.string().regex(/^[1-9]\d*\.0$/);
const entry=z.object({collegeCode:codes,branch:z.string().min(1),sourceBranchCell:z.string().min(1).nullable(),coNo:z.enum(['1','2']),categoryColumn:z.string().min(1),minRankRaw:rank,maxRankRaw:rank,tableRow:z.number().int().min(1).max(34),minHeader:z.string(),maxHeader:z.string()}).strict();
const schema=z.object({year:z.literal(2025),session:z.literal('2025-26'),scope:z.literal('B.E./B.Tech.'),rankKind:z.literal('Opening and closing ranks (Min/Max; rank list not stated in table)'),issuer:z.literal('Haryana State Technical Education Society'),reviewedOn:z.literal('2026-12-26'),source:z.literal(HSTES_SOURCE),yearEvidence:z.literal(HSTES_YEAR_EVIDENCE),sourceTitle:z.literal("Last Year's Opening and Closing Rank Cut-offs"),institutions:z.array(z.object({code:codes,name:z.string(),tableSha256:z.string().regex(/^[a-f0-9]{64}$/)}).strict()).length(4),records:z.array(entry).length(Object.keys(HSTES_SOURCE_CELLS).length)}).strict();
export {HSTES_PATH,HSTES_SOURCE,HSTES_YEAR_EVIDENCE,packHstesRows,unpackHstesRows,publicHstesInstitutions,DEFAULT_HSTES_FILTERS,filterHstesRows,hstesBranches} from './hstes-filters';
export type HstesRow=z.infer<typeof entry>;
export function parseHstesCutoffs(input:unknown){
    const result=schema.parse(input),seen=new Set<string>(),seenCodes=new Set<string>();
    for(const i of result.institutions){const expected=HSTES_SOURCE_IDENTITIES[i.code];if(seenCodes.has(i.code)||expected.some((v,index)=>v!==[i.name,i.tableSha256][index]))throw new Error('Unverified source institution identity');seenCodes.add(i.code);}
    for(const r of result.records){const id=[r.collegeCode,r.tableRow,r.categoryColumn].join('|'),expected=HSTES_SOURCE_CELLS[id as keyof typeof HSTES_SOURCE_CELLS],actual=[r.branch,r.sourceBranchCell,r.coNo,r.minRankRaw,r.maxRankRaw,r.minHeader,r.maxHeader];if(seen.has(id)||!expected||expected.some((v,index)=>v!==actual[index])||Number(r.minRankRaw)>Number(r.maxRankRaw))throw new Error('Unverified source rank pair');seen.add(id);}
    return result;
}
export const hstesData=parseHstesCutoffs(source);
export const HSTES_CATEGORIES=[...new Set(hstesData.records.map(r=>r.categoryColumn))].sort();
export function hstesCollege(code:HstesRow['collegeCode']){return hstesData.institutions.find(i=>i.code===code)!;}
