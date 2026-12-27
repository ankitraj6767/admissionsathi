import 'server-only';
import {createHash} from 'node:crypto';
import data from '../../data/verified/kerala-llb-2026-last-ranks.json';
import {KERALA_LLB_COUNTS,KERALA_LLB_PAGE_SIZE,KERALA_LLB_SOURCES,type KeralaLlbScope} from './kerala-llb-2026-scope';
export const KERALA_LLB_FACTS_HASH='ac078ea6239b7fb99601e7065c302252599f38806a5831a0e4d2627573f45ddc';
type Row=readonly [page:number,tableRow:number,programme:string,code:string,name:string,type:string,...values:string[]];
const assert=(condition:boolean)=>{if(!condition)throw new Error('CEE Kerala LL.B. evidence mismatch');};
assert(createHash('sha256').update(JSON.stringify(data)+'\n').digest('hex')===KERALA_LLB_FACTS_HASH);
const sourceRows=data.sources.map(s=>({...s,rows:s.rows as unknown as Row[]}));
assert(sourceRows.length===4);
const rank=(v:unknown):v is string=>typeof v==='string'&&/^[1-9][0-9]*$/.test(v);
for(const [i,s] of sourceRows.entries()){
 assert(s.id===KERALA_LLB_SOURCES[i]&&s.rows.length===KERALA_LLB_COUNTS[KERALA_LLB_SOURCES[i]]);
 const keys=new Set<string>();
 for(const r of s.rows){
  const key=JSON.stringify([r[2],r[3]]);
  assert(r.length===20&&Number.isInteger(r[0])&&r[0]>=1&&r[0]<=s.pages&&Number.isInteger(r[1])&&r[1]>=3&&r[3].length>0&&['G','S','A'].includes(r[5])&&r.slice(6,19).every(v=>typeof v==='string'&&(v==='-'||rank(v)))&&(!r[19]||r[19].split(', ').every(v=>/^[A-Z0-9]+:[1-9][0-9]*$/.test(v)))&&!keys.has(key));keys.add(key);
 }
}
const rows=sourceRows.flatMap(s=>s.rows);
const count=(rr:Row[])=>({numeric:rr.reduce((n,r)=>n+r.slice(6,19).filter(rank).length,0),dash:rr.reduce((n,r)=>n+r.slice(6,19).filter(v=>v==='-').length,0),other:rr.reduce((n,r)=>n+(r[19]?r[19].split(', ').length:0),0),otherBlank:rr.filter(r=>!r[19]).length,blankName:rr.filter(r=>!r[4]).length,blankProgramme:rr.filter(r=>!r[2]).length});
export const KERALA_LLB_SUMMARY={records:rows.length,cells:rows.length*17,pages:sourceRows.reduce((n,s)=>n+s.pages,0),sources:4,issuer:data.issuer,portals:data.portals,reviewedOn:data.reviewedOn,...count(rows)};
export function getKeralaLlbPage(scope:KeralaLlbScope){
 const s=sourceRows.find(s=>s.id===scope.source);
 if(!s||!Number.isInteger(scope.page)||scope.page<1||scope.page>Math.ceil(s.rows.length/KERALA_LLB_PAGE_SIZE))return null;
 return {id:s.id,phase:s.phase,date:s.date,url:s.url,sha256:s.sha256,pages:s.pages,count:s.rows.length,...count(s.rows),rows:s.rows.slice((scope.page-1)*KERALA_LLB_PAGE_SIZE,scope.page*KERALA_LLB_PAGE_SIZE)};
}
