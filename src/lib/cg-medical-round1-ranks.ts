import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/cg-medical-2026-round1-ranks.json';
import {CG_MEDICAL_SOURCE,CG_MEDICAL_PORTAL,CG_MEDICAL_COURSES,CG_MEDICAL_QUOTAS,CG_MEDICAL_CATEGORIES,CG_MEDICAL_SUBCATEGORIES,CG_MEDICAL_GENDERS} from './cg-medical-round1-filters';
const rank=z.number().int().min(1).max(3000000),score=z.number().int().min(1).max(720);
const row=z.object({id:z.string(),institute:z.string().min(1).max(500),course:z.enum(CG_MEDICAL_COURSES),quota:z.enum(CG_MEDICAL_QUOTAS),category:z.enum(CG_MEDICAL_CATEGORIES),subcategory:z.enum(CG_MEDICAL_SUBCATEGORIES),gender:z.enum(CG_MEDICAL_GENDERS),openingStateRank:rank,closingStateRank:rank,openingNeetScore:score,closingNeetScore:score,page:z.number().int().min(1).max(16),row:z.number().int().min(1).max(29)}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Directorate of Medical Education, Chhattisgarh'),exam:z.literal('Chhattisgarh NEET UG (MBBS/BDS) 2026'),round:z.literal('Round-1'),metric:z.literal('State rank'),reviewedOn:z.literal('2026-12-28'),source:z.literal(CG_MEDICAL_SOURCE),portal:z.literal(CG_MEDICAL_PORTAL),sourceSha256:z.literal('8fb9cc78f95cf533faf595ce258496f87bc7d4731b42d0a365fa80925376b083'),sourcePages:z.literal(16),sourceRows:z.literal(331),institutionLabels:z.literal(28),courseRows:z.object({MBBS:z.literal(269),BDS:z.literal(62)}).strict(),quotaRows:z.object({'Govt. Quota':z.literal(262),'Management Quota':z.literal(58),'NRI Quota':z.literal(10),'Jain Minority Quota':z.literal(1)}).strict(),categoryRows:z.object({UR:z.literal(121),OBC:z.literal(80),SC:z.literal(61),ST:z.literal(50),EWS:z.literal(15),'Special ST':z.literal(4)}).strict(),subcategoryRows:z.object({NO:z.literal(283),EX:z.literal(22),PH:z.literal(19),FF:z.literal(7)}).strict(),genderRows:z.object({Both:z.literal(196),Female:z.literal(135)}).strict(),records:z.array(row).length(331)}).strict();
const PAGE_ROWS=[26,17,17,17,22,17,25,27,17,26,20,20,17,29,27,7];
export function parseCgMedicalRanks(input:unknown){
 const d=schema.parse(input),ids=new Set<string>(),keys=new Set<string>();
 for(const r of d.records){
  const key=JSON.stringify([r.institute,r.course,r.quota,r.category,r.subcategory,r.gender]);
  if(r.id!==[r.page,r.row].join(':')||r.row>PAGE_ROWS[r.page-1]||r.openingStateRank>r.closingStateRank||r.openingNeetScore<r.closingNeetScore||ids.has(r.id)||keys.has(key))throw new Error('Invalid CG medical Round 1 historical source row');
  ids.add(r.id);keys.add(key);
 }
 const digest=createHash('sha256').update(JSON.stringify(d.records.map(r=>[r.id,r.institute,r.course,r.quota,r.category,r.subcategory,r.gender,r.openingStateRank,r.closingStateRank,r.openingNeetScore,r.closingNeetScore,r.page,r.row]))).digest('hex');
 if(digest!=='f5200f38496c9de3fa526c4eb672dcd9016646893f488553c985d85737443176')throw new Error('CG medical Round 1 evidence changed');
 return d;
}
export const cgMedicalData=parseCgMedicalRanks(source);
