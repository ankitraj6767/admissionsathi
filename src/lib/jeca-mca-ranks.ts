import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/jeca-2026-mca-orcr.json';
import {JECA_MCA_SOURCE_CELLS} from './jeca-mca-source-cells';
import {JECA_MCA_SOURCE,JECA_MCA_PORTAL} from './jeca-mca-filters';
const rank=z.string().regex(/^[1-9]\d*(\.\d+)?$/);
const entry=z.object({sourceSerial:z.number().int().positive(),round:z.enum(['Round 1','Round 2','Round 3']),institute:z.string().min(1),programme:z.literal('MCA'),stream:z.literal('MCA'),seatType:z.literal('WBJEE Seats'),quota:z.enum(['All India','Home State']),category:z.string().min(1),openingRankRaw:rank,closingRankRaw:rank}).strict();
const schema=z.object({year:z.literal(2026),scope:z.literal('JECA Counselling 2026, Rounds 1–3, WBJEE Seats'),rankKind:z.literal('Opening Rank / Closing Rank (as printed)'),issuer:z.literal('West Bengal Joint Entrance Examinations Board'),reviewedOn:z.literal('2026-12-26'),source:z.literal(JECA_MCA_SOURCE),portal:z.literal(JECA_MCA_PORTAL),tableSha256:z.literal('8e28a66522d5459014d2b47de0367bd09eb2f0528a55f9ccb833d239fbcaa051'),records:z.array(entry).length(Object.keys(JECA_MCA_SOURCE_CELLS).length)}).strict();
export function parseJecaMcaRanks(input:unknown){
 const d=schema.parse(input),seen=new Set<number>();for(const r of d.records){const expected=JECA_MCA_SOURCE_CELLS[String(r.sourceSerial)],actual=[r.round,r.institute,r.programme,r.stream,r.seatType,r.quota,r.category,r.openingRankRaw,r.closingRankRaw];if(r.sourceSerial!==seen.size+1||seen.has(r.sourceSerial)||!expected||expected.some((v,i)=>v!==actual[i])||Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Unverified JECA MCA Opening Rank / Closing Rank (as printed) pair');seen.add(r.sourceSerial);}const canonical=d.records.map(r=>[String(r.sourceSerial),r.round,r.institute,r.programme,r.stream,r.seatType,r.quota,r.category,r.openingRankRaw,r.closingRankRaw]);if(createHash('sha256').update(JSON.stringify(canonical)).digest('hex')!==d.tableSha256)throw new Error('Official table digest mismatch');return d;
}
export const jecaMcaData=parseJecaMcaRanks(source);
