import 'server-only';
import {z} from 'zod';
import source from '../../data/verified/nift-ug-2026-round3-orcr.json';
import {NIFT_UG_SOURCE_CELLS} from './nift-ug-source-cells';
import supplemental from '../../data/verified/nift-ug-2026-round1-2-orcr.json';
import {NIFT_UG_ROUND12_SOURCE_CELLS} from './nift-ug-round1-2-source-cells';
import {NIFT_UG_SOURCE,NIFT_UG_PORTAL} from './nift-ug-filters';
export * from './nift-ug-filters';
const rank=z.string().regex(/^[1-9]\d*(\.\d+)?$/);
const entry=z.object({sourceSerial:z.number().int().positive(),round:z.literal('Round 3'),campus:z.string().min(1),programme:z.string().min(1),quota:z.string().min(1),category:z.string().min(1),openingRankRaw:rank,closingRankRaw:rank}).strict();
const schema=z.object({year:z.literal(2026),round:z.literal('Round 3'),scope:z.literal('NIFT UG Counselling'),rankKind:z.literal('Common Merit Rank'),issuer:z.literal('National Institute of Fashion Technology'),reviewedOn:z.literal('2026-12-26'),source:z.literal(NIFT_UG_SOURCE),portal:z.literal(NIFT_UG_PORTAL),tableSha256:z.literal('a51d679b69595e0106a58ad7f8daad26f046ace17b3f0c29584f695deed988e0'),records:z.array(entry).length(Object.keys(NIFT_UG_SOURCE_CELLS).length)}).strict();

export function parseNiftUgCutoffs(input:unknown){
    const result=schema.parse(input),seen=new Set<number>();
    for(const r of result.records){const expected=NIFT_UG_SOURCE_CELLS[String(r.sourceSerial) as keyof typeof NIFT_UG_SOURCE_CELLS],actual=[r.round,r.campus,r.programme,r.quota,r.category,r.openingRankRaw,r.closingRankRaw];if(seen.has(r.sourceSerial)||!expected||expected.some((v,index)=>v!==actual[index])||Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Unverified NIFT opening/closing rank pair');seen.add(r.sourceSerial);}
    return result;
}
export const niftUgRound3Data=parseNiftUgCutoffs(source);

const supplementEntry=entry.extend({round:z.enum(['Round 1','Round 2'])});
const supplementSchema=z.object({year:z.literal(2026),rounds:z.tuple([z.literal('Round 1'),z.literal('Round 2')]),scope:z.literal('NIFT UG Counselling'),rankKind:z.literal('Common Merit Rank'),issuer:z.literal('National Institute of Fashion Technology'),reviewedOn:z.literal('2026-12-26'),source:z.literal(NIFT_UG_SOURCE),portal:z.literal(NIFT_UG_PORTAL),canonicalMatrixSha256:z.literal('02ad4ac44aa96de74865bc47b878abf8dfd86054bbc921a2bf1c0616842eaf81'),records:z.array(supplementEntry).length(Object.keys(NIFT_UG_ROUND12_SOURCE_CELLS).length)}).strict();
export function parseNiftUgRound12(input:unknown){
 const result=supplementSchema.parse(input),seen=new Set<number>();
 for(const r of result.records){const expected=NIFT_UG_ROUND12_SOURCE_CELLS[String(r.sourceSerial) as keyof typeof NIFT_UG_ROUND12_SOURCE_CELLS],actual=[r.round,r.campus,r.programme,r.quota,r.category,r.openingRankRaw,r.closingRankRaw];if(seen.has(r.sourceSerial)||!expected||expected.some((v,index)=>v!==actual[index])||Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Unverified supplemental NIFT opening/closing rank pair');seen.add(r.sourceSerial);}
 return result;
}
export const niftUgRound12Data=parseNiftUgRound12(supplemental);
const merged=[...niftUgRound12Data.records,...niftUgRound3Data.records];
if(new Set(merged.map(r=>r.sourceSerial)).size!==merged.length)throw new Error('Duplicate NIFT UG round source serial');
export const niftUgData={year:niftUgRound3Data.year,scope:niftUgRound3Data.scope,rankKind:niftUgRound3Data.rankKind,issuer:niftUgRound3Data.issuer,reviewedOn:niftUgRound3Data.reviewedOn,source:niftUgRound3Data.source,portal:niftUgRound3Data.portal,rounds:['Round 1','Round 2','Round 3'] as const,records:merged};
