import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/wbjee-2026-pharmacy-orcr.json';
import {WBJEE_PHARMACY_SOURCE_CELLS} from './wbjee-pharmacy-source-cells';
import {WBJEE_PHARMACY_SOURCE,WBJEE_PHARMACY_PORTAL} from './wbjee-pharmacy-filters';
const rank=z.string().regex(/^[1-9]\d*(\.\d+)?$/);
const entry=z.object({sourceSerial:z.number().int().positive(),round:z.enum(['Round 1','Round 2','Round 3']),institute:z.string().min(1),programme:z.enum(['B.Pharm/Pharmaceutical Technology','B.Pharm/Pharmaceutical Technology (TFW)','PHARM.D','PHARM.D (TFW)']),stream:z.enum(['B. Pharma','B.E/B.Tech (WBJEE/JEE(Main) Seats)/B.Arch (WBJEE Seats)']),seatType:z.enum(['WBJEE Seats','JEE(Main) Seats']),quota:z.enum(['All India','Home State']),category:z.string().min(1),openingRankRaw:rank,closingRankRaw:rank}).strict();
const schema=z.object({year:z.literal(2026),scope:z.literal('WBJEE Pharmacy Counselling 2026, Rounds 1–3'),rankKind:z.literal('All ranks are All India CRL/PMR Rank'),issuer:z.literal('West Bengal Joint Entrance Examinations Board'),reviewedOn:z.literal('2026-12-26'),source:z.literal(WBJEE_PHARMACY_SOURCE),portal:z.literal(WBJEE_PHARMACY_PORTAL),tableSha256:z.literal('a892e3248b47ae03cc8d943ef156a3ae4c42beb712ddffe9136556b97ea4fde9'),records:z.array(entry).length(Object.keys(WBJEE_PHARMACY_SOURCE_CELLS).length)}).strict();
export function parseWbjeePharmacyRanks(input:unknown){
 const d=schema.parse(input),seen=new Set<number>();for(const r of d.records){const expected=WBJEE_PHARMACY_SOURCE_CELLS[String(r.sourceSerial)],actual=[r.round,r.institute,r.programme,r.stream,r.seatType,r.quota,r.category,r.openingRankRaw,r.closingRankRaw];if(r.sourceSerial!==seen.size+1||seen.has(r.sourceSerial)||!expected||expected.some((v,i)=>v!==actual[i])||Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Unverified WBJEE Pharmacy All ranks are All India CRL/PMR Rank pair');seen.add(r.sourceSerial);}const canonical=d.records.map(r=>[String(r.sourceSerial),r.round,r.institute,r.programme,r.stream,r.seatType,r.quota,r.category,r.openingRankRaw,r.closingRankRaw]);if(createHash('sha256').update(JSON.stringify(canonical)).digest('hex')!==d.tableSha256)throw new Error('Official table digest mismatch');return d;
}
export const wbjeePharmacyData=parseWbjeePharmacyRanks(source);
