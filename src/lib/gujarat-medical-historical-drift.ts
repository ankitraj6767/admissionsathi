import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/gujarat-2025-26-exact-rank-drift.json';
import {GUJARAT_MEDICAL_SOURCE,GUJARAT_MEDICAL_PORTAL,GUJARAT_MEDICAL_QUOTAS,GUJARAT_MEDICAL_CATEGORIES,parseGujaratMedicalFilters,type GujaratMedicalScope} from './gujarat-medical-closure-filters';

export const GUJARAT_DRIFT_PATH='/gujarat-medical-historical-drift';
export const GUJARAT_DRIFT_PRIOR_SOURCE='https://medadmgujarat.ncode.in/web/ug2025/Compiled_Closure_UG_2025-26.pdf?V=1';
export const GUJARAT_DRIFT_COURSES=['MEDICAL','DENTAL'] as const;
const rank=z.number().int().min(1).max(3000000);
const row=z.object({id:z.string(),course:z.enum(GUJARAT_DRIFT_COURSES),code:z.string().regex(/^[A-Z0-9]+$/),quota:z.enum(GUJARAT_MEDICAL_QUOTAS),category:z.enum(GUJARAT_MEDICAL_CATEGORIES),collegeName:z.string().min(1).max(600),rank2025:rank,rank2026:rank,page2025:z.number().int().min(1).max(3),row2025:z.number().int().min(1).max(56),page2026:z.number().int().min(1).max(5),row2026:z.number().int().min(1).max(55)}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Admission Committee for Professional Undergraduate Medical Educational Courses, Gujarat'),reviewedOn:z.literal('2026-12-28'),source2025:z.literal(GUJARAT_DRIFT_PRIOR_SOURCE),source2026:z.literal(GUJARAT_MEDICAL_SOURCE),portal:z.literal(GUJARAT_MEDICAL_PORTAL),source2025Sha256:z.literal('f40c64e0dfa53f6dfedd1b1c61da77aa657e7722c2592f0ac72831c726a9f7c0'),source2026Sha256:z.literal('a8d0a8149ebb67e5a7a701bddc293b08215110bcd5584579231ae81d84fcaf34'),priorPages:z.literal(3),priorRows:z.literal(146),priorCategoryCells:z.literal(730),priorCounts:z.object({published:z.literal(306),blankOrZero:z.literal(366),converted:z.literal(52),meritOnly:z.literal(6)}).strict(),priorSectionRows:z.object({MEDICAL:z.literal(111),DENTAL:z.literal(35)}).strict(),targetCompleteRecords:z.literal(564),exclusions:z.object({noPriorCompleteTriple:z.literal(15),labelConflict:z.literal(73),ayushOutOfScope:z.literal(254),priorOnly:z.literal(11)}).strict(),records:z.array(row).length(222)}).strict();
const priorPageRows=[55,56,35],currentPageRows=[50,44,17,33,55];
export function parseGujaratMedicalDrift(input:unknown){
 const d=schema.parse(input);
 const ids=new Set<string>(),keys=new Set<string>(),priorKeys=new Set<string>();
 for(const r of d.records){
  const key=[r.course,r.code,r.quota,r.category].join(':'),prior=[r.page2025,r.row2025,r.category].join(':');
  if(r.id!==[r.page2026,r.row2026,r.category].join(':')||r.row2025>priorPageRows[r.page2025-1]||r.row2026>currentPageRows[r.page2026-1]||ids.has(r.id)||keys.has(key)||priorKeys.has(prior))throw new Error('Invalid Gujarat retrospective match scope');
  ids.add(r.id);keys.add(key);priorKeys.add(prior);
 }
 const digest=createHash('sha256').update(JSON.stringify(d.records.map(r=>[r.id,r.course,r.code,r.quota,r.category,r.collegeName,r.rank2025,r.rank2026,r.page2025,r.row2025,r.page2026,r.row2026]))).digest('hex');
 if(digest!=='eb200da8bb38642cdd91ede7266a06731bd05e1710198c288e873317f73c393d')throw new Error('Gujarat retrospective evidence changed');
 return d;
}
export const gujaratMedicalDriftData=parseGujaratMedicalDrift(source);
export type GujaratMedicalDriftRow=z.infer<typeof row>;
export function parseGujaratDriftFilters(input:Record<string,string|string[]|undefined>){
 const scope=parseGujaratMedicalFilters(input);
 return scope&&(scope.course==='MEDICAL'||scope.course==='DENTAL')?scope:null;
}
export function gujaratDriftHref(scope:GujaratMedicalScope,page:number){
 return GUJARAT_DRIFT_PATH+'?'+new URLSearchParams({course:scope.course,quota:scope.quota,category:scope.category,page:String(page)}).toString();
}
export function queryGujaratDrift(rows:readonly GujaratMedicalDriftRow[],scope:GujaratMedicalScope,page:number){
 const matched=rows.filter(r=>r.course===scope.course&&r.quota===scope.quota&&r.category===scope.category).sort((a,b)=>a.collegeName.localeCompare(b.collegeName)||a.code.localeCompare(b.code));
 const diffs=matched.map(r=>r.rank2026-r.rank2025);
 const abs=diffs.map(Math.abs).sort((a,b)=>a-b);
 const middle=Math.floor(abs.length/2);
 const medianAbsoluteChange=abs.length?(abs.length%2?abs[middle]:(abs[middle-1]+abs[middle])/2):null;
 const pageCount=Math.max(1,Math.ceil(matched.length/24)),current=Math.min(pageCount,Math.max(1,page));
 return {rows:matched.slice((current-1)*24,current*24),page:current,pageCount,total:matched.length,earlier:diffs.filter(x=>x<0).length,equal:diffs.filter(x=>x===0).length,later:diffs.filter(x=>x>0).length,medianAbsoluteChange};
}
