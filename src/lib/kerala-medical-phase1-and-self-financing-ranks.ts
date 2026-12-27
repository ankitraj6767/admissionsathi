import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/kerala-2026-medical-phase1-and-phase2.json';
export const KERALA_MEDICAL_ADDITIONAL_PATH='/kerala-medical-first-phase-historical-ranks';
export const KERALA_MEDICAL_ADDITIONAL_CATEGORIES=['SM','EZ','MU','BH','LA','DV','VK','BX','KN','KU','SC','ST','EW'] as const;
const rank=z.string().regex(/^(?:[1-9]\d*|-)$/);
const ranks=z.object({SM:rank,EZ:rank,MU:rank,BH:rank,LA:rank,DV:rank,VK:rank,BX:rank,KN:rank,KU:rank,SC:rank,ST:rank,EW:rank}).strict();
const row=z.object({page:z.number().int().min(1).max(4),tableRow:z.number().int().positive(),course:z.enum(['MBBS','BDS']),collegeCode:z.string().regex(/^[A-Z]{3}$/),collegeName:z.string().min(1),typeCode:z.enum(['G','S']),ranks,otherCategoriesRaw:z.string()}).strict();
const report=z.object({key:z.enum(['phase1','phase2']),label:z.string(),publishedOn:z.string(),source:z.string().url(),sourceSha256:z.string().length(64),sourcePages:z.number().int().positive(),sourceRows:z.number().int().positive(),collegeCodes:z.number().int().positive(),namedNumeric:z.number().int().positive(),namedDashes:z.number().int().positive(),numericG:z.number().int().positive(),numericS:z.number().int().positive(),rowsG:z.number().int().positive(),rowsS:z.number().int().positive(),otherNonblank:z.number().int().positive(),physicalCells:z.number().int().positive(),records:z.array(row)}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Office of the Commissioner for Entrance Examinations, Thiruvananthapuram'),exam:z.literal('KEAM 2026 Medical Allotment'),metric:z.literal('Last Rank'),reviewedOn:z.literal('2026-12-28'),portal:z.literal('https://cee.kerala.gov.in/keam2026/last_rank'),phases:z.array(report).length(2)}).strict();
export function parseKeralaMedicalAdditional(input:unknown){
 const d=schema.parse(input),digest=createHash('sha256').update(JSON.stringify(d)).digest('hex');
 if(digest!=='4843b4bb7888b610c7ed0c42513150385fdca9906281a7939229711f4a17e417')throw new Error('Kerala medical phase evidence changed');
 for(const s of d.phases){
  const keys=new Set<string>(),coords=new Set<string>();
  let numericG=0,numericS=0,dashes=0,other=0,rowsG=0,rowsS=0;
  for(const r of s.records){
   const k=JSON.stringify([r.course,r.collegeCode]),coord=`${r.page}:${r.tableRow}`;
   if(keys.has(k)||coords.has(coord)||r.page>s.sourcePages)throw new Error('Invalid Kerala medical source row');
   keys.add(k);coords.add(coord);
   if(r.typeCode==='G')rowsG++;else rowsS++;
   for(const v of Object.values(r.ranks))if(v==='-')dashes++;else if(r.typeCode==='G')numericG++;else numericS++;
   if(r.otherCategoriesRaw)other++;
  }
  if(s.records.length!==s.sourceRows||numericG!==s.numericG||numericS!==s.numericS||numericG+numericS!==s.namedNumeric||dashes!==s.namedDashes||other!==s.otherNonblank||rowsG!==s.rowsG||rowsS!==s.rowsS)throw new Error('Kerala medical source count mismatch');
 }
 return d;
}
export const keralaMedicalAdditionalData=parseKeralaMedicalAdditional(source);
export const KERALA_MEDICAL_ADDITIONAL_DEFAULT={phase:'phase1',course:'MBBS',category:'SM',typeCode:'all'} as const;
export function queryKeralaMedicalAdditional(input:Record<string,string|string[]|undefined>){
 const phase=keralaMedicalAdditionalData.phases.find(p=>p.key===(input.phase??'phase1'));
 if(!phase)return null;
 const valid=<T extends string>(v:unknown,l:readonly T[]):v is T=>typeof v==='string'&&l.some(x=>x===v);
 const course=input.course??'MBBS',category=input.category??'SM',typeCode=input.typeCode??(phase.key==='phase2'?'S':'all');
 if(!valid(course,['MBBS','BDS'] as const)||!valid(category,KERALA_MEDICAL_ADDITIONAL_CATEGORIES)||!valid(typeCode,['all','G','S'] as const)||(phase.key==='phase2'&&typeCode!=='S'))return null;
 const scoped=phase.records.filter(r=>r.course===course&&(typeCode==='all'||r.typeCode===typeCode));
 const numeric=scoped.filter(r=>r.ranks[category]!=='-').sort((a,b)=>a.collegeName.localeCompare(b.collegeName));
 return {phase,course,category,typeCode,scopedRows:scoped.length,numericRows:numeric.map(r=>({...r,rankRaw:r.ranks[category]})),dashes:scoped.length-numeric.length};
}
