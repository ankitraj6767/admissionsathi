import 'server-only';
import {z} from 'zod';
import source from '../../data/verified/kerala-2026-pg-medical-second-phase-last-ranks.json';
import {KERALA_PG_MEDICAL_SOURCE_CELLS} from './kerala-pg-medical-source-cells';
import {KERALA_PG_MEDICAL_SOURCE,KERALA_PG_MEDICAL_PORTAL,KERALA_PG_MEDICAL_COURSES,KERALA_PG_MEDICAL_CATEGORIES} from './kerala-pg-medical-filters';
const entry=z.object({id:z.string(),course:z.enum(KERALA_PG_MEDICAL_COURSES),collegeCode:z.string().min(1),collegeName:z.string().min(1),typeCode:z.enum(['G','S']),category:z.enum(KERALA_PG_MEDICAL_CATEGORIES),rankRaw:z.string().regex(/^[1-9]\d*$/),page:z.number().int().min(1).max(24),tableRow:z.number().int().positive(),tableColumn:z.number().int().min(4).max(14)}).strict();
const schema=z.object({year:z.literal(2026),phase:z.literal('Second Phase Allotment'),publishedOn:z.literal('2026-11-25'),issuer:z.literal('Office of the Commissioner for Entrance Examinations, Thiruvananthapuram'),metric:z.literal('Last Rank'),scope:z.literal('28 printed PG medical programme headings; Type G and S; 11 named category columns, excluding Other Categories'),reviewedOn:z.literal('2026-12-26'),source:z.literal(KERALA_PG_MEDICAL_SOURCE),portal:z.literal(KERALA_PG_MEDICAL_PORTAL),sourceSha256:z.literal('7040b1c76bd576b6c3eae55ea90442903310da260afa78572676b1b453dc027d'),records:z.array(entry).length(Object.keys(KERALA_PG_MEDICAL_SOURCE_CELLS).length)}).strict();
export function parseKeralaPgMedicalRanks(input:unknown){
 const d=schema.parse(input),seen=new Set<string>();
 for(const r of d.records){const expected=KERALA_PG_MEDICAL_SOURCE_CELLS[r.id],actual=[r.course,r.collegeCode,r.collegeName,r.typeCode,r.category,r.rankRaw,r.page,r.tableRow,r.tableColumn];if(seen.has(r.id)||!expected||expected.some((v,i)=>v!==actual[i])||r.id!==[r.page,r.tableRow,r.tableColumn].join(':'))throw new Error('Unverified Kerala PG medical last-rank source cell');seen.add(r.id);}
 return d;
}
export const keralaPgMedicalData=parseKeralaPgMedicalRanks(source);
