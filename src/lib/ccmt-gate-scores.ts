import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/ccmt-2026-round3-gate-scores.json';
import {CCMT_GATE_SOURCE_CELLS} from './ccmt-gate-source-cells';
import supplemental from '../../data/verified/ccmt-2026-round1-2-gate-scores.json';
import {CCMT_GATE_ROUND12_SOURCE_CELLS} from './ccmt-gate-round1-2-source-cells';
import {CCMT_GATE_ROUND12_CHUNKS,CCMT_GATE_ROUND12_CHUNK_PINS,CCMT_GATE_ROUND12_ROWS_SHA256} from './ccmt-gate-round1-2-chunks';
import {CCMT_GATE_SOURCE,CCMT_GATE_PORTAL} from './ccmt-gate-filters';
const entry=z.object({sourceSerial:z.number().int().positive(),round:z.literal('Round 3'),institute:z.string().min(1),programme:z.string().min(1),group:z.string().min(1),category:z.string().min(1),maxGateScore:z.number().int().positive(),minGateScore:z.number().int().positive()}).strict();
const schema=z.object({year:z.literal(2026),round:z.literal('Round 3'),scope:z.literal('CCMT Counselling 2026'),issuer:z.literal('Centralized Counselling for M.Tech/M.Arch/M.Plan Admissions'),metric:z.literal('GATE Score'),reviewedOn:z.literal('2026-12-26'),source:z.literal(CCMT_GATE_SOURCE),portal:z.literal(CCMT_GATE_PORTAL),tableSha256:z.literal('2967cb31fd4499ff56d8c08a7c0c62edcb26839273bfdbaf29127ce720ab2d2b'),records:z.array(entry).length(Object.keys(CCMT_GATE_SOURCE_CELLS).length)}).strict();
export function parseCcmtGateScores(input:unknown){
 const d=schema.parse(input),seen=new Set<number>();for(const r of d.records){const expected=CCMT_GATE_SOURCE_CELLS[String(r.sourceSerial) as keyof typeof CCMT_GATE_SOURCE_CELLS],actual=[r.round,r.institute,r.programme,r.group,r.category,r.maxGateScore,r.minGateScore];if(seen.has(r.sourceSerial)||!expected||expected.some((v,i)=>v!==actual[i])||r.maxGateScore<r.minGateScore)throw new Error('Unverified CCMT GATE score pair');seen.add(r.sourceSerial);}return d;
}
export const ccmtGateRound3Data=parseCcmtGateScores(source);

const supplementEntry=entry.extend({round:z.enum(['Round 1','Round 2'])});
const supplementSchema=z.object({year:z.literal(2026),rounds:z.tuple([z.literal('Round 1'),z.literal('Round 2')]),scope:z.literal('CCMT Counselling 2026'),issuer:z.literal('Centralized Counselling for M.Tech/M.Arch/M.Plan Admissions'),metric:z.literal('GATE Score'),reviewedOn:z.literal('2026-12-26'),source:z.literal(CCMT_GATE_SOURCE),portal:z.literal(CCMT_GATE_PORTAL),tableSha256:z.literal('2967cb31fd4499ff56d8c08a7c0c62edcb26839273bfdbaf29127ce720ab2d2b'),records:z.array(supplementEntry).length(Object.keys(CCMT_GATE_ROUND12_SOURCE_CELLS).length)}).strict();
export function parseCcmtGateRound12(input:unknown){
 const d=supplementSchema.parse(input),seen=new Set<number>();
 for(const r of d.records){const expected=CCMT_GATE_ROUND12_SOURCE_CELLS[String(r.sourceSerial)],actual=[r.round,r.institute,r.programme,r.group,r.category,r.maxGateScore,r.minGateScore];if(seen.has(r.sourceSerial)||!expected||expected.some((v,i)=>v!==actual[i])||r.maxGateScore<r.minGateScore)throw new Error('Unverified supplemental CCMT GATE score pair');seen.add(r.sourceSerial);}
 return d;
}
const chunkDescriptor=z.object({id:z.string(),round:z.enum(['Round 1','Round 2']),recordCount:z.number().int().positive(),sha256:z.string().regex(/^[a-f0-9]{64}$/)}).strict();
const manifestSchema=supplementSchema.omit({records:true}).extend({recordCount:z.literal(5373),canonicalRowsSha256:z.literal(CCMT_GATE_ROUND12_ROWS_SHA256),chunks:z.array(chunkDescriptor).length(CCMT_GATE_ROUND12_CHUNK_PINS.length)}).strict();
const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value),'utf8').digest('hex');
export function loadCcmtGateRound12(manifest:unknown,chunks:readonly unknown[]){
 const parsed=manifestSchema.parse(manifest);
 if(chunks.length!==parsed.chunks.length)throw new Error('Incorrect CCMT chunk count');
 const records=parsed.chunks.flatMap((c,i)=>{
  const pin=CCMT_GATE_ROUND12_CHUNK_PINS[i];
  if(c.id!==pin.id||c.round!==pin.round||c.recordCount!==pin.recordCount||c.sha256!==pin.sha256||digest(chunks[i])!==pin.sha256)throw new Error('CCMT chunk integrity mismatch');
  const rows=z.array(supplementEntry).length(c.recordCount).parse(chunks[i]);
  if(rows.some(r=>r.round!==c.round))throw new Error('CCMT chunk round mismatch');
  return rows;
 });
 if(records.length!==parsed.recordCount||digest(records)!==parsed.canonicalRowsSha256)throw new Error('CCMT combined row digest mismatch');
 const {year,rounds,scope,issuer,metric,reviewedOn,source,portal,tableSha256}=parsed;
 return parseCcmtGateRound12({year,rounds,scope,issuer,metric,reviewedOn,source,portal,tableSha256,records});
}
export const ccmtGateRound12Data=loadCcmtGateRound12(supplemental,CCMT_GATE_ROUND12_CHUNKS);
const merged=[...ccmtGateRound12Data.records,...ccmtGateRound3Data.records];
if(new Set(merged.map(r=>r.sourceSerial)).size!==merged.length)throw new Error('Duplicate CCMT source serial');
export const ccmtGateData={year:ccmtGateRound3Data.year,scope:ccmtGateRound3Data.scope,issuer:ccmtGateRound3Data.issuer,metric:ccmtGateRound3Data.metric,reviewedOn:ccmtGateRound3Data.reviewedOn,source:ccmtGateRound3Data.source,portal:ccmtGateRound3Data.portal,rounds:['Round 1','Round 2','Round 3'] as const,records:merged};
