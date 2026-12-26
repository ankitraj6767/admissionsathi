import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/jemscn-2026-orcr.json';
import {JEMSCN_SOURCE_CELLS} from './jemscn-source-cells';
import {JEMSCN_SOURCE,JEMSCN_PORTAL} from './jemscn-filters';
const rank=z.string().regex(/^[1-9]\d*(\.\d+)?$/);
const entry=z.object({sourceSerial:z.number().int().positive(),round:z.enum(['Round 1','Round 2','Round 3']),institute:z.string().min(1),programme:z.enum(["MSc-Child Health Nursing", "MSc-Community Health Nursing", "MSc-Medical Surgical Nursing", "MSc-Mental Health Nursing", "MSc-NPCC", "MSc-Obstetrical Nursing"]),stream:z.literal('M. Sc. Nursing Course'),seatType:z.literal('WBJEE Seats'),quota:z.enum(['All India','Home State']),category:z.string().min(1),openingRankRaw:rank,closingRankRaw:rank}).strict();
const schema=z.object({year:z.literal(2026),scope:z.literal('JEMScN Counselling 2026, Rounds 1–3, WBJEE Seats'),rankKind:z.literal('Opening Rank / Closing Rank (as printed)'),issuer:z.literal('West Bengal Joint Entrance Examinations Board'),reviewedOn:z.literal('2026-12-26'),source:z.literal(JEMSCN_SOURCE),portal:z.literal(JEMSCN_PORTAL),tableSha256:z.literal('baf1a978513e451a701d5039086b417554e136ea4c44262e0388876a0cf41074'),records:z.array(entry).length(Object.keys(JEMSCN_SOURCE_CELLS).length)}).strict();
export function parseJemscnRanks(input:unknown){
 const d=schema.parse(input),seen=new Set<number>();for(const r of d.records){const expected=JEMSCN_SOURCE_CELLS[String(r.sourceSerial)],actual=[r.round,r.institute,r.programme,r.stream,r.seatType,r.quota,r.category,r.openingRankRaw,r.closingRankRaw];if(r.sourceSerial!==seen.size+1||seen.has(r.sourceSerial)||!expected||expected.some((v,i)=>v!==actual[i])||Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Unverified JEMScN Opening Rank / Closing Rank (as printed) pair');seen.add(r.sourceSerial);}const canonical=d.records.map(r=>[String(r.sourceSerial),r.round,r.institute,r.programme,r.stream,r.seatType,r.quota,r.category,r.openingRankRaw,r.closingRankRaw]);if(createHash('sha256').update(JSON.stringify(canonical)).digest('hex')!==d.tableSha256)throw new Error('Official table digest mismatch');return d;
}
export const jemscnData=parseJemscnRanks(source);
