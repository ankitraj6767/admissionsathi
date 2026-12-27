import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/kerala-2026-pg-medical-first-phase-last-ranks.json';
export const KERALA_PG_FIRST_PATH='/kerala-pg-medical-first-phase-historical-ranks';
export const KERALA_PG_FIRST_SOURCE='https://cee.kerala.gov.in/pgm2026/list/lastrank_p1.pdf';
export const KERALA_PG_FIRST_CATEGORIES=['SM','EZ','MU','BH','LA','BX','KU','SC','ST','EW'] as const;
const rank=z.string().regex(/^(?:[1-9]\d*|-)$/);
const ranks=z.object({SM:rank,EZ:rank,MU:rank,BH:rank,LA:rank,BX:rank,KU:rank,SC:rank,ST:rank,EW:rank}).strict();
const row=z.object({page:z.number().int().min(1).max(25),tableRow:z.number().int().positive(),course:z.string().min(1),collegeCode:z.string().regex(/^[A-Z]{3}$/),collegeName:z.string().min(1),typeCode:z.enum(['G','S']),ranks,otherCategoriesRaw:z.string()}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Office of the Commissioner for Entrance Examinations, Thiruvananthapuram'),exam:z.literal('PG Medical Courses 2026'),phase:z.literal('First Phase Allotment'),metric:z.literal('Last Rank'),publishedOn:z.literal('2026-11-02'),reviewedOn:z.literal('2026-12-28'),source:z.literal(KERALA_PG_FIRST_SOURCE),portal:z.literal('https://cee.kerala.gov.in/pgm2026/last_rank'),sourceSha256:z.literal('77ea749344ca11b6358a5d2f627bd17a9580359a255d509fd3ecfc884a3c95d0'),sourcePages:z.literal(25),sourceRows:z.literal(379),collegeCodes:z.literal(30),programmeHeadings:z.literal(28),namedNumeric:z.literal(657),namedDashes:z.literal(3133),otherNonblank:z.literal(136),physicalCells:z.literal(5950),records:z.array(row).length(379)}).strict();
export function parseKeralaPgFirst(input:unknown){
 const d=schema.parse(input),digest=createHash('sha256').update(JSON.stringify(d)).digest('hex');
 if(digest!=='2f17c7470a013a040246e241fc940d3a581dbc7f74c6f7eecd6ac831e84edd7f')throw new Error('Kerala PG Medical First Phase evidence changed');
 const keys=new Set<string>(),coords=new Set<string>();
 let numeric=0,dashes=0,other=0;
 for(const r of d.records){
  const k=JSON.stringify([r.course,r.collegeCode]),coord=`${r.page}:${r.tableRow}`;
  if(keys.has(k)||coords.has(coord))throw new Error('Duplicate Kerala PG First Phase source row');
  keys.add(k);coords.add(coord);
  for(const v of Object.values(r.ranks))if(v==='-')dashes++;else numeric++;
  if(r.otherCategoriesRaw)other++;
 }
 if(numeric!==d.namedNumeric||dashes!==d.namedDashes||other!==d.otherNonblank)throw new Error('Kerala PG First Phase evidence count mismatch');
 return d;
}
export const keralaPgFirstData=parseKeralaPgFirst(source);
export const KERALA_PG_FIRST_COURSES=[...new Set(keralaPgFirstData.records.map(r=>r.course))].sort();
export const KERALA_PG_FIRST_DEFAULT={course:'M D General Medicine',category:'SM',typeCode:'all'} as const;
export function queryKeralaPgFirst(input:Record<string,string|string[]|undefined>){
 const course=input.course??KERALA_PG_FIRST_DEFAULT.course,category=input.category??KERALA_PG_FIRST_DEFAULT.category,typeCode=input.typeCode??'all';
 const valid=<T extends string>(v:unknown,l:readonly T[]):v is T=>typeof v==='string'&&l.some(x=>x===v);
 if(!valid(course,KERALA_PG_FIRST_COURSES)||!valid(category,KERALA_PG_FIRST_CATEGORIES)||!valid(typeCode,['all','G','S'] as const))return null;
 const scoped=keralaPgFirstData.records.filter(r=>r.course===course&&(typeCode==='all'||r.typeCode===typeCode));
 const numeric=scoped.filter(r=>r.ranks[category]!=='-').sort((a,b)=>a.collegeName.localeCompare(b.collegeName));
 return {course,category,typeCode,scopedRows:scoped.length,numericRows:numeric.map(r=>({...r,rankRaw:r.ranks[category]})),dashes:scoped.length-numeric.length};
}
