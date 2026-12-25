import 'server-only';
import {z} from 'zod';
import source from '../../data/verified/ccmt-2026-round3-gate-scores.json';
import {CCMT_GATE_SOURCE_CELLS} from './ccmt-gate-source-cells';
import {CCMT_GATE_SOURCE,CCMT_GATE_PORTAL} from './ccmt-gate-filters';
const entry=z.object({sourceSerial:z.number().int().positive(),round:z.literal('Round 3'),institute:z.string().min(1),programme:z.string().min(1),group:z.string().min(1),category:z.string().min(1),maxGateScore:z.number().int().positive(),minGateScore:z.number().int().positive()}).strict();
const schema=z.object({year:z.literal(2026),round:z.literal('Round 3'),scope:z.literal('CCMT Counselling 2026'),issuer:z.literal('Centralized Counselling for M.Tech/M.Arch/M.Plan Admissions'),metric:z.literal('GATE Score'),reviewedOn:z.literal('2026-12-26'),source:z.literal(CCMT_GATE_SOURCE),portal:z.literal(CCMT_GATE_PORTAL),tableSha256:z.literal('2967cb31fd4499ff56d8c08a7c0c62edcb26839273bfdbaf29127ce720ab2d2b'),records:z.array(entry).length(Object.keys(CCMT_GATE_SOURCE_CELLS).length)}).strict();
export function parseCcmtGateScores(input:unknown){
 const d=schema.parse(input),seen=new Set<number>();for(const r of d.records){const expected=CCMT_GATE_SOURCE_CELLS[String(r.sourceSerial) as keyof typeof CCMT_GATE_SOURCE_CELLS],actual=[r.round,r.institute,r.programme,r.group,r.category,r.maxGateScore,r.minGateScore];if(seen.has(r.sourceSerial)||!expected||expected.some((v,i)=>v!==actual[i])||r.maxGateScore<r.minGateScore)throw new Error('Unverified CCMT GATE score pair');seen.add(r.sourceSerial);}return d;
}
export const ccmtGateData=parseCcmtGateScores(source);
