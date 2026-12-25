import 'server-only';
import {z} from 'zod';
import source from '../../data/verified/ccmn-2026-jam-closing-results.json';
import {CCMN_JAM_SOURCE_CELLS} from './ccmn-jam-source-cells';
import {CCMN_JAM_SOURCE,CCMN_JAM_PORTAL} from './ccmn-jam-filters';
const entry=z.object({sourceSerial:z.number().int().positive(),round:z.enum(['Round 1','Round 2','Round 3']),institute:z.string().min(1),programme:z.string().min(1),jamPaper:z.string().min(1),category:z.string().min(1),closingAIR:z.number().int().positive(),closingMarksRaw:z.string().regex(/^\d+(\.\d+)?$/)}).strict();
const schema=z.object({year:z.literal(2026),scope:z.literal('CCMN Counselling 2026'),issuer:z.literal('Centralized Counselling For M.SC./M.SC.(Tech.) Admission'),metric:z.tuple([z.literal('Closing AIR'),z.literal('Closing Marks')]),reviewedOn:z.literal('2026-12-26'),source:z.literal(CCMN_JAM_SOURCE),portal:z.literal(CCMN_JAM_PORTAL),tableSha256:z.literal('586ca2cf1ad13215f635d6476564972aa3b3170943845dd9cbb2f912e80c5ad4'),records:z.array(entry).length(Object.keys(CCMN_JAM_SOURCE_CELLS).length)}).strict();
export function parseCcmnJamResults(input:unknown){
 const d=schema.parse(input),seen=new Set<number>();for(const r of d.records){const expected=CCMN_JAM_SOURCE_CELLS[String(r.sourceSerial) as keyof typeof CCMN_JAM_SOURCE_CELLS],actual=[r.round,r.institute,r.programme,r.jamPaper,r.category,r.closingAIR,r.closingMarksRaw];if(seen.has(r.sourceSerial)||!expected||expected.some((v,i)=>v!==actual[i]))throw new Error('Unverified CCMN closing AIR or marks');seen.add(r.sourceSerial);}return d;
}
export const ccmnJamData=parseCcmnJamResults(source);
