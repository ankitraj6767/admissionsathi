import 'server-only';
import {createHash} from 'node:crypto';
import data from '../../data/verified/mp-dte-mba-2025-r2-ranks.json';
import {MP_MBA_RECORDS,MP_MBA_PAGE_SIZE,MP_MBA_PAGES,type MpMbaRow} from './mp-mba-r2-scope';
const rows=data.rows as unknown as MpMbaRow[];
const assert=(ok:boolean)=>{if(!ok)throw new Error('MP DTE MBA aggregate source mismatch');};
export const MP_MBA_FACTS_HASH='4c6c5c733b09692c40c4b2a3f2ea21dc8d7c648fcf8f49a9dab8f114abb1bdcb';
assert(createHash('sha256').update(JSON.stringify(data)+'\n').digest('hex')===MP_MBA_FACTS_HASH);
const keys=new Set<string>();
assert(rows.length===MP_MBA_RECORDS);
for(const [i,r] of rows.entries()){
 const key=JSON.stringify([...r.slice(2,6),...r.slice(8,11)]);
 assert(r.length===12&&r[1]===i+1&&Number.isInteger(r[0])&&r[0]>=1&&r[0]<=8&&r[2].length>0&&r[3].length>0&&['Y','N'].includes(r[4])&&r[5].length>0&&Number.isInteger(r[6])&&Number.isInteger(r[7])&&r[6]>0&&r[7]>=r[6]&&r[8].length>0&&r[9].length>0&&['','Y','AI'].includes(r[10])&&Number.isInteger(r[11])&&r[11]>0&&!keys.has(key));
 keys.add(key);
}
export const MP_MBA_SUMMARY={issuer:data.issuer,source:data.source,sourceSha256:data.sourceSha256,sourcePages:data.sourcePages,publishedOn:data.publishedOn,reviewedOn:data.reviewedOn,scope:data.scope,records:rows.length,institutes:new Set(rows.map(r=>r[2])).size,branches:new Set(rows.map(r=>r[5])).size,total:rows.reduce((n,r)=>n+r[11],0),blank:rows.filter(r=>r[10]==='').length,y:rows.filter(r=>r[10]==='Y').length,ai:rows.filter(r=>r[10]==='AI').length,fwY:rows.filter(r=>r[4]==='Y').length,fwN:rows.filter(r=>r[4]==='N').length};
export function getMpMbaPage(page:number){return Number.isInteger(page)&&page>=1&&page<=MP_MBA_PAGES?rows.slice((page-1)*MP_MBA_PAGE_SIZE,page*MP_MBA_PAGE_SIZE):[];}
