import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/mp-medical-2026-round1.json';
import {MP_MEDICAL_R1_SOURCE,MP_MEDICAL_R1_PORTAL,MP_MEDICAL_R1_COURSES,MP_MEDICAL_R1_TYPES,MP_MEDICAL_R1_DOMICILES,MP_MEDICAL_R1_CLASSES} from './mp-medical-round1-filters';
const air=z.number().int().min(1).max(3000000),score=z.number().int().min(1).max(720);
const row=z.object({id:z.string(),code:z.string().regex(/^[1-9]\d*$/),instituteType:z.enum(MP_MEDICAL_R1_TYPES),institute:z.string().min(1).max(500),course:z.enum(MP_MEDICAL_R1_COURSES),openingAir:air,closingAir:air,openingScore:score,closingScore:score,categoryClass:z.enum(MP_MEDICAL_R1_CLASSES),totalAllotted:z.number().int().positive(),domicile:z.enum(MP_MEDICAL_R1_DOMICILES),page:z.number().int().min(1).max(14),row:z.number().int().min(1).max(47)}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Directorate of Medical Education, Madhya Pradesh'),exam:z.literal('MP State Combined NEET UG Counselling 2026'),round:z.literal('First Round'),reportDate:z.literal('2026-08-24'),reviewedOn:z.literal('2026-12-28'),source:z.literal(MP_MEDICAL_R1_SOURCE),portal:z.literal(MP_MEDICAL_R1_PORTAL),sourceSha256:z.literal('e94e429301d81d668dfba23a7ec8d55a7f915def2e7965388775733ebfff4b39'),sourcePages:z.literal(14),sourceRows:z.literal(541),institutionCodes:z.literal(47),courseRows:z.object({MBBS:z.literal(441),BDS:z.literal(100)}).strict(),domicileRows:z.object({YES:z.literal(541)}).strict(),publishedTotalAllotted:z.literal(6169),records:z.array(row).length(541)}).strict();
const PAGE_ROWS=[47,47,47,47,39,36,41,37,47,37,38,39,30,9];
export function parseMpMedicalR1Ranks(input:unknown){
 const d=schema.parse(input),ids=new Set<string>(),keys=new Set<string>(),codes=new Map<string,string>();
 for(const r of d.records){
  const key=JSON.stringify([r.code,r.instituteType,r.course,r.categoryClass,r.domicile]);
  const nameKey=JSON.stringify([r.instituteType,r.institute]);
  if(r.id!==[r.page,r.row].join(':')||r.row>PAGE_ROWS[r.page-1]||r.openingAir>r.closingAir||r.openingScore<r.closingScore||ids.has(r.id)||keys.has(key)||(codes.has(r.code)&&codes.get(r.code)!==nameKey))throw new Error('Invalid MP Round 1 historical source row');
  ids.add(r.id);keys.add(key);codes.set(r.code,nameKey);
 }
 const digest=createHash('sha256').update(JSON.stringify(d.records.map(r=>[r.id,r.code,r.instituteType,r.institute,r.course,r.openingAir,r.closingAir,r.openingScore,r.closingScore,r.categoryClass,r.totalAllotted,r.domicile,r.page,r.row]))).digest('hex');
 if(digest!=='bf0567c9eff6c28f9d00b0a40e995bf5d48672f3aa1c721a217710d6a49c91b7')throw new Error('MP Round 1 evidence changed');
 return d;
}
export const mpMedicalR1Data=parseMpMedicalR1Ranks(source);
