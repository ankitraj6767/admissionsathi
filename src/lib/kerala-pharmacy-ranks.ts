import 'server-only';
import {z} from 'zod';
import source from '../../data/verified/kerala-2026-pharmacy-second-phase-last-ranks.json';
import {KERALA_PHARMACY_SOURCE_CELLS} from './kerala-pharmacy-source-cells';
import {KERALA_PHARMACY_SOURCE,KERALA_PHARMACY_PORTAL,KERALA_PHARMACY_CATEGORIES,KERALA_PHARMACY_COURSES} from './kerala-pharmacy-filters';
const entry=z.object({id:z.string(),course:z.enum(KERALA_PHARMACY_COURSES),collegeCode:z.string().min(1),collegeName:z.string().min(1),typeCode:z.enum(['G','S']),category:z.enum(KERALA_PHARMACY_CATEGORIES),rankRaw:z.string().regex(/^[1-9]\d*$/),page:z.number().int().min(1).max(4),tableRow:z.number().int().positive(),tableColumn:z.number().int().min(4).max(16)}).strict();
const schema=z.object({year:z.literal(2026),phase:z.literal('Second Phase Allotment'),publishedOn:z.literal('2026-08-10'),issuer:z.literal('Office of the Commissioner for Entrance Examinations, Thiruvananthapuram'),metric:z.literal('Last Rank'),scope:z.literal('B.Pharm, Type G and S, 13 printed category columns only'),reviewedOn:z.literal('2026-12-26'),source:z.literal(KERALA_PHARMACY_SOURCE),portal:z.literal(KERALA_PHARMACY_PORTAL),sourceSha256:z.literal('7dba67d4c51fe6233d05780cd002a69cd358596a5b1e81d62d7b85d6ea680a34'),courses:z.array(z.enum(KERALA_PHARMACY_COURSES)).length(KERALA_PHARMACY_COURSES.length),records:z.array(entry).length(Object.keys(KERALA_PHARMACY_SOURCE_CELLS).length)}).strict();
export function parseKeralaPharmacyRanks(input:unknown){
 const d=schema.parse(input),seen=new Set<string>();
 if(d.courses.some((c,i)=>c!==KERALA_PHARMACY_COURSES[i]))throw new Error('Unverified course scope');
 for(const r of d.records){const expected=KERALA_PHARMACY_SOURCE_CELLS[r.id],actual=[r.course,r.collegeCode,r.collegeName,r.typeCode,r.category,r.rankRaw,r.page,r.tableRow,r.tableColumn];if(seen.has(r.id)||!expected||expected.some((v,i)=>v!==actual[i])||r.id!==[r.page,r.tableRow,r.tableColumn].join(':'))throw new Error('Unverified Kerala pharmacy last-rank source cell');seen.add(r.id);}
 return d;
}
export const keralaPharmacyData=parseKeralaPharmacyRanks(source);
