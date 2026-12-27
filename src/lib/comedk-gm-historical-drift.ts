import 'server-only';
import {createHash} from 'node:crypto';
import prior from '../../data/verified/comedk-2025-engineering-r4-gm.json';
import current from '../../data/verified/comedk-2026-engineering-cutoffs.json';
import {DRIFT_COUNTS,DRIFT_PAGE_SIZE,type DriftScope,type DriftStatus} from './comedk-gm-drift-scope';
export const COMEDK_PRIOR_FACTS_HASH='a8a1a200125d4d4c79fb493339a4c6dc766b121f2d0f2395a1f7509b54536810';
export const COMEDK_CURRENT_FACTS_HASH='3e6deeb60178e98134858c7d4e6d53dc7d25c14b705bc47e96543805a02a72b4';
type SourceCell=readonly [rank:number,page:number,row:number,column:number];
type PriorRecord=readonly [college:string,branch:string,...cell:SourceCell];
type CurrentRecord=readonly [round:number,college:string,branch:string,category:string,...cell:SourceCell];
type Row={collegeCode:string,branchCode:string,college:string,branch:string,priorCollege:string|null,priorBranch:string|null,prior:SourceCell|null,current:SourceCell,status:DriftStatus,change:number|null};
const assert=(condition:boolean)=>{if(!condition)throw new Error('COMEDK GM drift evidence mismatch');};
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)+'\n').digest('hex');
assert(hash(prior)===COMEDK_PRIOR_FACTS_HASH&&hash(current)===COMEDK_CURRENT_FACTS_HASH);
const oldColleges=new Map(Object.entries(prior.colleges)),oldBranches=new Map(Object.entries(prior.branches));
const newColleges=new Map(current.colleges.map(r=>[r.code,r.round4])),newBranches=new Map(current.branches.map(r=>[r.code,r.round4]));
const key=(c:string,b:string)=>c+'|'+b;
const oldCells=new Map<string,SourceCell>(),newCells=new Map<string,SourceCell>();
for(const [college,branch,...cell] of prior.records as unknown as PriorRecord[]){
 const k=key(college,branch);
 assert(oldColleges.has(college)&&oldBranches.has(branch)&&!oldCells.has(k)&&cell.every(v=>Number.isSafeInteger(v)&&v>0)&&cell[1]<=prior.pages);
 oldCells.set(k,cell);
}
for(const [round,college,branch,category,...cell] of current.records as unknown as CurrentRecord[]){
 if(round!==4||category!=='GM')continue;
 const k=key(college,branch);
 assert(newColleges.has(college)&&newBranches.has(branch)&&!newCells.has(k)&&cell.every(v=>Number.isSafeInteger(v)&&v>0)&&cell[1]<=117);
 newCells.set(k,cell);
}
assert(oldColleges.size===150&&oldBranches.size===69&&oldCells.size===325&&newCells.size===368&&prior.matrixCells===oldColleges.size*oldBranches.size&&prior.blank===prior.matrixCells-oldCells.size);
const rows:Row[]=[];
for(const [k,cell] of newCells){
 const [collegeCode,branchCode]=k.split('|'),college=newColleges.get(collegeCode)!,branch=newBranches.get(branchCode)!,priorCollege=oldColleges.get(collegeCode)??null,priorBranch=oldBranches.get(branchCode)??null,old=oldCells.get(k)??null;
 const status:DriftStatus=priorCollege===null||priorBranch===null?'prior-code-absent':priorCollege!==college||priorBranch!==branch?'label-conflict':old===null?'prior-blank':'exact';
 rows.push({collegeCode,branchCode,college,branch,priorCollege,priorBranch,prior:old,current:cell,status,change:status==='exact'&&old?cell[0]-old[0]:null});
}
rows.sort((a,b)=>a.branchCode.localeCompare(b.branchCode)||a.collegeCode.localeCompare(b.collegeCode));
for(const [status,count] of Object.entries(DRIFT_COUNTS))assert(rows.filter(r=>r.status===status).length===count);
const changes=rows.flatMap(r=>r.change===null?[]:[r.change]),median=(x:number[])=>x.slice().sort((a,b)=>a-b)[Math.floor(x.length/2)];
const bothNumeric=rows.filter(r=>r.prior!==null).length,conflictNumeric=rows.filter(r=>r.status==='label-conflict'&&r.prior!==null).length;
export const COMEDK_DRIFT_SUMMARY={targets:rows.length,exact:changes.length,abstained:rows.length-changes.length,priorNumeric:oldCells.size,priorBlank:prior.blank,priorCells:prior.matrixCells,priorColleges:oldColleges.size,priorBranches:oldBranches.size,priorOnly:[...oldCells.keys()].filter(k=>!newCells.has(k)).length,bothNumeric,conflictNumeric,conflictBlank:DRIFT_COUNTS['label-conflict']-conflictNumeric,higher:changes.filter(x=>x>0).length,lower:changes.filter(x=>x<0).length,same:changes.filter(x=>x===0).length,medianSigned:median(changes),medianAbsolute:median(changes.map(Math.abs)),meanAbsolute:changes.reduce((a,b)=>a+Math.abs(b),0)/changes.length,minSigned:Math.min(...changes),maxSigned:Math.max(...changes),priorSource:prior.url,priorDate:prior.publishedOn,priorPortal:prior.portal,currentSource:current.sources.find(r=>r.round===4)!.url,currentDate:current.sources.find(r=>r.round===4)!.publishedOn,currentPortal:current.portal,reviewedOn:prior.reviewedOn};
export function getComedkDriftPage(scope:DriftScope){return Number.isInteger(scope.page)&&scope.page>=1?rows.filter(r=>r.status===scope.status).slice((scope.page-1)*DRIFT_PAGE_SIZE,scope.page*DRIFT_PAGE_SIZE):[];}
