import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/maharashtra-bums-allied-2025-26.json';
export const MAHA_BUMS_ALLIED_PATH='/maharashtra-bums-allied-historical-cutoffs';
export const MAHA_BUMS_ALLIED_SOURCE='https://cetcell.mahacet.org/wp-content/uploads/2026/06/FirstLst-UG.pdf';
export const MAHA_BUMS_ALLIED_QUOTAS=['SC','ST','VJ','NT1','NT2','NT3','OBC','SEBC','EWS','OPEN','D1','D2','D3','PH','MKB','NRI'] as const;
export const MAHA_BUMS_ALLIED_COURSES=['B.U.M.S.','O.T.','B.A.S.L.P.'] as const;
const types=['GOVERNMENT/AIDED','PRIVATE'] as const;
const air=z.number().int().min(1).max(3000000),marks=z.number().int().min(-720).max(720);
const row=z.object({page:z.union([z.literal(15),z.literal(21)]),sr:z.number().int().min(1).max(5),code:z.string().regex(/^\d{4}$/),name:z.string().min(1),course:z.enum(MAHA_BUMS_ALLIED_COURSES),instituteType:z.enum(types),quota:z.enum(MAHA_BUMS_ALLIED_QUOTAS),firstAir:air.nullable(),lastAir:air,firstMarks:marks.nullable(),lastMarks:marks.nullable()}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Maharashtra State Common Entrance Test Cell'),cycle:z.literal('2025-2026'),metric:z.literal('A-AIR NUMBER; M-MARKS OBTAINED; F-FIRST; L-LAST'),source:z.literal(MAHA_BUMS_ALLIED_SOURCE),sourceSha256:z.literal('a75272ef1b6619fc9c41ee22311c609a9ff0d98f4425ad523a55410442a3a433'),sourcePages:z.tuple([z.literal(15),z.literal(21)]),reviewedOn:z.literal('2026-12-28'),collegeCodes:z.literal(14),pairedRows:z.literal(55),lastOnlyRows:z.literal(11),pairedBlank:z.literal(85),lastBlank:z.literal(73),reconciledNumericSlots:z.literal(728),partialMarks:z.literal(1),records:z.array(row).length(66)}).strict();
export function parseMahaBumsAllied(input:unknown){
 const d=schema.parse(input),digest=createHash('sha256').update(JSON.stringify(d)).digest('hex');
 if(digest!=='b5e94d2bc0729ded595c1559a844370b891b1f2f2a7a3e381e8ceaee3ea67366')throw new Error('Maharashtra BUMS/allied evidence changed');
 const keys=new Set<string>(),colleges=new Map<string,string>();let paired=0,last=0,partial=0;
 for(const r of d.records){
  const k=JSON.stringify([r.code,r.quota]),identity=JSON.stringify([r.course,r.instituteType,r.name,r.page,r.sr]),pairedScope=MAHA_BUMS_ALLIED_QUOTAS.indexOf(r.quota)<10;
  if(keys.has(k)||(colleges.has(r.code)&&colleges.get(r.code)!==identity)||(r.course==='B.U.M.S.')!==(r.page===15)||(r.instituteType==='PRIVATE'&&r.course!=='B.U.M.S.')||(r.firstAir!==null)!==pairedScope||(!pairedScope&&r.firstMarks!==null))throw new Error('Invalid BUMS/allied source row');
  if(r.firstAir!==null){if(r.firstAir>r.lastAir||(r.firstMarks!==null&&r.lastMarks!==null&&r.firstMarks<r.lastMarks))throw new Error('Invalid paired values');paired++;if(r.firstMarks===null||r.lastMarks===null)partial++;}else {last++;if(r.lastMarks===null)partial++;}
  keys.add(k);colleges.set(r.code,identity);
 }
 if(paired!==d.pairedRows||last!==d.lastOnlyRows||partial!==d.partialMarks||colleges.size!==d.collegeCodes)throw new Error('Invalid BUMS/allied counts');
 return d;
}
export const mahaBumsAlliedData=parseMahaBumsAllied(source);
export const MAHA_BUMS_ALLIED_DEFAULT={course:'B.U.M.S.',instituteType:'PRIVATE',quota:'OPEN'} as const;
export function queryMahaBumsAllied(input:Record<string,string|string[]|undefined>){
 const course=input.course??MAHA_BUMS_ALLIED_DEFAULT.course,instituteType=input.instituteType??(course==='B.U.M.S.'?'PRIVATE':'GOVERNMENT/AIDED'),quota=input.quota??'OPEN';
 const valid=<T extends string>(v:unknown,l:readonly T[]):v is T=>typeof v==='string'&&l.some(x=>x===v);
 if(!valid(course,MAHA_BUMS_ALLIED_COURSES)||!valid(instituteType,types)||!valid(quota,MAHA_BUMS_ALLIED_QUOTAS)||(course!=='B.U.M.S.'&&instituteType==='PRIVATE'))return null;
 const institutions=course==='B.U.M.S.'?(instituteType==='PRIVATE'?5:3):course==='O.T.'?4:2;
 const rows=mahaBumsAlliedData.records.filter(r=>r.course===course&&r.instituteType===instituteType&&r.quota===quota).sort((a,b)=>a.name.localeCompare(b.name));
 return {course,instituteType,quota,rows,institutions,blankRows:institutions-rows.length,lastOnly:MAHA_BUMS_ALLIED_QUOTAS.indexOf(quota)>=10};
}
