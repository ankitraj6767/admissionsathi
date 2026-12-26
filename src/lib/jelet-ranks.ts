import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/jelet-2026-round1-orcr.json';
import round2 from '../../data/verified/jelet-2026-round2-orcr.json';
import round3 from '../../data/verified/jelet-2026-round3-orcr.json';
import {JELET_ROUND2_SOURCE_CELLS} from './jelet-round2-source-cells';
import {JELET_ROUND3_SOURCE_CELLS} from './jelet-round3-source-cells';
import {JELET_ROUND1_SOURCE_CELLS} from './jelet-round1-source-cells';
import {JELET_SOURCE,JELET_PORTAL} from './jelet-filters';
const rank=z.string().regex(/^[1-9]\d*(\.\d+)?$/);
const entry=z.object({sourceSerial:z.number().int().positive(),round:z.enum(['Round 1','Round 2','Round 3']),institute:z.string().min(1),programme:z.string().min(1),stream:z.enum(['B.E./B. Tech (Lateral Entry)','B. Pharma (Lateral Entry)']),seatType:z.literal('WBJEE Seats'),quota:z.enum(['Home State','All India']),category:z.string().min(1),openingRankRaw:rank,closingRankRaw:rank}).strict();
const schema=z.object({year:z.literal(2026),scope:z.enum(['JELET Counselling 2026, Round 1, WBJEE Seats, Lateral Entry','JELET Counselling 2026, Round 2, WBJEE Seats, Lateral Entry','JELET Counselling 2026, Round 3, WBJEE Seats, Lateral Entry']),rankKind:z.literal('Opening Rank / Closing Rank (as printed)'),issuer:z.literal('West Bengal Joint Entrance Examinations Board'),reviewedOn:z.literal('2026-12-26'),source:z.literal(JELET_SOURCE),portal:z.literal(JELET_PORTAL),tableSha256:z.literal('a4f8fc1532718ac7708c10f4ba3367a4b0959dfabc048d913655c150250825b3'),records:z.array(entry)}).strict();
type Pins=Readonly<Record<string,readonly [string,string,string,string,string,string,string,string,string] | undefined>>;
function parseRound(input:unknown,round:1|2|3,pins:Pins,start:number,count:number){
 const d=schema.parse(input),seen=new Set<number>();if(d.scope!==`JELET Counselling 2026, Round ${round}, WBJEE Seats, Lateral Entry`||d.records.length!==count||Object.keys(pins).length!==count)throw new Error('Unexpected round scope or count');for(const r of d.records){const expected=pins[String(r.sourceSerial)],actual=[r.round,r.institute,r.programme,r.stream,r.seatType,r.quota,r.category,r.openingRankRaw,r.closingRankRaw];if(r.round!==`Round ${round}`||r.sourceSerial!==start+seen.size||seen.has(r.sourceSerial)||!expected||expected.some((v,i)=>v!==actual[i])||Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Unverified JELET Opening Rank / Closing Rank (as printed) pair');seen.add(r.sourceSerial);}return d;
}
export function parseJeletRanks(input:unknown){return parseRound(input,1,JELET_ROUND1_SOURCE_CELLS,1,561);}
export function parseJeletSupplement(input2:unknown,input3:unknown){return [...parseRound(input2,2,JELET_ROUND2_SOURCE_CELLS,562,387).records,...parseRound(input3,3,JELET_ROUND3_SOURCE_CELLS,949,328).records];}
const original=parseJeletRanks(source);
const records=[...original.records,...parseJeletSupplement(round2,round3)];
if(records.length!==1276||new Set(records.map(r=>[r.round,r.institute,r.programme,r.stream,r.seatType,r.quota,r.category].join('\u0000'))).size!==1276)throw new Error('Duplicate or incomplete historical ORCR records');
const combined=records.map(r=>[String(r.sourceSerial),r.round,r.institute,r.programme,r.stream,r.seatType,r.quota,r.category,r.openingRankRaw,r.closingRankRaw]);
if(createHash('sha256').update(JSON.stringify(combined)).digest('hex')!==original.tableSha256)throw new Error('Entire official ORCR table digest mismatch');
export const jeletData={...original,scope:'JELET Counselling 2026, Rounds 1–3, WBJEE Seats, Lateral Entry',records};
