import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/anm-gnm-2026-round1-orcr.json';
import round2 from '../../data/verified/anm-gnm-2026-round2-orcr.json';
import round3 from '../../data/verified/anm-gnm-2026-round3-orcr.json';
import {ANM_GNM_ROUND2_SOURCE_CELLS} from './anm-gnm-round2-source-cells';
import {ANM_GNM_ROUND3_SOURCE_CELLS} from './anm-gnm-round3-source-cells';
import {ANM_GNM_ROUND1_SOURCE_CELLS} from './anm-gnm-round1-source-cells';
import {ANM_GNM_SOURCE,ANM_GNM_PORTAL} from './anm-gnm-filters';
const rank=z.string().regex(/^[1-9]\d*(\.\d+)?$/);
const entry=z.object({sourceSerial:z.number().int().positive(),round:z.enum(['Round 1','Round 2','Round 3']),institute:z.string().min(1),programme:z.enum(['Auxiliary nurse midwife (ANM)','General Nursing and Midwifery (GNM)']),stream:z.enum(['ANM(R)','GNM']),seatType:z.literal('WBJEE Seats'),quota:z.literal('Home State'),category:z.string().min(1),openingRankRaw:rank,closingRankRaw:rank}).strict();
const schema=z.object({year:z.literal(2026),scope:z.enum(['ANM(R) & GNM Counselling 2026, Round 1, WBJEE Seats, Home State','ANM(R) & GNM Counselling 2026, Round 2, WBJEE Seats, Home State','ANM(R) & GNM Counselling 2026, Round 3, WBJEE Seats, Home State']),rankKind:z.literal('Opening Rank / Closing Rank (as printed)'),issuer:z.literal('West Bengal Joint Entrance Examinations Board'),reviewedOn:z.literal('2026-12-26'),source:z.literal(ANM_GNM_SOURCE),portal:z.literal(ANM_GNM_PORTAL),tableSha256:z.literal('35cf24bd2bbbf6acc22ddae3c3ab3e30bbe213c2bea39d590836e296d0e02f56'),records:z.array(entry)}).strict();
type Pins=Readonly<Record<string,readonly [string,string,string,string,string,string,string,string,string] | undefined>>;
function parseRound(input:unknown,round:1|2|3,pins:Pins,start:number,count:number){
 const d=schema.parse(input),seen=new Set<number>();if(d.scope!==`ANM(R) & GNM Counselling 2026, Round ${round}, WBJEE Seats, Home State`||d.records.length!==count||Object.keys(pins).length!==count)throw new Error('Unexpected round scope or count');for(const r of d.records){const expected=pins[String(r.sourceSerial)],actual=[r.round,r.institute,r.programme,r.stream,r.seatType,r.quota,r.category,r.openingRankRaw,r.closingRankRaw];if(r.round!==`Round ${round}`||r.sourceSerial!==start+seen.size||seen.has(r.sourceSerial)||!expected||expected.some((v,i)=>v!==actual[i])||Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Unverified ANM/GNM Opening Rank / Closing Rank (as printed) pair');seen.add(r.sourceSerial);}return d;
}
export function parseAnmGnmRanks(input:unknown){return parseRound(input,1,ANM_GNM_ROUND1_SOURCE_CELLS,1,622);}
export function parseAnmGnmSupplement(input2:unknown,input3:unknown){return [...parseRound(input2,2,ANM_GNM_ROUND2_SOURCE_CELLS,623,492).records,...parseRound(input3,3,ANM_GNM_ROUND3_SOURCE_CELLS,1115,420).records];}
const original=parseAnmGnmRanks(source);
const records=[...original.records,...parseAnmGnmSupplement(round2,round3)];
if(records.length!==1534||new Set(records.map(r=>[r.round,r.institute,r.programme,r.stream,r.seatType,r.quota,r.category].join('\u0000'))).size!==1534)throw new Error('Duplicate or incomplete historical ORCR records');
const combined=records.map(r=>[String(r.sourceSerial),r.round,r.institute,r.programme,r.stream,r.seatType,r.quota,r.category,r.openingRankRaw,r.closingRankRaw]);
if(createHash('sha256').update(JSON.stringify(combined)).digest('hex')!==original.tableSha256)throw new Error('Entire official ORCR table digest mismatch');
export const anmGnmData={...original,scope:'ANM(R) & GNM Counselling 2026, Rounds 1–3, WBJEE Seats, Home State',records};
