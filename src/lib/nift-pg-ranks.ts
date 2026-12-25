import 'server-only';
import {z} from 'zod';
import source from '../../data/verified/nift-pg-2026-orcr.json';
import {NIFT_PG_SOURCE_CELLS} from './nift-pg-source-cells';
import {NIFT_PG_SOURCE,NIFT_PG_PORTAL} from './nift-pg-filters';
const rank=z.string().regex(/^[1-9]\d*(\.\d+)?$/);
const entry=z.object({sourceSerial:z.number().int().positive(),round:z.enum(['Round 1','Round 2','Round 3']),campus:z.string().min(1),programme:z.string().min(1),quota:z.string().min(1),category:z.string().min(1),openingRankRaw:rank,closingRankRaw:rank}).strict();
const schema=z.object({year:z.literal(2026),scope:z.literal('NIFT PG Counselling'),rankKind:z.literal('Common Merit Rank'),issuer:z.literal('National Institute of Fashion Technology'),reviewedOn:z.literal('2026-12-26'),source:z.literal(NIFT_PG_SOURCE),portal:z.literal(NIFT_PG_PORTAL),tableSha256:z.literal('5e795dfe51f454fbe50de300bae9cefb17dc2b6f07bef971b4ad079abfe2742f'),records:z.array(entry).length(Object.keys(NIFT_PG_SOURCE_CELLS).length)}).strict();
export function parseNiftPgRanks(input:unknown){
 const d=schema.parse(input),seen=new Set<number>();for(const r of d.records){const expected=NIFT_PG_SOURCE_CELLS[String(r.sourceSerial) as keyof typeof NIFT_PG_SOURCE_CELLS],actual=[r.round,r.campus,r.programme,r.quota,r.category,r.openingRankRaw,r.closingRankRaw];if(seen.has(r.sourceSerial)||!expected||expected.some((v,i)=>v!==actual[i])||Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Unverified NIFT PG Common Merit Rank pair');seen.add(r.sourceSerial);}return d;
}
export const niftPgData=parseNiftPgRanks(source);
