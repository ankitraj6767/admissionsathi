import 'server-only';
import {z} from 'zod';
import source from '../../data/verified/kerala-2026-architecture-phase1-phase2-last-ranks.json';
import {KERALA_ARCHITECTURE_SOURCE_CELLS} from './kerala-architecture-source-cells';
import {KERALA_ARCHITECTURE_PORTAL,KERALA_ARCHITECTURE_CONTEXT,KERALA_ARCHITECTURE_SOURCE_PINS,KERALA_ARCHITECTURE_CATEGORIES} from './kerala-architecture-filters';
const phase=z.union([z.literal(1),z.literal(2)]);
const entry=z.object({id:z.string(),phase,collegeCode:z.string().min(1),collegeName:z.string().min(1),typeCode:z.enum(['G','S']),category:z.enum(KERALA_ARCHITECTURE_CATEGORIES),rankRaw:z.string().regex(/^[1-9]\d*$/),page:z.number().int().min(1).max(2),tableRow:z.number().int().positive(),tableColumn:z.number().int().min(4).max(16)}).strict();
const doc=z.object({phase,label:z.string(),publishedOn:z.string(),url:z.string().url(),sourceSha256:z.string().regex(/^[a-f0-9]{64}$/),recordCount:z.number().int().positive()}).strict();
const schema=z.object({year:z.literal(2026),issuer:z.literal('Office of the Commissioner for Entrance Examinations, Thiruvananthapuram'),metric:z.literal('Last Rank'),scope:z.literal('Architecture, Type G/S, 13 printed category columns only'),reviewedOn:z.literal('2026-12-26'),portal:z.literal(KERALA_ARCHITECTURE_PORTAL),rankContext:z.literal(KERALA_ARCHITECTURE_CONTEXT),sources:z.array(doc).length(2),records:z.array(entry).length(Object.keys(KERALA_ARCHITECTURE_SOURCE_CELLS).length)}).strict();
export function parseKeralaArchitectureRanks(input:unknown){
 const d=schema.parse(input),seen=new Set<string>();
 d.sources.forEach((s,i)=>{const p=KERALA_ARCHITECTURE_SOURCE_PINS[i];if(s.phase!==p.phase||s.label!==p.label||s.publishedOn!==p.publishedOn||s.url!==p.url||s.sourceSha256!==p.sourceSha256||s.recordCount!==p.recordCount||d.records.filter(r=>r.phase===s.phase).length!==p.recordCount)throw new Error('Unverified architecture phase source');});
 for(const r of d.records){const expected=KERALA_ARCHITECTURE_SOURCE_CELLS[r.id],actual=[r.phase,r.collegeCode,r.collegeName,r.typeCode,r.category,r.rankRaw,r.page,r.tableRow,r.tableColumn];if(seen.has(r.id)||!expected||expected.some((v,i)=>v!==actual[i])||r.id!==[r.phase,r.page,r.tableRow,r.tableColumn].join(':'))throw new Error('Unverified architecture last-rank source cell');seen.add(r.id);}
 return d;
}
export const keralaArchitectureData=parseKeralaArchitectureRanks(source);
