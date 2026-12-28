import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/ipu-ayush-2026-ranks.json';
export const IPU_AYUSH_PATH='/ipu-ayush-historical-ranks';
const round=z.number().int().min(1).max(3),programme=z.enum(['BAMS','BHMS']),programmeCode=z.union([z.literal(153),z.literal(154)]),rank=z.number().int().positive().max(3000000);
const scope=z.object({programme,programmeCode,round}).strict();
const record=scope.extend({institute:z.string().min(1),course:z.string().min(1),code:z.string().regex(/^[A-Z]{6}$/),legend:z.string().min(1),minRank:rank,maxRank:rank,minAnnotation:z.string(),maxAnnotation:z.string(),printed:z.string().min(1)}).strict();
const document=scope.extend({listedOn:z.string(),source:z.string().url(),sha256:z.string().regex(/^[a-f0-9]{64}$/),recordCount:z.number().int().positive(),reconciledCells:z.number().int().positive()}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Guru Gobind Singh Indraprastha University'),academicCycle:z.literal('2026-27'),metric:z.literal('Min Rank / Max Rank (PDF source columns)'),archive:z.literal('https://ipu.admissions.nic.in/cut-off-2026-27/'),reviewedOn:z.literal('2026-12-28'),recordCount:z.literal(20),reconciledCells:z.literal(104),tableCells:z.literal(58),legendCells:z.literal(46),annotatedRows:z.literal(5),reversedRows:z.literal(1),documents:z.array(document).length(3),records:z.array(record).length(20)}).strict();
export function parseIpuAyush(input:unknown){
 const d=schema.parse(input);
 if(createHash('sha256').update(JSON.stringify(d)).digest('hex')!=='e2ba0d7dd608923d5a173224f2f0b0bdc01b84f852bc726a770ad67c238e2fdf')throw new Error('AYUSH cutoff evidence changed');
 const keys=new Set<string>();let annotated=0,reversed=0;
 for(const r of d.records){
  const k=JSON.stringify([r.programme,r.round,r.code]);
  if(keys.has(k)||!d.documents.some(x=>x.programme===r.programme&&x.programmeCode===r.programmeCode&&x.round===r.round))throw new Error('Invalid source scope');
  keys.add(k);if(r.minAnnotation||r.maxAnnotation)annotated++;if(r.minRank>r.maxRank)reversed++;
 }
 if(annotated!==d.annotatedRows||reversed!==d.reversedRows||d.documents.reduce((s,x)=>s+x.reconciledCells,0)!==d.reconciledCells)throw new Error('Invalid source counts');
 for(const doc of d.documents)if(d.records.filter(r=>r.programme===doc.programme&&r.round===doc.round).length!==doc.recordCount)throw new Error('Invalid programme-round count');
 return d;
}
export const ipuAyushData=parseIpuAyush(source);
export function queryIpuAyush(input:Record<string,string|string[]|undefined>){
 const programme=input.programme??'BAMS',round=input.round??(programme==='BHMS'?'1':'2');
 if(typeof programme!=='string'||typeof round!=='string')return null;
 const document=ipuAyushData.documents.find(d=>d.programme===programme&&String(d.round)===round);
 if(!document)return null;
 const rows=ipuAyushData.records.filter(r=>r.programme===document.programme&&r.round===document.round);
 const code=input.code;
 if(code!==undefined&&(typeof code!=='string'||!rows.some(r=>r.code===code)))return null;
 return {document,rows:code===undefined?rows:rows.filter(r=>r.code===code),codes:rows.map(r=>({code:r.code,legend:r.legend})),code};
}
