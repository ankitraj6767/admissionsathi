import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import facts from '../../data/verified/comedk-2026-engineering-cutoffs.json';
import {COMEDK_R1,COMEDK_R4,COMEDK_PORTAL,COMEDK_MODES,COMEDK_PAGE_SIZE,type ComedkScope,type ComedkViewRow,type ComedkCell} from './comedk-cutoff-scope';
const college=z.object({code:z.string().regex(/^E\d{3}$/),round1:z.string().min(1).max(220),round4:z.string().min(1).max(220)}).strict();
const branch=z.object({code:z.string().regex(/^[A-Z0-9]{1,4}$/),round1:z.string().min(1).max(200),round4:z.string().min(1).max(200)}).strict();
const entry=z.tuple([z.union([z.literal(1),z.literal(4)]),z.string().regex(/^E\d{3}$/),z.string().regex(/^[A-Z0-9]{1,4}$/),z.enum(['GM','KKR']),z.number().int().positive(),z.number().int().min(1).max(160),z.number().int().min(2).max(50),z.number().int().min(4).max(12)]);
const source1=z.object({round:z.literal(1),publishedOn:z.literal('2026-07-27'),url:z.literal(COMEDK_R1),sha256:z.literal('63882516ef715cd5c8b1a0d3b962526364b264e9a60fa91473b859f7acd2188e'),pages:z.literal(160),matrixCells:z.literal(22952),numeric:z.literal(1191),blank:z.literal(21761)}).strict();
const source4=z.object({round:z.literal(4),publishedOn:z.literal('2026-09-01'),url:z.literal(COMEDK_R4),sha256:z.literal('4a459d6a1b8c43de54d718913cebc737fad09254e0d9eb72944a8ffbdbf5f6a8'),pages:z.literal(117),matrixCells:z.literal(11476),numeric:z.literal(368),blank:z.literal(11108)}).strict();
const schema=z.object({schemaVersion:z.literal(1),year:z.literal(2026),reviewedOn:z.literal('2026-12-28'),issuer:z.literal('COMEDK'),portal:z.literal(COMEDK_PORTAL),sources:z.tuple([source1,source4]),branches:z.array(branch).length(76),colleges:z.array(college).length(151),records:z.array(entry).length(1559)}).strict();
export const COMEDK_FACTS_HASH='3e6deeb60178e98134858c7d4e6d53dc7d25c14b705bc47e96543805a02a72b4';
export function parseComedkFacts(input:unknown){
 if(createHash('sha256').update(JSON.stringify(input)+'\n','utf8').digest('hex')!==COMEDK_FACTS_HASH)throw new Error('COMEDK source facts changed');
 const d=schema.parse(input),cols=new Set(d.colleges.map(x=>x.code)),branches=new Set(d.branches.map(x=>x.code)),keys=new Set<string>(),pins=new Set<string>();
 if(cols.size!==151||branches.size!==76)throw new Error('COMEDK duplicate identity');
 const counts={gm1:0,gm4:0,kkr1:0};
 for(const [round,code,branchCode,category,,page,row,col] of d.records){
  const key=[round,code,branchCode,category].join('|'),pin=[round,page,row,col].join('|');
  if(!cols.has(code)||!branches.has(branchCode)||keys.has(key)||pins.has(pin)||round===4&&(category!=='GM'||page>117))throw new Error('Invalid COMEDK source scope');
  keys.add(key);pins.add(pin);
  if(round===4)counts.gm4++;else if(category==='GM')counts.gm1++;else counts.kkr1++;
 }
 if(counts.gm1!==877||counts.gm4!==368||counts.kkr1!==314)throw new Error('COMEDK source count changed');
 return d;
}
const d=parseComedkFacts(facts);
const cp=new Map(d.colleges.map(x=>[x.code,x])),bp=new Map(d.branches.map(x=>[x.code,x]));
const exact=(code:string,branch:string)=>{const c=cp.get(code)!,b=bp.get(branch)!;return c.round1===c.round4&&b.round1===b.round4;};
type Entry=typeof d.records[number];
const all1=d.records.filter(r=>r[0]===1&&r[3]==='GM'),all4=d.records.filter(r=>r[0]===4),allK=d.records.filter(r=>r[3]==='KKR');
const gm1=new Map(all1.map(r=>[r[1]+'|'+r[2],r]));
const paired=all4.filter(r=>gm1.has(r[1]+'|'+r[2])&&exact(r[1],r[2]));
const movements=paired.map(r=>r[4]-gm1.get(r[1]+'|'+r[2])![4]);
if(paired.length!==299||movements.filter(n=>n>0).length!==275||movements.filter(n=>n<0).length!==24)throw new Error('COMEDK movement scope changed');
export const COMEDK_BRANCH_OPTIONS=d.branches;
export const COMEDK_SUMMARY={sourceRows:d.records.length,colleges:d.colleges.length,branches:d.branches.length,reviewedOn:d.reviewedOn,gm1:all1.length,gm4:all4.length,kkr1:allK.length,paired:paired.length,r1NoR4:509,labelMismatch:69,higher:275,lower:24,equal:0,blanks1:21761,blanks4:11108};
const cell=(r:Entry):ComedkCell=>({rank:r[4],page:r[5],row:r[6],column:r[7]});
function view(r:Entry,other?:Entry):ComedkViewRow{
 const [round,code,branchCode,category]=r,branch=bp.get(branchCode)!,college=cp.get(code)!;
 return {collegeCode:code,college:round===1?college.round1:college.round4,branchCode,branch:round===1?branch.round1:branch.round4,category,r1:round===1?cell(r):other?cell(other):null,r4:round===4?cell(r):null};
}
export function comedkBranchCounts(branch:string){
 const r1=all1.filter(r=>r[2]===branch),r4=all4.filter(r=>r[2]===branch),kkr=allK.filter(r=>r[2]===branch),p=paired.filter(r=>r[2]===branch),r4codes=new Set(r4.map(r=>r[1]));
 return {gm1:r1.length,gm4:r4.length,kkr1:kkr.length,paired:p.length,r1NoR4:r1.filter(r=>!r4codes.has(r[1])).length,labelMismatch:r4.length-p.length};
}
export function comedkPage(scope:ComedkScope){
 if(!COMEDK_MODES.includes(scope.mode)||!bp.has(scope.branch)||!Number.isSafeInteger(scope.page)||scope.page<1)return null;
 const source=scope.mode==='gm-movement'?paired:scope.mode==='gm-r1'?all1:scope.mode==='gm-r4'?all4:allK;
 const rows=source.filter(r=>r[2]===scope.branch).map(r=>view(r,scope.mode==='gm-movement'?gm1.get(r[1]+'|'+r[2]):undefined)).sort((a,b)=>(a.r4?.rank??a.r1!.rank)-(b.r4?.rank??b.r1!.rank)||a.collegeCode.localeCompare(b.collegeCode));
 const pages=Math.max(1,Math.ceil(rows.length/COMEDK_PAGE_SIZE));
 if(scope.page>pages)return null;
 return {total:rows.length,pages,rows:rows.slice((scope.page-1)*COMEDK_PAGE_SIZE,scope.page*COMEDK_PAGE_SIZE)};
}
