import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/maharashtra-nursing-2025-26.json';
export const MAHA_NURSING_PATH='/maharashtra-nursing-historical-cutoffs';
export const MAHA_NURSING_SOURCE='https://cetcell.mahacet.org/wp-content/uploads/2026/06/FirstLst-UG.pdf';
export const MAHA_NURSING_PAIRED=['SC','ST','VJ','NT1','NT2','NT3','OBC','SEBC','EWS','OPEN'] as const;
export const MAHA_NURSING_LAST=['D1','D2','D3','PH'] as const;
const quotas=[...MAHA_NURSING_PAIRED,...MAHA_NURSING_LAST] as const;
const types=['GOVERNMENT/AIDED','PRIVATE'] as const;
const sml=z.string().regex(/^\d+(?:\.\d+)?$/),marks=z.string().regex(/^-?\d+(?:\.\d+)?$/);
const institution=z.object({page:z.number().int().min(22).max(36),sr:z.number().int().min(1).max(277),code:z.string().regex(/^\d{4}$/),name:z.string().min(1),instituteType:z.enum(types)});
const row=institution.extend({quota:z.enum(quotas),firstSml:sml.nullable(),lastSml:sml.nullable(),firstMarks:marks.nullable(),lastMarks:marks.nullable()}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Maharashtra State Common Entrance Test Cell'),cycle:z.literal('2025-2026'),course:z.literal('NURSING'),metric:z.literal('S-SML NUMBER; M-MARKS OBTAINED; F-FIRST; L-LAST'),source:z.literal(MAHA_NURSING_SOURCE),sourceSha256:z.literal('a75272ef1b6619fc9c41ee22311c609a9ff0d98f4425ad523a55410442a3a433'),sourcePages:z.array(z.number().int()).length(15),reviewedOn:z.literal('2026-12-28'),collegeCodes:z.literal(294),governmentInstitutions:z.literal(17),privateInstitutions:z.literal(277),fullyBlankInstitutions:z.literal(7),pairedRows:z.literal(1779),lastOnlyRows:z.literal(58),pairedBlank:z.literal(1161),lastBlank:z.literal(10),partialRows:z.literal(1),decimalSmlCells:z.literal(50),reconciledSlots:z.literal(11896),institutions:z.array(institution.extend({allBlank:z.boolean()}).strict()).length(294),records:z.array(row).length(1837)}).strict();
export function parseMahaNursing(input:unknown){
 const d=schema.parse(input),digest=createHash('sha256').update(JSON.stringify(d)).digest('hex');
 if(digest!=='178bda2fde310a971946f892977c7d0931125949a065c0eb99c251363cf6be1f')throw new Error('Maharashtra Nursing evidence changed');
 const codes=new Map(d.institutions.map(r=>[r.code,r])),keys=new Set<string>(),nonBlank=new Set<string>();
 if(codes.size!==d.collegeCodes||d.institutions.filter(r=>r.allBlank).length!==d.fullyBlankInstitutions)throw new Error('Invalid Nursing institutions');
 let paired=0,last=0,partial=0,decimals=0;
 for(const r of d.records){
  const inst=codes.get(r.code),k=JSON.stringify([r.code,r.quota]),pairedScope=MAHA_NURSING_PAIRED.some(v=>v===r.quota);
  if(!inst||inst.allBlank||inst.page!==r.page||inst.sr!==r.sr||inst.name!==r.name||inst.instituteType!==r.instituteType||keys.has(k)||(!pairedScope&&(r.instituteType!=='GOVERNMENT/AIDED'||r.firstSml!==null||r.firstMarks!==null)))throw new Error('Invalid Nursing source row');
  if(pairedScope){paired++;if([r.firstSml,r.lastSml,r.firstMarks,r.lastMarks].some(v=>v===null))partial++;}
  else {last++;if(r.lastSml===null||r.lastMarks===null)partial++;}
  decimals+=[r.firstSml,r.lastSml].filter(v=>v?.includes('.')).length;
  keys.add(k);nonBlank.add(r.code);
 }
 if(paired!==d.pairedRows||last!==d.lastOnlyRows||partial!==d.partialRows||decimals!==d.decimalSmlCells||nonBlank.size!==d.collegeCodes-d.fullyBlankInstitutions)throw new Error('Invalid Nursing source totals');
 return d;
}
export const mahaNursingData=parseMahaNursing(source);
export function queryMahaNursing(input:Record<string,string|string[]|undefined>){
 const instituteType=input.instituteType??'PRIVATE',quota=input.quota??'OPEN';
 const valid=<T extends string>(v:unknown,l:readonly T[]):v is T=>typeof v==='string'&&l.some(x=>x===v);
 if(!valid(instituteType,types))return null;
 const availableQuotas=instituteType==='PRIVATE'?MAHA_NURSING_PAIRED:quotas;
 if(!valid(quota,availableQuotas))return null;
 const pageRaw=input.page??'1';
 if(typeof pageRaw!=='string'||!/^\d{1,3}$/.test(pageRaw)||pageRaw.startsWith('0')||(input.course!==undefined&&input.course!=='NURSING'))return null;
 const page=Number(pageRaw),pageSize=24;
 const rows=mahaNursingData.records.filter(r=>r.instituteType===instituteType&&r.quota===quota).sort((a,b)=>a.name.localeCompare(b.name));
 const total=rows.length,totalPages=Math.max(1,Math.ceil(total/pageSize)),institutions=instituteType==='PRIVATE'?277:17;
 if(page>totalPages)return null;
 return {instituteType,quota,rows:rows.slice((page-1)*pageSize,page*pageSize),total,totalPages,page,institutions,blankRows:institutions-total,availableQuotas,lastOnly:MAHA_NURSING_LAST.some(v=>v===quota)};
}
