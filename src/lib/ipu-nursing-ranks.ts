import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/ipu-nursing-2026-ranks.json';
export const IPU_NURSING_PATH='/ipu-nursing-historical-ranks';
const rank=z.number().int().positive().max(3000000);
const round=z.number().int().min(1).max(3);
const code=z.string().regex(/^[A-Z]{6}$/);
const identity=z.object({round,serial:z.number().int().min(1).max(10),institute:z.string().min(1),programme:z.string().min(1)}).strict();
const record=identity.extend({code,legend:z.string().nullable(),minRank:rank,maxRank:rank,minAnnotation:z.string(),maxAnnotation:z.string(),printed:z.string().min(1)}).strict();
const document=z.object({round,listedOn:z.string(),source:z.string().url(),sha256:z.string().regex(/^[a-f0-9]{64}$/),instituteRows:z.number().int().positive(),recordCount:z.number().int().positive(),emptyCells:z.number().int().nonnegative(),reconciledCells:z.number().int().positive(),codes:z.array(z.object({code,legend:z.string().nullable()}).strict())}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Guru Gobind Singh Indraprastha University'),academicCycle:z.literal('2026-27'),programmeCode:z.literal(115),metric:z.literal('Min Rank / Max Rank (PDF source columns)'),archive:z.literal('https://ipu.admissions.nic.in/cut-off-2026-27/'),reviewedOn:z.literal('2026-12-28'),sourceRows:z.literal(28),recordCount:z.literal(168),reconciledCells:z.literal(430),emptyCells:z.literal(178),annotatedRows:z.literal(22),reversedRows:z.literal(1),documents:z.array(document).length(3),institutions:z.array(identity).length(28),records:z.array(record).length(168)}).strict();
export function parseIpuNursing(input:unknown){
 const d=schema.parse(input);
 if(createHash('sha256').update(JSON.stringify(d)).digest('hex')!=='488c475d6d64f0b6ebbdd63858eb28cf13cde72c6e715354131cd964338545ec')throw new Error('Nursing evidence changed');
 let annotated=0,reversed=0;
 const keys=new Set<string>();
 for(const r of d.records){
  const k=JSON.stringify([r.round,r.serial,r.code]),doc=d.documents.find(x=>x.round===r.round),inst=d.institutions.find(x=>x.round===r.round&&x.serial===r.serial);
  if(keys.has(k)||!doc||!inst||inst.institute!==r.institute||inst.programme!==r.programme||!doc.codes.some(c=>c.code===r.code&&c.legend===r.legend))throw new Error('Invalid source scope');
  keys.add(k);if(r.minAnnotation||r.maxAnnotation)annotated++;if(r.minRank>r.maxRank)reversed++;
 }
 if(annotated!==d.annotatedRows||reversed!==d.reversedRows)throw new Error('Invalid annotation count');
 for(const doc of d.documents){
  if(d.institutions.filter(x=>x.round===doc.round).length!==doc.instituteRows||d.records.filter(x=>x.round===doc.round).length!==doc.recordCount||doc.recordCount+doc.emptyCells!==doc.instituteRows*doc.codes.length)throw new Error('Invalid round counts');
 }
 return d;
}
export const ipuNursingData=parseIpuNursing(source);
export function queryIpuNursing(input:Record<string,string|string[]|undefined>){
 const round=input.round??'1',code=input.code??'OPNOHS';
 if(typeof round!=='string'||!['1','2','3'].includes(round)||typeof code!=='string')return null;
 const document=ipuNursingData.documents.find(x=>x.round===Number(round))!;
 const scope=document.codes.find(x=>x.code===code);
 if(!scope)return null;
 const rows=ipuNursingData.records.filter(r=>r.round===document.round&&r.code===code);
 return {round,code,scope,document,rows,empty:document.instituteRows-rows.length};
}
