import 'server-only';
import {createHash} from 'node:crypto';
import data from '../../data/verified/gujarat-mba-2025-26-closure.json';
import {GUJ_MBA_CATEGORIES,GUJ_MBA_PAGE_SIZE,GUJ_MBA_QUOTA_COUNTS,gujMbaRange,parseGujMbaDecimal,type GujMbaScope,type GujMbaRow,type GujMbaCell} from './gujarat-mba-closure-scope';
export const GUJ_MBA_FACTS_HASH='014e939a75ade584812fcc7f6f27c2066d19ef6534d1d17bbf70861140132242';
const assert=(condition:boolean)=>{if(!condition)throw new Error('Gujarat MBA closure evidence mismatch');};
assert(createHash('sha256').update(JSON.stringify(data)+'\n').digest('hex')===GUJ_MBA_FACTS_HASH);
const rows=data.rows as unknown as GujMbaRow[],keys=new Set<string>(),positions=new Set<string>();
assert(rows.length===87&&data.pages===3&&data.categories.every((v,i)=>v===GUJ_MBA_CATEGORIES[i]));
let numeric=0,blank=0,reverseScore=0,merged=0;
for(const r of rows){
 const key=JSON.stringify(r.slice(2,7)),pos=r[0]+'|'+r[1];
 assert(r.length===9&&Number.isInteger(r[0])&&r[0]>=1&&r[0]<=3&&Number.isInteger(r[1])&&r[1]>=3&&/^[0-9]{6}$/.test(r[2])&&r[3].length>0&&r[4].length>0&&r[5].length>0&&['HS','AI'].includes(r[6])&&['identity','merged identity'].includes(r[7])&&r[8].length===7&&!keys.has(key)&&!positions.has(pos));keys.add(key);positions.add(pos);
 if(r[7]==='merged identity')merged++;
 for(const cell of r[8]){
  assert(cell.length===4);
  if(JSON.stringify(cell)===JSON.stringify(['','-','','-'])){blank++;continue;}
  assert(cell.every(v=>parseGujMbaDecimal(v)!==null)&&gujMbaRange(cell,'rank')!==null);numeric++;
  if(gujMbaRange(cell,'score')===null)reverseScore++;
 }
}
assert(numeric===145&&blank===464&&reverseScore===5&&merged===4&&rows.filter(r=>r[6]==='HS').length===GUJ_MBA_QUOTA_COUNTS.HS);
export const GUJ_MBA_SUMMARY={records:rows.length,logicalCells:rows.length*33,physicalCells:rows.length*33-merged*4,mergedNoncells:merged*4,mergedRows:merged,institutes:new Set(rows.map(r=>r[2])).size,programmes:new Set(rows.map(r=>r[5])).size,instituteProgrammes:new Set(rows.map(r=>JSON.stringify(r.slice(2,6)))).size,numeric,blank,reverseScore,source:data.source,index:data.index,title:data.title,issuer:data.issuer,publishedOn:data.publishedOn,reviewedOn:data.reviewedOn};
export type GujMbaSelectedRow={page:number,tableRow:number,instituteCode:string,instituteName:string,type:string,programme:string,quota:string,identity:string,cell:GujMbaCell};
export function getGujMbaPage(scope:GujMbaScope){
 const category=GUJ_MBA_CATEGORIES.indexOf(scope.category),rr=rows.filter(r=>r[6]===scope.quota),pages=Math.ceil(rr.length/GUJ_MBA_PAGE_SIZE);
 if(category<0||!Number.isInteger(scope.page)||scope.page<1||scope.page>pages)return null;
 const numericCount=rr.filter(r=>gujMbaRange(r[8][category],'rank')!==null).length;
 const view:GujMbaSelectedRow[]=rr.slice((scope.page-1)*GUJ_MBA_PAGE_SIZE,scope.page*GUJ_MBA_PAGE_SIZE).map(r=>({page:r[0],tableRow:r[1],instituteCode:r[2],instituteName:r[3],type:r[4],programme:r[5],quota:r[6],identity:r[7],cell:r[8][category]}));
 return {rows:view,count:rr.length,pages,numericCount};
}
