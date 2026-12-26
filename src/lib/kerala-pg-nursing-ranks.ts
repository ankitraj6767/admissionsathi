import 'server-only';
import {z} from 'zod';
import source from '../../data/verified/kerala-2026-pg-nursing-second-phase-last-ranks.json';
import {KERALA_PG_NURSING_SOURCE_CELLS} from './kerala-pg-nursing-source-cells';
import {KERALA_PG_NURSING_SOURCE,KERALA_PG_NURSING_PORTAL,KERALA_PG_NURSING_COURSES,KERALA_PG_NURSING_CATEGORIES} from './kerala-pg-nursing-filters';
const entry=z.object({id:z.string(),course:z.enum(KERALA_PG_NURSING_COURSES),collegeCode:z.string().min(1),collegeName:z.string().min(1),typeCode:z.enum(['G','S']),category:z.enum(KERALA_PG_NURSING_CATEGORIES),rankRaw:z.string().regex(/^[1-9]\d*$/),page:z.number().int().min(1).max(5),tableRow:z.number().int().positive(),tableColumn:z.number().int().min(4).max(13)}).strict();
const schema=z.object({year:z.literal(2026),phase:z.literal('Second Phase Allotment'),publishedOn:z.literal('2026-10-14'),issuer:z.literal('Office of the Commissioner for Entrance Examinations, Thiruvananthapuram'),metric:z.literal('Last Rank'),scope:z.literal('5 printed PG nursing programme headings; Type G and S; 10 named category columns, excluding Other Categories'),reviewedOn:z.literal('2026-12-26'),source:z.literal(KERALA_PG_NURSING_SOURCE),portal:z.literal(KERALA_PG_NURSING_PORTAL),sourceSha256:z.literal('0bee0ce7934c6566de63f181b087e5e79692e3d60b97de8e854488ff4d1b3f03'),records:z.array(entry).length(Object.keys(KERALA_PG_NURSING_SOURCE_CELLS).length)}).strict();
export function parseKeralaPgNursingRanks(input:unknown){
 const d=schema.parse(input),seen=new Set<string>();
 for(const r of d.records){const expected=KERALA_PG_NURSING_SOURCE_CELLS[r.id],actual=[r.course,r.collegeCode,r.collegeName,r.typeCode,r.category,r.rankRaw,r.page,r.tableRow,r.tableColumn];if(seen.has(r.id)||!expected||expected.some((v,i)=>v!==actual[i])||r.id!==[r.page,r.tableRow,r.tableColumn].join(':'))throw new Error('Unverified Kerala PG nursing last-rank source cell');seen.add(r.id);}
 return d;
}
export const keralaPgNursingData=parseKeralaPgNursingRanks(source);
