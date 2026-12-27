import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import facts from '../../data/verified/iit-jam-2026-opening-closing-ranks.json';
import {JAM_RANK_SOURCE,JAM_RANK_PORTAL,JAM_MEQ_SOURCE,JAM_MEQ_PORTAL,JAM_BROCHURE,JAM_CATEGORIES,JAM_PAPERS,JAM_ROUNDS,type JamScope,type JamScopedRow} from './iit-jam-rank-scope';
const positive=z.number().int().positive().max(99999999);
const pair=z.union([z.tuple([positive,positive]),z.null()]);
const programme=z.tuple([z.string().min(1).max(100),z.string().regex(/^\d{4}$/),z.enum(JAM_PAPERS),z.string().min(1).max(200),z.number().int().min(2).max(117)]);
const record=z.tuple([z.number().int().min(1).max(6),z.number().int().min(0).max(115),z.number().int().min(2).max(697),z.array(pair).length(10)]);
export const JAM_FACTS_SHA256='a0e6777d2d62957203684a046c5525b9e13d48ac452918fd04d7bf6a6b53a978';
const schema=z.object({
 schemaVersion:z.literal(1),year:z.literal(2026),reviewedOn:z.literal('2026-12-28'),issuer:z.literal('Indian Institute of Technology Bombay, Organizing Institute JAM 2026'),
 rankSource:z.literal(JAM_RANK_SOURCE),rankPortal:z.literal(JAM_RANK_PORTAL),meqSource:z.literal(JAM_MEQ_SOURCE),meqPortal:z.literal(JAM_MEQ_PORTAL),brochure:z.literal(JAM_BROCHURE),
 rankSha256:z.literal('fbe453d8a0c842fac2b8861183d490e4c1f6fd1045bfd5989f0f24215fb9cc07'),meqSha256:z.literal('da86cf58805d4c187651e49f940bb2863b5ccec3a427280d334ea03624dc2065'),
 categories:z.array(z.enum(JAM_CATEGORIES)).length(10),programmes:z.array(programme).length(116),records:z.array(record).length(696)
}).strict();
export function parseJamFacts(input:unknown){
 // Pin generated file exactly, including literal source-row positions and nulls.
 const digest=createHash('sha256').update(JSON.stringify(input)+'\n','utf8').digest('hex');
 if(digest!==JAM_FACTS_SHA256)throw new Error('IIT JAM source facts digest changed');
 const d=schema.parse(input);
 const keys=new Set<string>(),meq=new Set<number>(),sourceRows=new Set<number>(),roundKeys=new Set<string>();
 if(d.categories.some((c,i)=>c!==JAM_CATEGORIES[i]))throw new Error('JAM category order changed');
 for(const [inst,code,paper,title,n] of d.programmes){
  const k=[inst,code,paper].join('|');
  if(keys.has(k)||meq.has(n)||!title.includes('('+code+')'))throw new Error('JAM programme scope changed');
  keys.add(k);meq.add(n);
 }
 let numeric=0;
 for(const [round,index,n,pairs] of d.records){
  const k=round+'|'+index;
  if(sourceRows.has(n)||roundKeys.has(k))throw new Error('Duplicate JAM rank source row');
  sourceRows.add(n);roundKeys.add(k);
  for(const p of pairs)if(p){if(p[0]>p[1])throw new Error('Reversed JAM rank pair');numeric++;}
 }
 if(numeric!==3527)throw new Error('JAM numeric coverage changed');
 return d;
}
const data=parseJamFacts(facts);
export const JAM_COUNTS={institutes:new Set(data.programmes.map(x=>x[0])).size,courses:new Set(data.programmes.map(x=>x[1])).size,scopes:data.programmes.length,rows:data.records.length,numeric:3527,absent:3433,reviewedOn:data.reviewedOn};
export function getJamScopedRows(scope:JamScope):JamScopedRow[]{
 if(!JAM_ROUNDS.includes(scope.round)||!JAM_PAPERS.includes(scope.paper))return [];
 return data.records.flatMap(([round,index,csvRow,pairs])=>{
  const [institute,code,paper,programme,meqRow]=data.programmes[index];
  return round===scope.round&&paper===scope.paper?[{institute,code,programme,csvRow,meqRow,pairs}]:[];
 });
}
