import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/kerala-2026-pg-dental-first-phase-last-ranks.json';
export const KERALA_DENTAL_FIRST_PATH='/kerala-pg-dental-first-phase-historical-ranks';
export const KERALA_DENTAL_FIRST_SOURCE='https://cee.kerala.gov.in/mds2026/list/lastrank_final.pdf';
export const KERALA_DENTAL_FIRST_CATEGORIES=['SM','EZ','MU','BH','LA','DV','VK','BX','KN','KU','SC','ST','EW'] as const;
const rank=z.string().regex(/^(?:[1-9]\d*|-)$/);
const ranks=z.object({SM:rank,EZ:rank,MU:rank,BH:rank,LA:rank,DV:rank,VK:rank,BX:rank,KN:rank,KU:rank,SC:rank,ST:rank,EW:rank}).strict();
const row=z.object({page:z.number().int().min(1).max(7),tableRow:z.number().int().positive(),course:z.string().min(1),collegeCode:z.string().regex(/^[A-Z]{3}$/),collegeName:z.string().min(1),typeCode:z.enum(['G','S']),ranks,otherCategoriesRaw:z.string()}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Office of the Commissioner for Entrance Examinations, Thiruvananthapuram'),exam:z.literal('PG Dental Courses 2026'),phase:z.literal('First Phase Allotment'),metric:z.literal('Last Rank'),publishedOn:z.literal('2026-09-05'),reviewedOn:z.literal('2026-12-28'),source:z.literal(KERALA_DENTAL_FIRST_SOURCE),portal:z.literal('https://cee.kerala.gov.in/mds2026/last_rank'),sourceSha256:z.literal('721fdba5ec367778775a91a23e2aa8f5fcc7a02cac9111c5fe34032480832fa1'),sourcePages:z.literal(7),sourceRows:z.literal(120),collegeCodes:z.literal(20),programmeHeadings:z.literal(9),namedNumeric:z.literal(210),namedDashes:z.literal(1350),otherNonblank:z.literal(38),physicalCells:z.literal(2244),records:z.array(row).length(120)}).strict();
export function parseKeralaDentalFirst(input:unknown){
 const d=schema.parse(input),digest=createHash('sha256').update(JSON.stringify(d)).digest('hex');
 if(digest!=='0f96c561749b3bba48fe8856f80dc2412b58ec8423e24bae42dde3ca9b44b4fe')throw new Error('Kerala PG Dental First Phase evidence changed');
 const keys=new Set<string>(),coords=new Set<string>();
 let numeric=0,dashes=0,other=0;
 for(const r of d.records){
  const k=JSON.stringify([r.course,r.collegeCode]),coord=`${r.page}:${r.tableRow}`;
  if(keys.has(k)||coords.has(coord))throw new Error('Duplicate Kerala PG Dental First Phase source row');
  keys.add(k);coords.add(coord);
  for(const v of Object.values(r.ranks))if(v==='-')dashes++;else numeric++;
  if(r.otherCategoriesRaw)other++;
 }
 if(numeric!==d.namedNumeric||dashes!==d.namedDashes||other!==d.otherNonblank)throw new Error('Kerala PG Dental First Phase evidence count mismatch');
 return d;
}
export const keralaDentalFirstData=parseKeralaDentalFirst(source);
export const KERALA_DENTAL_FIRST_COURSES=[...new Set(keralaDentalFirstData.records.map(r=>r.course))].sort();
export const KERALA_DENTAL_FIRST_DEFAULT={course:'Conservative Dentistry and Endodontics',category:'SM',typeCode:'all'} as const;
export function queryKeralaDentalFirst(input:Record<string,string|string[]|undefined>){
 const course=input.course??KERALA_DENTAL_FIRST_DEFAULT.course,category=input.category??KERALA_DENTAL_FIRST_DEFAULT.category,typeCode=input.typeCode??'all';
 const valid=<T extends string>(v:unknown,l:readonly T[]):v is T=>typeof v==='string'&&l.some(x=>x===v);
 if(!valid(course,KERALA_DENTAL_FIRST_COURSES)||!valid(category,KERALA_DENTAL_FIRST_CATEGORIES)||!valid(typeCode,['all','G','S'] as const))return null;
 const scoped=keralaDentalFirstData.records.filter(r=>r.course===course&&(typeCode==='all'||r.typeCode===typeCode));
 const numeric=scoped.filter(r=>r.ranks[category]!=='-').sort((a,b)=>a.collegeName.localeCompare(b.collegeName));
 return {course,category,typeCode,scopedRows:scoped.length,numericRows:numeric.map(r=>({...r,rankRaw:r.ranks[category]})),dashes:scoped.length-numeric.length};
}
