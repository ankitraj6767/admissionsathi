import 'server-only';
import {z} from 'zod';
import source from '../../data/verified/kerala-2026-pg-dental-second-phase-last-ranks.json';
import {KERALA_PG_DENTAL_SOURCE_CELLS} from './kerala-pg-dental-source-cells';
import {KERALA_PG_DENTAL_SOURCE,KERALA_PG_DENTAL_PORTAL,KERALA_PG_DENTAL_COURSES,KERALA_PG_DENTAL_CATEGORIES} from './kerala-pg-dental-filters';
const entry=z.object({id:z.string(),course:z.enum(KERALA_PG_DENTAL_COURSES),collegeCode:z.string().min(1),collegeName:z.string().min(1),typeCode:z.enum(['G','S']),category:z.enum(KERALA_PG_DENTAL_CATEGORIES),rankRaw:z.string().regex(/^[1-9]\d*$/),page:z.number().int().min(1).max(7),tableRow:z.number().int().positive(),tableColumn:z.number().int().min(4).max(16)}).strict();
const schema=z.object({year:z.literal(2026),phase:z.literal('Second Phase Allotment'),publishedOn:z.literal('2026-09-25'),issuer:z.literal('Office of the Commissioner for Entrance Examinations, Thiruvananthapuram'),metric:z.literal('Last Rank'),scope:z.literal('9 printed PG dental programme headings; Type G and S; 13 named category columns, excluding Other Categories'),reviewedOn:z.literal('2026-12-26'),source:z.literal(KERALA_PG_DENTAL_SOURCE),portal:z.literal(KERALA_PG_DENTAL_PORTAL),sourceSha256:z.literal('cd560bcd5e5bf0570ca38caf985924e996a423c19a8943a84c5ffbc2eae6fa8f'),records:z.array(entry).length(Object.keys(KERALA_PG_DENTAL_SOURCE_CELLS).length)}).strict();
export function parseKeralaPgDentalRanks(input:unknown){
 const d=schema.parse(input),seen=new Set<string>();
 for(const r of d.records){const expected=KERALA_PG_DENTAL_SOURCE_CELLS[r.id],actual=[r.course,r.collegeCode,r.collegeName,r.typeCode,r.category,r.rankRaw,r.page,r.tableRow,r.tableColumn];if(seen.has(r.id)||!expected||expected.some((v,i)=>v!==actual[i])||r.id!==[r.page,r.tableRow,r.tableColumn].join(':'))throw new Error('Unverified Kerala PG dental last-rank source cell');seen.add(r.id);}
 return d;
}
export const keralaPgDentalData=parseKeralaPgDentalRanks(source);
