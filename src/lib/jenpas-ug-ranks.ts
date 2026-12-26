import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/jenpas-ug-2026-round1-orcr.json';
import round2 from '../../data/verified/jenpas-ug-2026-round2-orcr.json';
import round3 from '../../data/verified/jenpas-ug-2026-round3-orcr.json';
import {JENPAS_UG_ROUND2_SOURCE_CELLS} from './jenpas-ug-round2-source-cells';
import {JENPAS_UG_ROUND3_SOURCE_CELLS} from './jenpas-ug-round3-source-cells';
import {JENPAS_UG_SOURCE_CELLS} from './jenpas-ug-source-cells';
import {JENPAS_UG_SOURCE,JENPAS_UG_PORTAL} from './jenpas-ug-filters';
const rank=z.string().regex(/^[1-9]\d*(\.\d+)?$/);
const entry=z.object({sourceSerial:z.number().int().positive(),round:z.enum(['Round 1','Round 2','Round 3']),institute:z.string().min(1),programme:z.string().min(1),stream:z.string().min(1),quota:z.literal('Home State'),category:z.string().min(1),openingRankRaw:rank,closingRankRaw:rank}).strict();
const schema=z.object({year:z.literal(2026),scope:z.enum(['JENPAS(UG) Counselling 2026, Round 1, Home State','JENPAS(UG) Counselling 2026, Round 2, Home State','JENPAS(UG) Counselling 2026, Round 3, Home State']),rankKind:z.literal('Opening Rank / Closing Rank (as printed)'),issuer:z.literal('West Bengal Joint Entrance Examinations Board'),reviewedOn:z.literal('2026-12-26'),source:z.literal(JENPAS_UG_SOURCE),portal:z.literal(JENPAS_UG_PORTAL),tableSha256:z.literal('906b7454fdef276f85d0c97bc5abefd21008e027bb85064f9e87dace9af91617'),records:z.array(entry)}).strict();
type Pins=Readonly<Record<string,readonly [string,string,string,string,string,string,string,string] | undefined>>;
function parseRound(input:unknown,round:1|2|3,pins:Pins,start:number,count:number){
 const d=schema.parse(input),seen=new Set<number>();if(d.scope!==`JENPAS(UG) Counselling 2026, Round ${round}, Home State`||d.records.length!==count||Object.keys(pins).length!==count)throw new Error('Unexpected round scope or count');for(const r of d.records){const expected=pins[String(r.sourceSerial)],actual=[r.round,r.institute,r.programme,r.stream,r.quota,r.category,r.openingRankRaw,r.closingRankRaw];if(r.round!==`Round ${round}`||r.sourceSerial!==start+seen.size||seen.has(r.sourceSerial)||!expected||expected.some((v,i)=>v!==actual[i])||Number(r.openingRankRaw)>Number(r.closingRankRaw))throw new Error('Unverified JENPAS UG Opening Rank / Closing Rank (as printed) pair');seen.add(r.sourceSerial);}return d;
}
export function parseJenpasUgRanks(input:unknown){return parseRound(input,1,JENPAS_UG_SOURCE_CELLS,1,514);}
export function parseJenpasUgSupplement(input2:unknown,input3:unknown){return [...parseRound(input2,2,JENPAS_UG_ROUND2_SOURCE_CELLS,515,458).records,...parseRound(input3,3,JENPAS_UG_ROUND3_SOURCE_CELLS,973,417).records];}
const original=parseJenpasUgRanks(source);
const records=[...original.records,...parseJenpasUgSupplement(round2,round3)];
if(records.length!==1389||new Set(records.map(r=>[r.round,r.institute,r.programme,r.stream,r.quota,r.category].join('\u0000'))).size!==1389)throw new Error('Duplicate or incomplete historical ORCR records');
const combined=records.map(r=>[String(r.sourceSerial),r.round,r.institute,r.programme,r.stream,r.quota,r.category,r.openingRankRaw,r.closingRankRaw]);
if(createHash('sha256').update(JSON.stringify(combined)).digest('hex')!==original.tableSha256)throw new Error('Entire official ORCR table digest mismatch');
export const jenpasUgData={...original,scope:'JENPAS(UG) Counselling 2026, Rounds 1–3, Home State',records};
