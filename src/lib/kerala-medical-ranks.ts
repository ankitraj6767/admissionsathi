import 'server-only';
import {z} from 'zod';
import source from '../../data/verified/kerala-2026-medical-second-phase-last-ranks.json';
import {KERALA_MEDICAL_SOURCE_CELLS} from './kerala-medical-source-cells';
import {KERALA_MEDICAL_SOURCE,KERALA_MEDICAL_PORTAL,KERALA_MEDICAL_ALLOTMENT,KERALA_MEDICAL_RANK_CONTEXT,KERALA_MEDICAL_CATEGORIES} from './kerala-medical-filters';
const entry=z.object({id:z.string(),course:z.enum(['MBBS','BDS']),collegeCode:z.string().min(1),collegeName:z.string().min(1),typeCode:z.literal('G'),category:z.enum(KERALA_MEDICAL_CATEGORIES),rankRaw:z.string().regex(/^[1-9]\d*$/),page:z.number().int().min(1).max(4),tableRow:z.number().int().positive(),tableColumn:z.number().int().min(4).max(16)}).strict();
const schema=z.object({year:z.literal(2026),phase:z.literal('Second Phase Allotment'),publishedOn:z.literal('2026-09-14'),issuer:z.literal('Office of the Commissioner for Entrance Examinations, Thiruvananthapuram'),metric:z.literal('Last Rank'),scope:z.literal('MBBS/BDS, source Type G, 13 printed category columns only'),reviewedOn:z.literal('2026-12-26'),source:z.literal(KERALA_MEDICAL_SOURCE),portal:z.literal(KERALA_MEDICAL_PORTAL),allotmentNotice:z.literal(KERALA_MEDICAL_ALLOTMENT),rankContext:z.literal(KERALA_MEDICAL_RANK_CONTEXT),sourceSha256:z.literal('f5a897f1f2029cef1ee1a226f7b7e1ff8848a04ee93b4597e1d3e09ba1f1fd3f'),records:z.array(entry).length(Object.keys(KERALA_MEDICAL_SOURCE_CELLS).length)}).strict();
export function parseKeralaMedicalRanks(input:unknown){
 const d=schema.parse(input),seen=new Set<string>();
 for(const r of d.records){const expected=KERALA_MEDICAL_SOURCE_CELLS[r.id],actual=[r.course,r.collegeCode,r.collegeName,r.typeCode,r.category,r.rankRaw,r.page,r.tableRow,r.tableColumn];if(seen.has(r.id)||!expected||expected.some((v,i)=>v!==actual[i])||r.id!==[r.page,r.tableRow,r.tableColumn].join(':'))throw new Error('Unverified Kerala medical last-rank source cell');seen.add(r.id);}
 return d;
}
export const keralaMedicalData=parseKeralaMedicalRanks(source);
