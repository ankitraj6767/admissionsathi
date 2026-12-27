import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/kerala-2026-pg-nursing-first-phase-last-ranks.json';
export const KERALA_NURSING_FIRST_PATH='/kerala-pg-nursing-first-phase-historical-ranks';
export const KERALA_NURSING_FIRST_SOURCE='https://cee.kerala.gov.in/pgn2026/list/p1_lrank.pdf';
export const KERALA_NURSING_FIRST_CATEGORIES=['SM','EZ','MU','BH','LA','KU','BX','SC','ST','EW'] as const;
const rank=z.string().regex(/^(?:[1-9]\d*|-)$/);
const ranks=z.object({SM:rank,EZ:rank,MU:rank,BH:rank,LA:rank,KU:rank,BX:rank,SC:rank,ST:rank,EW:rank}).strict();
const row=z.object({page:z.number().int().min(1).max(6),tableRow:z.number().int().positive(),course:z.string().min(1),collegeCode:z.string().regex(/^[A-Z]{3}$/),collegeName:z.string().min(1),typeCode:z.enum(['G','S']),ranks,otherCategoriesRaw:z.string()}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Office of the Commissioner for Entrance Examinations, Thiruvananthapuram'),exam:z.literal('PG Nursing Course 2026'),phase:z.literal('First Phase Allotment'),metric:z.literal('Last Rank'),publishedOn:z.literal('2026-10-07'),reviewedOn:z.literal('2026-12-28'),source:z.literal(KERALA_NURSING_FIRST_SOURCE),portal:z.literal('https://cee.kerala.gov.in/pgn2026/last_rank'),sourceSha256:z.literal('f93d53e3d880de58cd9ba358ed533562bbbd01845602d8dbb155186fc3634fd7'),sourcePages:z.literal(6),sourceRows:z.literal(92),collegeCodes:z.literal(31),programmeHeadings:z.literal(5),namedNumeric:z.literal(161),namedDashes:z.literal(759),otherNonblank:z.literal(3),physicalCells:z.literal(1428),records:z.array(row).length(92)}).strict();
export function parseKeralaNursingFirst(input:unknown){
 const d=schema.parse(input),digest=createHash('sha256').update(JSON.stringify(d)).digest('hex');
 if(digest!=='be7058db254b516bedb72a02d288be15c392ab6f7c181beb632b1dabbeb9b339')throw new Error('Kerala PG Nursing First Phase evidence changed');
 const keys=new Set<string>(),coords=new Set<string>();
 let numeric=0,dashes=0,other=0;
 for(const r of d.records){
  const k=JSON.stringify([r.course,r.collegeCode]),coord=`${r.page}:${r.tableRow}`;
  if(keys.has(k)||coords.has(coord))throw new Error('Duplicate Kerala PG Nursing First Phase source row');
  keys.add(k);coords.add(coord);
  for(const v of Object.values(r.ranks))if(v==='-')dashes++;else numeric++;
  if(r.otherCategoriesRaw)other++;
 }
 if(numeric!==d.namedNumeric||dashes!==d.namedDashes||other!==d.otherNonblank)throw new Error('Kerala PG Nursing First Phase evidence count mismatch');
 return d;
}
export const keralaNursingFirstData=parseKeralaNursingFirst(source);
export const KERALA_NURSING_FIRST_COURSES=[...new Set(keralaNursingFirstData.records.map(r=>r.course))].sort();
export const KERALA_NURSING_FIRST_DEFAULT={course:'Child Health Nursing (Paediatric Nursing)',category:'SM',typeCode:'all'} as const;
export function queryKeralaNursingFirst(input:Record<string,string|string[]|undefined>){
 const course=input.course??KERALA_NURSING_FIRST_DEFAULT.course,category=input.category??KERALA_NURSING_FIRST_DEFAULT.category,typeCode=input.typeCode??'all';
 const valid=<T extends string>(v:unknown,l:readonly T[]):v is T=>typeof v==='string'&&l.some(x=>x===v);
 if(!valid(course,KERALA_NURSING_FIRST_COURSES)||!valid(category,KERALA_NURSING_FIRST_CATEGORIES)||!valid(typeCode,['all','G','S'] as const))return null;
 const scoped=keralaNursingFirstData.records.filter(r=>r.course===course&&(typeCode==='all'||r.typeCode===typeCode));
 const numeric=scoped.filter(r=>r.ranks[category]!=='-').sort((a,b)=>a.collegeName.localeCompare(b.collegeName));
 return {course,category,typeCode,scopedRows:scoped.length,numericRows:numeric.map(r=>({...r,rankRaw:r.ranks[category]})),dashes:scoped.length-numeric.length};
}
