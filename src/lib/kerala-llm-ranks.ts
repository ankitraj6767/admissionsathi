import 'server-only';
import {z} from 'zod';
import source from '../../data/verified/kerala-2026-llm-second-phase-last-ranks.json';
import {KERALA_LLM_SOURCE_CELLS} from './kerala-llm-source-cells';
import {KERALA_LLM_SOURCE,KERALA_LLM_PORTAL,KERALA_LLM_COURSES,KERALA_LLM_CATEGORIES} from './kerala-llm-filters';
const entry=z.object({id:z.string(),course:z.enum(KERALA_LLM_COURSES),collegeCode:z.string().min(1),collegeName:z.string().min(1),typeCode:z.enum(['G','S']),category:z.enum(KERALA_LLM_CATEGORIES),rankRaw:z.string().regex(/^[1-9]\d*$/),page:z.number().int().min(1).max(3),tableRow:z.number().int().positive(),tableColumn:z.number().int().min(4).max(16)}).strict();
const schema=z.object({year:z.literal(2026),phase:z.literal('Second Phase Allotment'),publishedOn:z.literal('2026-11-30'),issuer:z.literal('Office of the Commissioner for Entrance Examinations, Thiruvananthapuram'),metric:z.literal('Last Rank'),scope:z.literal('9 printed LL.M programme headings; Type G and S; 13 named category columns, excluding Other Categories'),reviewedOn:z.literal('2026-12-26'),source:z.literal(KERALA_LLM_SOURCE),portal:z.literal(KERALA_LLM_PORTAL),sourceSha256:z.literal('83cfaf76e20c3dc2f633d390d1eb01d830a64c25f44193b81376f377be821978'),records:z.array(entry).length(Object.keys(KERALA_LLM_SOURCE_CELLS).length)}).strict();
export function parseKeralaLlmRanks(input:unknown){
 const d=schema.parse(input),seen=new Set<string>();
 for(const r of d.records){const expected=KERALA_LLM_SOURCE_CELLS[r.id],actual=[r.course,r.collegeCode,r.collegeName,r.typeCode,r.category,r.rankRaw,r.page,r.tableRow,r.tableColumn];if(seen.has(r.id)||!expected||expected.some((v,i)=>v!==actual[i])||r.id!==[r.page,r.tableRow,r.tableColumn].join(':'))throw new Error('Unverified Kerala LL.M last-rank source cell');seen.add(r.id);}
 return d;
}
export const keralaLlmData=parseKeralaLlmRanks(source);
