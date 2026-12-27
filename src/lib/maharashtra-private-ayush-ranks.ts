import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/maharashtra-private-ayush-2025-26.json';
export const MAHA_PRIVATE_AYUSH_PATH='/maharashtra-private-ayush-historical-cutoffs';
export const MAHA_PRIVATE_AYUSH_SOURCE='https://cetcell.mahacet.org/wp-content/uploads/2026/06/FirstLst-UG.pdf';
export const MAHA_PRIVATE_AYUSH_QUOTAS=['SC','ST','VJ','NT1','NT2','NT3','OBC','SEBC','EWS','OPEN','D1','D2','D3','PH','MKB','NRI'] as const;
const courses=['B.A.M.S.','B.H.M.S.'] as const;
const air=z.number().int().min(1).max(3000000),marks=z.number().int().min(0).max(720);
const row=z.object({page:z.union([z.literal(7),z.literal(8),z.literal(9),z.literal(10),z.literal(11),z.literal(13),z.literal(14)]),sr:z.number().int().min(1).max(126),code:z.string().regex(/^\d{4}$/),name:z.string().min(1),course:z.enum(courses),quota:z.enum(MAHA_PRIVATE_AYUSH_QUOTAS),firstAir:air.nullable(),lastAir:air,firstMarks:marks.nullable(),lastMarks:marks}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Maharashtra State Common Entrance Test Cell'),cycle:z.literal('2025-2026'),metric:z.literal('A-AIR NUMBER; M-MARKS OBTAINED; F-FIRST; L-LAST'),source:z.literal(MAHA_PRIVATE_AYUSH_SOURCE),sourceSha256:z.literal('a75272ef1b6619fc9c41ee22311c609a9ff0d98f4425ad523a55410442a3a433'),sourcePages:z.tuple([z.literal(7),z.literal(8),z.literal(9),z.literal(10),z.literal(11),z.literal(13),z.literal(14)]),reviewedOn:z.literal('2026-12-28'),collegeCodes:z.literal(181),pairedRows:z.literal(1487),lastOnlyRows:z.literal(181),pairedBlank:z.literal(323),lastBlank:z.literal(905),reconciledNumericSlots:z.literal(9412),records:z.array(row).length(1668)}).strict();
export function parseMahaPrivateAyush(input:unknown){
 const d=schema.parse(input),digest=createHash('sha256').update(JSON.stringify(d)).digest('hex');
 if(digest!=='675d02b8a08be19f42d8042471f587390496ba8981f066eb522946b5da978f38')throw new Error('Maharashtra private AYUSH evidence changed');
 const keys=new Set<string>(),colleges=new Map<string,string>();
 let paired=0,last=0;
 for(const r of d.records){
  const k=JSON.stringify([r.code,r.quota]),identity=JSON.stringify([r.course,r.name,r.page,r.sr]),pairedScope=MAHA_PRIVATE_AYUSH_QUOTAS.indexOf(r.quota)<10;
  if(keys.has(k)||(colleges.has(r.code)&&colleges.get(r.code)!==identity)||r.course!==(r.page<=11?'B.A.M.S.':'B.H.M.S.')||(r.firstAir!==null)!==pairedScope||(r.firstMarks!==null)!==pairedScope)throw new Error('Invalid Maharashtra private AYUSH source row');
  if(r.firstAir!==null&&r.firstMarks!==null){if(r.firstAir>r.lastAir||r.firstMarks<r.lastMarks)throw new Error('Invalid paired rank/marks');paired++;}else last++;
  keys.add(k);colleges.set(r.code,identity);
 }
 if(paired!==d.pairedRows||last!==d.lastOnlyRows||colleges.size!==d.collegeCodes)throw new Error('Invalid source counts');
 return d;
}
export const mahaPrivateAyushData=parseMahaPrivateAyush(source);
export const MAHA_PRIVATE_AYUSH_DEFAULT={course:'B.A.M.S.',quota:'OPEN'} as const;
export function queryMahaPrivateAyush(input:Record<string,string|string[]|undefined>){
 const course=input.course??MAHA_PRIVATE_AYUSH_DEFAULT.course,quota=input.quota??MAHA_PRIVATE_AYUSH_DEFAULT.quota;
 const valid=<T extends string>(v:unknown,l:readonly T[]):v is T=>typeof v==='string'&&l.some(x=>x===v);
 if(!valid(course,courses)||!valid(quota,MAHA_PRIVATE_AYUSH_QUOTAS))return null;
 const pageRaw=input.page??'1';
 if(typeof pageRaw!=='string'||!/^\d{1,3}$/.test(pageRaw)||pageRaw.startsWith('0'))return null;
 const page=Number(pageRaw),pageSize=24;
 const rows=mahaPrivateAyushData.records.filter(r=>r.course===course&&r.quota===quota).sort((a,b)=>a.name.localeCompare(b.name));
 const total=rows.length,totalPages=Math.max(1,Math.ceil(total/pageSize)),institutions=course==='B.A.M.S.'?126:55;
 if(page>totalPages)return null;
 return {course,quota,rows:rows.slice((page-1)*pageSize,page*pageSize),total,totalPages,page,institutions,blankRows:institutions-total,lastOnly:MAHA_PRIVATE_AYUSH_QUOTAS.indexOf(quota)>=10};
}
