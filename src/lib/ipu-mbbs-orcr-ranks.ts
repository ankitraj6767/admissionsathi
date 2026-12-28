import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/ipu-mbbs-2026-orcr.json';
export const IPU_MBBS_PATH='/ipu-mbbs-historical-ranks';
export const IPU_MBBS_SOURCE='https://admissions.nic.in/admiss/admissions/orcrjacd/116302621';
const quota=['All India','Home State','Other State'] as const;
const categories=['BC Defence','BC PH','EWS','Indian Army','OBC','Open','Open Defence','Open PH','SC','SC Defence','SC PH','ST'] as const;
const rank=z.number().int().positive().max(3000000);
const pdfEvidence=z.object({code:z.string(),legend:z.string(),printedMinRank:rank,printedMaxRank:rank,minAnnotation:z.string(),maxAnnotation:z.string(),printed:z.string().min(1)}).strict();
const row=z.object({serial:z.number().int().min(1).max(96),round:z.number().int().min(1).max(4),institute:z.string().min(1),programme:z.literal('Bachelor of Medicine & Bachelor of Surgery (MBBS)'),quota:z.enum(quota),category:z.enum(categories),gender:z.literal('Both'),openingRank:rank,closingRank:rank,pdfEvidence:pdfEvidence.nullable()}).strict();
const document=z.object({round:z.number().int().min(1).max(3),listedOn:z.string(),source:z.string().url(),sha256:z.string().regex(/^[a-f0-9]{64}$/),matchedRows:z.number().int().positive(),reconciledCells:z.number().int().positive()}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Guru Gobind Singh Indraprastha University'),academicCycle:z.literal('2026-27'),programmeCode:z.literal(103),metric:z.literal('Opening Rank / Closing Rank (ORCR source columns)'),source:z.literal(IPU_MBBS_SOURCE),archive:z.literal('https://ipu.admissions.nic.in/cut-off-2026-27/'),reviewedOn:z.literal('2026-12-28'),sourceRows:z.literal(96),tableCells:z.literal(864),pdfMatchedRows:z.literal(73),pdfReconciledCells:z.literal(141),annotatedRows:z.literal(15),reversedPdfRows:z.literal(1),documents:z.array(document).length(3),records:z.array(row).length(96)}).strict();
export function parseIpuMbbs(input:unknown){
 const d=schema.parse(input),digest=createHash('sha256').update(JSON.stringify(d)).digest('hex');
 if(digest!=='8c7f3d0ab871217c870b9572cfba0553a820ee66f53222b97f249987661a4e45')throw new Error('GGSIPU MBBS evidence changed');
 const keys=new Set<string>();let matched=0,annotated=0,reversed=0;
 for(const [i,r] of d.records.entries()){
  const k=JSON.stringify([r.round,r.institute,r.quota,r.category,r.gender]);
  if(r.serial!==i+1||keys.has(k)||r.openingRank>r.closingRank||(r.round<=3)!==(r.pdfEvidence!==null))throw new Error('Invalid GGSIPU source record');
  keys.add(k);
  if(r.pdfEvidence){
   const p=r.pdfEvidence;matched++;
   if(Math.min(p.printedMinRank,p.printedMaxRank)!==r.openingRank||Math.max(p.printedMinRank,p.printedMaxRank)!==r.closingRank)throw new Error('Unmatched source endpoints');
   if(p.minAnnotation||p.maxAnnotation)annotated++;
   if(p.printedMinRank>p.printedMaxRank)reversed++;
  }
 }
 if(matched!==d.pdfMatchedRows||annotated!==d.annotatedRows||reversed!==d.reversedPdfRows)throw new Error('GGSIPU source count mismatch');
 return d;
}
export const ipuMbbsData=parseIpuMbbs(source);
export function queryIpuMbbs(input:Record<string,string|string[]|undefined>){
 const round=input.round??'1',q=input.quota??'Home State',category=input.category??'Open';
 const valid=<T extends string>(v:unknown,l:readonly T[]):v is T=>typeof v==='string'&&l.some(x=>x===v);
 if(!valid(round,['1','2','3','4'] as const)||!valid(q,quota)||!valid(category,categories)||(input.gender!==undefined&&input.gender!=='Both'))return null;
 const roundNo=Number(round),roundRows=ipuMbbsData.records.filter(r=>r.round===roundNo);
 const rows=roundRows.filter(r=>r.quota===q&&r.category===category).sort((a,b)=>a.institute.localeCompare(b.institute));
 return {round,quota:q,category,gender:'Both',rows,roundRows:roundRows.length,quotaOptions:quota,categories,document:ipuMbbsData.documents.find(d=>d.round===roundNo)};
}
