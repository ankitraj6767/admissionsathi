import 'server-only';
import {z} from 'zod';
import source from '../../data/verified/kerala-2026-ayush-allied-second-phase-last-ranks.json';
import {KERALA_AYUSH_ALLIED_SOURCE_CELLS} from './kerala-ayush-allied-source-cells';
import {KERALA_AYUSH_ALLIED_SOURCE,KERALA_AYUSH_ALLIED_PORTAL,KERALA_AYUSH_ALLIED_ALLOTMENT,KERALA_AYUSH_ALLIED_RANK_CONTEXT,KERALA_AYUSH_ALLIED_CATEGORIES,KERALA_AYUSH_ALLIED_COURSES} from './kerala-ayush-allied-filters';
const entry=z.object({id:z.string(),course:z.enum(KERALA_AYUSH_ALLIED_COURSES),collegeCode:z.string().min(1),collegeName:z.string().min(1),typeCode:z.enum(['G','S']),category:z.enum(KERALA_AYUSH_ALLIED_CATEGORIES),rankRaw:z.string().regex(/^[1-9]\d*$/),page:z.number().int().min(1).max(4),tableRow:z.number().int().positive(),tableColumn:z.number().int().min(4).max(16)}).strict();
const schema=z.object({year:z.literal(2026),phase:z.literal('Second Phase Allotment'),publishedOn:z.literal('2026-10-10'),issuer:z.literal('Office of the Commissioner for Entrance Examinations, Thiruvananthapuram'),metric:z.literal('Last Rank'),scope:z.literal('AYUSH/Medical Allied Courses, State quota, 13 printed category columns only; veterinary excluded'),reviewedOn:z.literal('2026-12-26'),source:z.literal(KERALA_AYUSH_ALLIED_SOURCE),portal:z.literal(KERALA_AYUSH_ALLIED_PORTAL),allotmentNotice:z.literal(KERALA_AYUSH_ALLIED_ALLOTMENT),rankContext:z.literal(KERALA_AYUSH_ALLIED_RANK_CONTEXT),sourceSha256:z.literal('580c81521fb01d7506b2c621e715c8c1b21a870f2229f66c6ca133fcae428d06'),courses:z.array(z.enum(KERALA_AYUSH_ALLIED_COURSES)).length(KERALA_AYUSH_ALLIED_COURSES.length),records:z.array(entry).length(Object.keys(KERALA_AYUSH_ALLIED_SOURCE_CELLS).length)}).strict();
export function parseKeralaAyushAlliedRanks(input:unknown){
 const d=schema.parse(input),seen=new Set<string>();
 if(d.courses.some((c,i)=>c!==KERALA_AYUSH_ALLIED_COURSES[i]))throw new Error('Unverified course scope');
 for(const r of d.records){const expected=KERALA_AYUSH_ALLIED_SOURCE_CELLS[r.id],actual=[r.course,r.collegeCode,r.collegeName,r.typeCode,r.category,r.rankRaw,r.page,r.tableRow,r.tableColumn];if(seen.has(r.id)||!expected||expected.some((v,i)=>v!==actual[i])||r.id!==[r.page,r.tableRow,r.tableColumn].join(':'))throw new Error('Unverified Kerala medical last-rank source cell');seen.add(r.id);}
 return d;
}
export const keralaAyushAlliedData=parseKeralaAyushAlliedRanks(source);
