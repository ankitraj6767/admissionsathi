import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/maharashtra-private-medical-2025-26.json';
export const MAHA_PRIVATE_MEDICAL_PATH='/maharashtra-private-medical-historical-cutoffs';
export const MAHA_PRIVATE_MEDICAL_SOURCE='https://cetcell.mahacet.org/wp-content/uploads/2026/06/FirstLst-UG.pdf';
export const MAHA_PRIVATE_MEDICAL_QUOTAS=['SC','ST','VJ','NT1','NT2','NT3','OBC','SEBC','EWS','OPEN','D1','D2','D3','PH','MKB','NRI'] as const;
const courses=['M.B.B.S.','B.D.S.'] as const;
const air=z.number().int().min(1).max(3000000),marks=z.number().int().min(0).max(720);
const row=z.object({page:z.union([z.literal(3),z.literal(5)]),sr:z.number().int().min(1).max(25),code:z.string().regex(/^\d{5}$/),name:z.string().min(1),course:z.enum(courses),quota:z.enum(MAHA_PRIVATE_MEDICAL_QUOTAS),firstAir:air.nullable(),lastAir:air,firstMarks:marks.nullable(),lastMarks:marks}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Maharashtra State Common Entrance Test Cell'),cycle:z.literal('2025-2026'),metric:z.literal('A-AIR NUMBER; M-MARKS OBTAINED; F-FIRST; L-LAST'),source:z.literal(MAHA_PRIVATE_MEDICAL_SOURCE),sourceSha256:z.literal('a75272ef1b6619fc9c41ee22311c609a9ff0d98f4425ad523a55410442a3a433'),sourcePages:z.tuple([z.literal(3),z.literal(5)]),reviewedOn:z.literal('2026-12-28'),collegeCodes:z.literal(50),pairedRows:z.literal(422),lastOnlyRows:z.literal(49),pairedBlank:z.literal(78),lastBlank:z.literal(251),reconciledNumericSlots:z.literal(2600),records:z.array(row).length(471)}).strict();
export function parseMahaPrivateMedical(input:unknown){
 const d=schema.parse(input),digest=createHash('sha256').update(JSON.stringify(d)).digest('hex');
 if(digest!=='95f1c20c626dd0f714ac6bb4640bb76e9ee2bcda711a8bf69b590ad4749e9fd6')throw new Error('Maharashtra private medical evidence changed');
 const keys=new Set<string>(),colleges=new Map<string,string>();
 let paired=0,last=0;
 for(const r of d.records){
  const k=JSON.stringify([r.code,r.quota]),identity=JSON.stringify([r.course,r.name,r.page,r.sr]),pairedScope=MAHA_PRIVATE_MEDICAL_QUOTAS.indexOf(r.quota)<10;
  if(keys.has(k)||(colleges.has(r.code)&&colleges.get(r.code)!==identity)||r.course!==(r.page===3?'M.B.B.S.':'B.D.S.')||(r.firstAir!==null)!==pairedScope||(r.firstMarks!==null)!==pairedScope)throw new Error('Invalid Maharashtra private medical source row');
  if(r.firstAir!==null&&r.firstMarks!==null){if(r.firstAir>r.lastAir||r.firstMarks<r.lastMarks)throw new Error('Invalid paired rank/marks');paired++;}else last++;
  keys.add(k);colleges.set(r.code,identity);
 }
 if(paired!==d.pairedRows||last!==d.lastOnlyRows||colleges.size!==d.collegeCodes)throw new Error('Invalid source counts');
 return d;
}
export const mahaPrivateMedicalData=parseMahaPrivateMedical(source);
export const MAHA_PRIVATE_MEDICAL_DEFAULT={course:'M.B.B.S.',quota:'OPEN'} as const;
export function queryMahaPrivateMedical(input:Record<string,string|string[]|undefined>){
 const course=input.course??MAHA_PRIVATE_MEDICAL_DEFAULT.course,quota=input.quota??MAHA_PRIVATE_MEDICAL_DEFAULT.quota;
 const valid=<T extends string>(v:unknown,l:readonly T[]):v is T=>typeof v==='string'&&l.some(x=>x===v);
 if(!valid(course,courses)||!valid(quota,MAHA_PRIVATE_MEDICAL_QUOTAS))return null;
 const rows=mahaPrivateMedicalData.records.filter(r=>r.course===course&&r.quota===quota).sort((a,b)=>a.name.localeCompare(b.name));
 return {course,quota,rows,blankRows:25-rows.length,lastOnly:MAHA_PRIVATE_MEDICAL_QUOTAS.indexOf(quota)>=10};
}
