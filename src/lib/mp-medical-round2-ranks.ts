import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/mp-medical-2026-revised-round2.json';
import {MP_MEDICAL_R2_SOURCE,MP_MEDICAL_R2_PORTAL,MP_MEDICAL_R2_COURSES,MP_MEDICAL_R2_TYPES,MP_MEDICAL_R2_DOMICILES,MP_MEDICAL_R2_CLASSES} from './mp-medical-round2-filters';
const air=z.number().int().min(1).max(3000000),score=z.number().int().min(1).max(720);
const row=z.object({id:z.string(),code:z.string().regex(/^[1-9]\d*$/),instituteType:z.enum(MP_MEDICAL_R2_TYPES),institute:z.string().min(1).max(500),course:z.enum(MP_MEDICAL_R2_COURSES),openingAir:air,closingAir:air,openingScore:score,closingScore:score,categoryClass:z.enum(MP_MEDICAL_R2_CLASSES),totalAllotted:z.number().int().positive(),domicile:z.enum(MP_MEDICAL_R2_DOMICILES),needToReport:z.literal('YES'),page:z.number().int().min(1).max(14),row:z.number().int().min(1).max(43)}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Directorate of Medical Education, Madhya Pradesh'),exam:z.literal('MP State Combined NEET UG Counselling 2026'),round:z.literal('Revised Second Round'),reportDate:z.literal('2026-09-11'),reviewedOn:z.literal('2026-12-28'),source:z.literal(MP_MEDICAL_R2_SOURCE),portal:z.literal(MP_MEDICAL_R2_PORTAL),sourceSha256:z.literal('524db770af19cf32dbb05139a012ac4655e476b8328c831d42d106b72da9cd88'),sourcePages:z.literal(14),sourceRows:z.literal(358),institutionCodes:z.literal(47),courseRows:z.object({MBBS:z.literal(266),BDS:z.literal(92)}).strict(),domicileRows:z.object({YES:z.literal(348),NO:z.literal(10)}).strict(),needToReportRows:z.object({YES:z.literal(358)}).strict(),publishedTotalAllotted:z.literal(2243),records:z.array(row).length(358)}).strict();
const PAGE_ROWS=[26,31,43,22,23,26,24,25,26,22,24,29,25,12];
export function parseMpMedicalR2Ranks(input:unknown){
 const d=schema.parse(input),ids=new Set<string>(),keys=new Set<string>(),codes=new Map<string,string>();
 for(const r of d.records){
  const key=JSON.stringify([r.code,r.instituteType,r.course,r.categoryClass,r.domicile,r.needToReport]);
  const nameKey=JSON.stringify([r.instituteType,r.institute]);
  if(r.id!==[r.page,r.row].join(':')||r.row>PAGE_ROWS[r.page-1]||r.openingAir>r.closingAir||r.openingScore<r.closingScore||ids.has(r.id)||keys.has(key)||(codes.has(r.code)&&codes.get(r.code)!==nameKey))throw new Error('Invalid MP revised Round 2 historical source row');
  ids.add(r.id);keys.add(key);codes.set(r.code,nameKey);
 }
 const digest=createHash('sha256').update(JSON.stringify(d.records.map(r=>[r.id,r.code,r.instituteType,r.institute,r.course,r.openingAir,r.closingAir,r.openingScore,r.closingScore,r.categoryClass,r.totalAllotted,r.domicile,r.needToReport,r.page,r.row]))).digest('hex');
 if(digest!=='9a262e07c99feb4d334a320c76cd78695f8a3fc186158d824f2f4fe60b937956')throw new Error('MP revised Round 2 evidence changed');
 return d;
}
export const mpMedicalR2Data=parseMpMedicalR2Ranks(source);
