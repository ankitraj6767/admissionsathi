import 'server-only';
import {createHash} from 'node:crypto';
import data from '../../data/verified/mp-dte-2025-round2-full-ranks.json';
import reviewedSubset from '../../data/verified/mp-dte-2025-second-round-jee-ranks.json';
import {MP_DTE_FULL_PAGE_SIZE,type MpDteFullRow,type MpDteFullScope} from './mp-dte-full-2025-scope';
export const MP_DTE_FULL_FACTS_HASH='73013b50b057078af007af77b9401beca7b0dd94493ca6872ab66f0d9ad631fd';
const assert=(condition:boolean)=>{if(!condition)throw new Error('MP DTE full aggregate evidence mismatch');};
assert(createHash('sha256').update(JSON.stringify(data)+'\n').digest('hex')===MP_DTE_FULL_FACTS_HASH);
const rows=data.rows as unknown as MpDteFullRow[];
assert(rows.length===2794&&data.pages===71&&data.rankKind==='JEE MAIN COMMON MERIT RANK');
for(const [i,r] of rows.entries())assert(r.length===13&&Number.isInteger(r[0])&&r[0]>=1&&r[0]<=71&&r[1]===i+1&&r[2].length>0&&r[3].length>0&&r[4].length>0&&r[5].length>0&&Number.isSafeInteger(r[7])&&Number.isSafeInteger(r[8])&&r[7]>0&&r[7]<=r[8]&&r[9].length>0&&r[10].length>0&&Number.isSafeInteger(r[12])&&r[12]>0);
let subsetExact=0;
for(const p of reviewedSubset.records){
 const r=rows[p.sourceRow-1],i=reviewedSubset.institutions.find(x=>x.key===p.institutionKey);
 assert(Boolean(i)&&r[1]===p.sourceRow&&r[0]===p.page&&r[2]===i?.name&&r[3]===i?.type&&r[4]===p.fw&&r[5]===p.branch&&r[6]===(p.nationalPlayer??'')&&String(r[7])===p.openingRankRaw&&String(r[8])===p.closingRankRaw&&r[9]===p.eligibleCategory&&r[10]===p.allottedCategory&&r[11]===(p.domicile??'')&&r[12]===p.totalAllotted);
 subsetExact++;
}
const sorted=(values:string[])=>[...new Set(values)].sort((a,b)=>a.localeCompare(b));
export const MP_DTE_FULL_OPTIONS={institutes:sorted(rows.map(r=>r[2])),branches:sorted(rows.map(r=>r[5]))};
export const MP_DTE_FULL_SUMMARY={records:rows.length,cells:rows.length*12,pages:data.pages,source:data.url,sourceSha256:data.sha256,issuer:data.issuer,scope:data.scope,publishedOn:data.publishedOn,reviewedOn:data.reviewedOn,institutes:MP_DTE_FULL_OPTIONS.institutes.length,branches:MP_DTE_FULL_OPTIONS.branches.length,subsetExact,totalAllotted:rows.reduce((n,r)=>n+r[12],0),fwY:rows.filter(r=>r[4]==='Y').length,fwN:rows.filter(r=>r[4]==='N').length,nationalBlank:rows.filter(r=>r[6]==='').length,domicileBlank:rows.filter(r=>r[11]==='').length,domicileY:rows.filter(r=>r[11]==='Y').length,domicileAI:rows.filter(r=>r[11]==='AI').length,domicileN:rows.filter(r=>r[11]==='N').length};
export function getMpDteFullPage(scope:MpDteFullScope){
 if(!Number.isSafeInteger(scope.page)||scope.page<1)return null;
 const filtered=rows.filter(r=>(!scope.institute||r[2]===scope.institute)&&(!scope.branch||r[5]===scope.branch));
 const pages=Math.max(1,Math.ceil(filtered.length/MP_DTE_FULL_PAGE_SIZE));
 if(scope.page>pages)return null;
 return {rows:filtered.slice((scope.page-1)*MP_DTE_FULL_PAGE_SIZE,scope.page*MP_DTE_FULL_PAGE_SIZE),count:filtered.length,pages};
}
