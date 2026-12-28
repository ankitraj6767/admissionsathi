import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/maharashtra-pt-2025-26.json';
export const MAHA_PT_PATH='/maharashtra-pt-historical-cutoffs';
export const MAHA_PT_SOURCE='https://cetcell.mahacet.org/wp-content/uploads/2026/06/FirstLst-UG.pdf';
export const MAHA_PT_QUOTAS=['SC','ST','VJ','NT1','NT2','NT3','OBC','SEBC','EWS','OPEN','D1','D2','D3','PH','MKB','NRI'] as const;
const instituteTypes=['GOVERNMENT/AIDED','PRIVATE'] as const;
const air=z.number().int().min(1).max(3000000),marks=z.number().int().min(-720).max(720);
const row=z.object({page:z.union([z.literal(16),z.literal(17),z.literal(18),z.literal(19),z.literal(20)]),sr:z.number().int().min(1).max(108),code:z.string().regex(/^\d{4}$/),name:z.string().min(1),course:z.literal('P.T.'),instituteType:z.enum(instituteTypes),quota:z.enum(MAHA_PT_QUOTAS),firstAir:air.nullable(),lastAir:air,firstMarks:marks.nullable(),lastMarks:marks}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Maharashtra State Common Entrance Test Cell'),cycle:z.literal('2025-2026'),metric:z.literal('A-AIR NUMBER; M-MARKS OBTAINED; F-FIRST; L-LAST'),source:z.literal(MAHA_PT_SOURCE),sourceSha256:z.literal('a75272ef1b6619fc9c41ee22311c609a9ff0d98f4425ad523a55410442a3a433'),sourcePages:z.tuple([z.literal(16),z.literal(17),z.literal(18),z.literal(19),z.literal(20)]),reviewedOn:z.literal('2026-12-28'),collegeCodes:z.literal(112),pairedRows:z.literal(916),lastOnlyRows:z.literal(5),pairedBlank:z.literal(204),lastBlank:z.literal(667),reconciledNumericSlots:z.literal(5824),records:z.array(row).length(921)}).strict();
export function parseMahaPt(input:unknown){
 const d=schema.parse(input),digest=createHash('sha256').update(JSON.stringify(d)).digest('hex');
 if(digest!=='96fe76bc6c732ced4c1c113722104231da9b9e08241e09124e4eb949d1a2c630')throw new Error('Maharashtra P.T. evidence changed');
 const keys=new Set<string>(),colleges=new Map<string,string>();
 let paired=0,last=0;
 for(const r of d.records){
  const k=JSON.stringify([r.code,r.quota]),identity=JSON.stringify([r.course,r.name,r.page,r.sr]),pairedScope=MAHA_PT_QUOTAS.indexOf(r.quota)<10;
  if(keys.has(k)||(colleges.has(r.code)&&colleges.get(r.code)!==identity)||r.instituteType!==(r.page===16?'GOVERNMENT/AIDED':'PRIVATE')||(r.firstAir!==null)!==pairedScope||(r.firstMarks!==null)!==pairedScope)throw new Error('Invalid Maharashtra P.T. source row');
  if(r.firstAir!==null&&r.firstMarks!==null){if(r.firstAir>r.lastAir||r.firstMarks<r.lastMarks)throw new Error('Invalid paired rank/marks');paired++;}else last++;
  keys.add(k);colleges.set(r.code,identity);
 }
 if(paired!==d.pairedRows||last!==d.lastOnlyRows||colleges.size!==d.collegeCodes)throw new Error('Invalid source counts');
 return d;
}
export const mahaPtData=parseMahaPt(source);
export const MAHA_PT_DEFAULT={instituteType:'PRIVATE',quota:'OPEN'} as const;
export function queryMahaPt(input:Record<string,string|string[]|undefined>){
 if(input.course!==undefined&&input.course!=='P.T.')return null;
 const instituteType=input.instituteType??MAHA_PT_DEFAULT.instituteType,quota=input.quota??MAHA_PT_DEFAULT.quota;
 const valid=<T extends string>(v:unknown,l:readonly T[]):v is T=>typeof v==='string'&&l.some(x=>x===v);
 if(!valid(instituteType,instituteTypes)||!valid(quota,MAHA_PT_QUOTAS))return null;
 const pageRaw=input.page??'1';
 if(typeof pageRaw!=='string'||!/^\d{1,3}$/.test(pageRaw)||pageRaw.startsWith('0'))return null;
 const page=Number(pageRaw),pageSize=24;
 const rows=mahaPtData.records.filter(r=>r.instituteType===instituteType&&r.quota===quota).sort((a,b)=>a.name.localeCompare(b.name));
 const total=rows.length,totalPages=Math.max(1,Math.ceil(total/pageSize)),institutions=instituteType==='PRIVATE'?108:4;
 if(page>totalPages)return null;
 return {instituteType,quota,rows:rows.slice((page-1)*pageSize,page*pageSize),total,totalPages,page,institutions,blankRows:institutions-total,lastOnly:MAHA_PT_QUOTAS.indexOf(quota)>=10};
}
