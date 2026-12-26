import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as libraryModule from '../src/lib/mcc-neetpg-round1-ranks.ts';
import * as comparisonModule from '../src/lib/mcc-neetpg-rank-comparison.ts';
const {MCC_PG_COUNTS,MCC_PG_SOURCE,MCC_PG_SOURCE_INDEX,parseMccPgFilters,queryMccPgRows,mccPgHref}=libraryModule.default??libraryModule;
const {compareMccPgRank,mccPgRank}=comparisonModule.default??comparisonModule;
const data=JSON.parse(readFileSync(new URL('../data/verified/mcc-neetpg-2026-round1-ranks.json',import.meta.url),'utf8'));
test('all 28,723 source records aggregate to 16,076 unique groups, dictionary indexes and endpoints valid',()=>{
 assert.deepEqual(MCC_PG_COUNTS,{sourcePages:1735,sourceRecords:28723,allotments:28723,groups:16076,institutionLabels:1823,programmeLabels:96});
 assert.deepEqual(data.remarks,{Allotted:28723});
 assert.equal(data.sourceUrl,MCC_PG_SOURCE);assert.equal(data.sourceIndex,MCC_PG_SOURCE_INDEX);
 assert.match(data.sourceSha256,/^[a-f0-9]{64}$/);
 assert.equal(data.exam,'NEET PG 2026');assert.equal(data.round,'MCC final Round 1');
 assert.deepEqual(data.rowFields,['quotaIndex','institutionIndex','programmeIndex','allottedCategoryIndex','firstRank','lastRank','firstPage','lastPage','allotmentCount']);
 const keys=new Set(),dimensions=[data.quotas,data.institutionLabels,data.programmeLabels,data.allottedCategories];
 assert.equal(dimensions[0].length,10);assert.equal(dimensions[3].length,10);
 for(const values of dimensions)assert.equal(new Set(values).size,values.length);
 for(const row of data.rows){
  assert.equal(row.length,9);assert(row.every(Number.isInteger));
  for(let i=0;i<4;i++)assert(row[i]>=0&&row[i]<dimensions[i].length);
  const key=row.slice(0,4).join('|');assert(!keys.has(key));keys.add(key);
  assert(row[4]>0&&row[5]>=row[4]&&row[6]>=2&&row[7]>=row[6]&&row[7]<=1735&&row[8]>0);
  if(row[8]===1)assert.equal(row[4],row[5]);
 }
 assert.equal(Math.min(...data.rows.map(row=>row[4])),1);
 assert.equal(Math.max(...data.rows.map(row=>row[5])),159922);
 assert.equal(data.rows.reduce((n,row)=>n+row[8],0),28723);
});
test('exact official source rows use allotted seat category rather than applicant category',()=>{
 const f=parseMccPgFilters({quota:'All India',programme:'M.D. General Medicine',category:'Open',q:'Atal Bihari Vajpayee Institute of Medical Sciences and Dr. RML Hospital'});
 const r=queryMccPgRows(f);
 assert.equal(r.total,1);
 assert.deepEqual(r.rows[0],{
  quota:'All India',
  institution:'Atal Bihari Vajpayee Institute of Medical Sciences and Dr. RML Hospital, New Delhi,ABVIMS & DR. RML Hospital, Baba Kharak Singh Marg, New Delhi.',
  programme:'M.D. General Medicine',allottedCategory:'Open',firstRank:1,lastRank:17,firstPage:2,lastPage:2,allotmentCount:8
 });
 // The first source rank-1 candidate row lists OBC candidate category but Open allotted category.
 assert(!('candidateCategory' in r.rows[0]));
 const madras=queryMccPgRows(parseMccPgFilters({quota:'All India',programme:'M.D. General Medicine',category:'Open',q:'Madras Medical College'}));
 assert.equal(madras.total,1);assert.equal(madras.rows[0].firstRank,6);assert.equal(madras.rows[0].lastRank,86);assert.equal(madras.rows[0].allotmentCount,5);
 const tail=queryMccPgRows(parseMccPgFilters({quota:'Self-Financed Merit Seat',programme:'M.D. Pathology',category:'Open',q:'Meenakshi Medical College and Research Institute'}));
 assert.equal(tail.total,1);assert.equal(tail.rows[0].lastRank,159922);assert.equal(tail.rows[0].lastPage,1735);
});
test('bounded server paging and exact filter constraints; no broadening bad/reserved values',()=>{
 const first=queryMccPgRows(parseMccPgFilters({}));assert.equal(first.rows.length,24);assert.equal(first.total,16076);
 const next=queryMccPgRows(parseMccPgFilters({page:'2'}));assert.notDeepEqual(next.rows,first.rows);
 const last=queryMccPgRows(parseMccPgFilters({page:'999'}));assert.equal(last.page,last.pageCount);assert(last.rows.length<=24);
 const f=parseMccPgFilters({quota:'All India',programme:'M.D. General Medicine',category:'Open'});
 const result=queryMccPgRows(f);assert(result.total>24&&result.rows.every(x=>x.quota===f.quota&&x.programme===f.programme&&x.allottedCategory===f.category));
 const url=new URL(mccPgHref(f,2),'https://example.invalid');assert.equal(url.searchParams.get('category'),'Open');assert.equal(url.searchParams.get('quota'),'All India');assert.equal(url.searchParams.get('page'),'2');
 for(const query of [{quota:'fake'},{quota:['All India','DNB Quota']},{programme:'fake'},{category:'General'},{q:'x'.repeat(81)},{page:'0'}]){
  const bad=parseMccPgFilters(query);assert(bad.invalid);assert.throws(()=>queryMccPgRows(bad));
 }
 assert.equal(queryMccPgRows(parseMccPgFilters({q:'no such institution 3456'})).total,0);
});
test('rank comparison is historical-only, exact and rejects invalid or unreported values',()=>{
 assert.equal(mccPgRank('17'),17);
 assert.equal(compareMccPgRank('17',17),'at-or-better');
 assert.equal(compareMccPgRank('18',17),'beyond');
 assert.equal(compareMccPgRank('1',0),'invalid');
 for(const raw of ['0','-1','1e3','1.4','NaN',''])assert.equal(compareMccPgRank(raw,17),'invalid');
});
