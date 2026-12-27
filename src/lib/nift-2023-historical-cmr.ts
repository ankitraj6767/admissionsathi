import 'server-only';
import {createHash} from 'node:crypto';
import data from '../../data/verified/nift-2023-historical-cmr.json';
import {NIFT_2023_COUNTS,NIFT_2023_PAGE_SIZE,NIFT_2023_COURSES,type Nift2023Scope,type Nift2023Row} from './nift-2023-cmr-scope';
export const NIFT_2023_FACTS_HASH='2739d63e65543595ab87d07fab22495b99a7c4d08ad6ff96eeac8b54bd3570e6';
const assert=(condition:boolean)=>{if(!condition)throw new Error('NIFT 2023 aggregate evidence mismatch');};
assert(createHash('sha256').update(JSON.stringify(data)+'\n').digest('hex')===NIFT_2023_FACTS_HASH);
const rows=data.rows as unknown as Nift2023Row[],seen=new Set<string>(),sourcePositions=new Set<string>();
assert(data.round===null&&rows.length===684&&data.pages===25);
for(const r of rows){
 const k=JSON.stringify(r.slice(2,5)),position=r[0]+'|'+r[1];
 assert(r.length===7&&!seen.has(k)&&!sourcePositions.has(position)&&Number.isSafeInteger(r[0])&&r[0]>=1&&r[0]<=data.pages&&Number.isSafeInteger(r[1])&&r[1]>0&&NIFT_2023_COURSES.includes(r[2])&&r[3].length>0&&r[4].length>0&&Number.isSafeInteger(r[5])&&Number.isSafeInteger(r[6])&&r[5]>0&&r[5]<=r[6]);
 seen.add(k);sourcePositions.add(position);
}
for(const [course,count] of Object.entries(NIFT_2023_COUNTS))assert(rows.filter(r=>r[2]===course).length===count);
const campuses=new Set(rows.map(r=>r[3]));
export const NIFT_2023_SUMMARY={rows:rows.length,cells:rows.length*5,courses:NIFT_2023_COURSES.length,campusLabels:campuses.size,nriCampusLabels:[...campuses].filter(c=>c.endsWith(' - (NRI Sponsored Seat)')).length,categories:new Set(rows.map(r=>r[4])).size,nri:rows.filter(r=>r[4]==='NRI').length,domicile:rows.filter(r=>r[4].startsWith('Dom.')).length,pwd:rows.filter(r=>r[4].includes('PwD')).length,pages:data.pages,source:data.url,sourceTitle:data.sourceTitle,issuer:data.issuer,round:data.round,portal:data.portal,reviewedOn:data.reviewedOn};
export function getNift2023Page(scope:Nift2023Scope){return Number.isInteger(scope.page)&&scope.page>=1?rows.filter(r=>r[2]===scope.course).slice((scope.page-1)*NIFT_2023_PAGE_SIZE,scope.page*NIFT_2023_PAGE_SIZE):[];}
