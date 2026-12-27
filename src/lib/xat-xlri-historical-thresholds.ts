import 'server-only';
import {createHash} from 'node:crypto';
import data from '../../data/verified/xat-xlri-2024-2025-percentile-thresholds.json';
import {type XatScope,type XatThresholdRow} from './xat-xlri-threshold-scope';
export const XAT_XLRI_FACTS_HASH='a462a9789bcd2887a4de4c44634b2a8f9c98fcfcf98081bbdf5ca8c01f23ddf9';
const assert=(condition:boolean)=>{if(!condition)throw new Error('XLRI historical XAT evidence mismatch');};
assert(createHash('sha256').update(JSON.stringify(data)+'\n').digest('hex')===XAT_XLRI_FACTS_HASH);
assert(data.sources.length===2);
for(const [i,s] of data.sources.entries()){
 assert(s.year===2024+i&&s.tables.length===2);
 for(const t of s.tables){
  assert(['BM','HRM'].includes(t.programme)&&t.rows.length===4);
  const seen=new Set<string>();
  for(const r of t.rows){
   const key=r[0]+'|'+r[1];
   assert(r.length===6&&[i===0?'ENGINEER':'ENGINEER/TECH','NON-ENGINEER'].includes(r[0])&&['MALE','FEMALE'].includes(r[1])&&r.slice(2).every(v=>/^>=(?:[1-9][0-9]?|100)$/.test(v))&&!seen.has(key));seen.add(key);
  }
 }
}
const tables=data.sources.flatMap(s=>s.tables);
assert(tables.length===4&&tables.flatMap(t=>t.rows).length===16);
export const XAT_XLRI_SUMMARY={years:data.sources.length,tables:tables.length,rows:16,thresholds:64,sourceDataCells:96,sourceCellsIncludingHeaders:124,corroborationCells:62,reviewedOn:data.reviewedOn,issuer:data.issuer};
export function getXatXlriSource(scope:XatScope){
 const source=data.sources.find(s=>String(s.year)===scope.year),table=source?.tables.find(t=>t.programme===scope.programme);
 if(!source||!table)return null;
 return {year:source.year,url:source.url,sourceSha256:source.sha256,corroborationUrl:source.corroborationUrl,page:table.page,programme:table.programme,rows:table.rows as unknown as XatThresholdRow[]};
}
