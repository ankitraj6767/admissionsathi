import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/gujarat-2026-compiled-medical-closure.json';
import {GUJARAT_MEDICAL_SOURCE,GUJARAT_MEDICAL_PORTAL,GUJARAT_MEDICAL_COURSES,GUJARAT_MEDICAL_QUOTAS,GUJARAT_MEDICAL_CATEGORIES} from './gujarat-medical-closure-filters';

const record=z.object({id:z.string(),course:z.enum(GUJARAT_MEDICAL_COURSES),code:z.string().regex(/^[A-Z0-9]+$/),quota:z.enum(GUJARAT_MEDICAL_QUOTAS),collegeName:z.string().min(1).max(600),category:z.enum(GUJARAT_MEDICAL_CATEGORIES),percentile:z.string().regex(/^\d+(\.\d+)?$/).refine(v=>Number(v)>0&&Number(v)<=100),score:z.number().int().min(1).max(720),rank:z.number().int().min(1).max(3000000),page:z.number().int().min(1).max(13),row:z.number().int().min(1).max(55)}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Admission Committee for Professional Undergraduate Medical Educational Courses, Gujarat'),edition:z.literal('2026–27'),reviewedOn:z.literal('2026-12-28'),source:z.literal(GUJARAT_MEDICAL_SOURCE),portal:z.literal(GUJARAT_MEDICAL_PORTAL),sourceSha256:z.literal('a8d0a8149ebb67e5a7a701bddc293b08215110bcd5584579231ae81d84fcaf34'),sourcePages:z.literal(13),sourceRows:z.literal(443),sectionRows:z.object({MEDICAL:z.literal(111),DENTAL:z.literal(35),AYURVEDIC:z.literal(122),HOMEOPATHY:z.literal(175)}).strict(),categoryCells:z.literal(2215),counts:z.object({published:z.literal(564),blankOrZero:z.literal(1252),converted:z.literal(370),meritOnly:z.literal(29)}).strict(),records:z.array(record).length(564)}).strict();
const PAGE_ROWS=[50,44,17,33,55,46,41,30,28,28,26,24,21];
export function parseGujaratMedicalClosure(input:unknown){
 const data=schema.parse(input);
 const ids=new Set<string>(),scopeKeys=new Set<string>();
 for(const r of data.records){
  const key=[r.course,r.code,r.quota,r.category].join(':');
  if(r.id!==[r.page,r.row,r.category].join(':')||r.row>PAGE_ROWS[r.page-1]||ids.has(r.id)||scopeKeys.has(key))throw new Error('Invalid Gujarat historical closure source cell');
  ids.add(r.id);scopeKeys.add(key);
 }
 const digest=createHash('sha256').update(JSON.stringify(data.records.map(r=>[r.id,r.course,r.code,r.quota,r.collegeName,r.category,r.percentile,r.score,r.rank,r.page,r.row]))).digest('hex');
 if(digest!=='f4dba16d043d4274750967e762da047b2ec062c9e165011a30f87cc16a347e87')throw new Error('Gujarat historical closure evidence changed');
 return data;
}
export const gujaratMedicalData=parseGujaratMedicalClosure(source);
