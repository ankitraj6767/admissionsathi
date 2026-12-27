import 'server-only';
import {createHash} from 'node:crypto';
import data from '../../data/verified/icar-ug-2025-ap-first-round-cutoffs.json';
import {ICAR_AP_COURSES,ICAR_AP_COUNTS,ICAR_AP_PAGE_SIZE,type IcarApRow,type IcarApScope} from './icar-ug-ap-2025-scope';
export const ICAR_AP_FACTS_HASH='879bca7e3915f3dc94aa7464c0c0a05c3f381c139aba4c7535487d1700fc2b79';
const assert=(condition:boolean)=>{if(!condition)throw new Error('ICAR Andhra Pradesh historical aggregate evidence mismatch');};
assert(createHash('sha256').update(JSON.stringify(data)+'\n').digest('hex')===ICAR_AP_FACTS_HASH);
const rows=data.rows as unknown as IcarApRow[],keys=new Set<string>(),positions=new Set<string>();
const rank=(v:string)=>/^[1-9][0-9]*$/.test(v),score=(v:string)=>/^[0-9]+\.[0-9]{7}$/.test(v);
const scoreInt=(v:string)=>BigInt(v.replace('.',''));
assert(rows.length===70&&data.sourcePages===886&&data.round==='First Round'&&data.domicile==='Andhra Pradesh');
for(const r of rows){
 const key=JSON.stringify(r.slice(2,7)),pos=r[0]+'|'+r[1];
 assert(r.length===11&&Number.isInteger(r[0])&&r[0]>=1&&r[0]<=6&&Number.isInteger(r[1])&&r[1]>=2&&r[2]===data.round&&r[3]===data.domicile&&ICAR_AP_COURSES.includes(r[4])&&r[5].length>0&&['SC','OBC','UR','ST','EWS','PwD'].includes(r[6])&&score(r[7])&&score(r[8])&&scoreInt(r[7])<=scoreInt(r[8])&&rank(r[9])&&rank(r[10])&&Number(r[9])<=Number(r[10])&&!keys.has(key)&&!positions.has(pos));
 keys.add(key);positions.add(pos);
}
for(const [course,count] of Object.entries(ICAR_AP_COUNTS))assert(rows.filter(r=>r[4]===course).length===count);
export const ICAR_AP_SUMMARY={records:rows.length,cells:rows.length*9,sourcePages:data.sourcePages,targetPages:data.targetPages.length,universityLabels:new Set(rows.map(r=>r[5])).size,courses:ICAR_AP_COURSES.length,categories:new Set(rows.map(r=>r[6])).size,issuer:data.issuer,title:data.title,round:data.round,domicile:data.domicile,portal:data.portal,source:data.url,reviewedOn:data.reviewedOn,sourceSha256:data.sourceSha256,categoryCounts:Object.fromEntries(['SC','OBC','UR','ST','EWS','PwD'].map(c=>[c,rows.filter(r=>r[6]===c).length]))};
export function getIcarApPage(scope:IcarApScope){
 const selected=scope.course==='all'?rows:rows.filter(r=>r[4]===scope.course);
 const pages=Math.ceil(selected.length/ICAR_AP_PAGE_SIZE);
 return Number.isInteger(scope.page)&&scope.page>=1&&scope.page<=pages?{count:selected.length,pages,rows:selected.slice((scope.page-1)*ICAR_AP_PAGE_SIZE,scope.page*ICAR_AP_PAGE_SIZE)}:null;
}
