import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as libModule from '../src/lib/mcc-neetug-round1-ranks.ts';
import * as comparisonModule from '../src/lib/mcc-neetug-rank-comparison.ts';
const {MCC_UG_COUNTS,MCC_UG_SOURCE,MCC_UG_SOURCE_INDEX,parseMccUgFilters,queryMccUgRows,mccUgHref}=libModule.default??libModule;
const {compareMccUgRank,mccUgRank}=comparisonModule.default??comparisonModule;
const data=JSON.parse(readFileSync(new URL('../data/verified/mcc-neetug-2026-round1-ranks.json',import.meta.url),'utf8'));

test('all 29,946 source rows accounted for; 29,623 plain allotments aggregate into 3,296 groups; special annotations excluded',()=>{
 assert.deepEqual(MCC_UG_COUNTS,{sourcePages:1272,sourceRecords:29946,specialNriExcluded:275,specialCwExcluded:48,allotments:29623,groups:3296,institutionLabels:606,programmeLabels:3});
 assert.deepEqual(data.remarks,{plainAllotted:29623,nriPriorityAnnotatedExcluded:275,cwRankAnnotatedExcluded:48});
 assert.equal(data.sourceUrl,MCC_UG_SOURCE);assert.equal(data.sourceIndex,MCC_UG_SOURCE_INDEX);
 assert.equal(data.round,'MCC final Round 1');assert.equal(data.exam,'NEET UG 2026');assert.match(data.sourceSha256,/^[a-f0-9]{64}$/);
 assert.equal(data.quotas.length,21);assert.equal(data.allottedCategories.length,10);
 assert.deepEqual(data.programmeLabels,['B.Sc. Nursing','BDS','MBBS']);
 assert(!data.quotas.some(quota=>quota.includes('Non-Resident Indian')||quota.includes('CW')));
 const dims=[data.quotas,data.institutionLabels,data.programmeLabels,data.allottedCategories],keys=new Set();
 for(const values of dims)assert.equal(new Set(values).size,values.length);
 for(const row of data.rows){
  assert.equal(row.length,9);assert(row.every(Number.isInteger));
  for(let i=0;i<4;i++)assert(row[i]>=0&&row[i]<dims[i].length);
  const key=row.slice(0,4).join('|');assert(!keys.has(key));keys.add(key);
  assert(row[4]>0&&row[5]>=row[4]&&row[6]>=3&&row[7]>=row[6]&&row[7]<=1272&&row[8]>0);
  if(row[8]===1)assert.equal(row[4],row[5]);
 }
 assert.equal(Math.min(...data.rows.map(x=>x[4])),1);assert.equal(Math.max(...data.rows.map(x=>x[5])),1194233);
 assert.equal(data.rows.reduce((n,row)=>n+row[8],0),29623);
 assert.equal(Object.values(data.remarks).reduce((n,v)=>n+v,0),29946);
});
test('AIIMS Delhi exact Open Seat Quota MBBS Open group and source pages; no individual candidate data',()=>{
 const f=parseMccUgFilters({quota:'Open Seat Quota',programme:'MBBS',category:'Open',q:'AIIMS, New Delhi'});
 const r=queryMccUgRows(f);assert.equal(r.total,1);
 assert.deepEqual(r.rows[0],{quota:'Open Seat Quota',institution:'AIIMS, New Delhi,ANSARI NAGAR EAST, AUROBINDO MARG, NEW DELHI 110029',
  programme:'MBBS',allottedCategory:'Open',firstRank:1,lastRank:52,firstPage:3,lastPage:4,allotmentCount:48});
 assert(!('candidateCategory' in r.rows[0]));
 const tail=queryMccUgRows(parseMccUgFilters({quota:'Self-Financed Merit Seat',category:'Open',programme:'MBBS',q:'Shri Sathya Sai Medical College'}));
 assert.equal(tail.rows[0].lastRank,1194233);assert.equal(tail.rows[0].lastPage,1272);
});
test('bounded server paging, exact filter scope and invalid queries fail closed',()=>{
 const first=queryMccUgRows(parseMccUgFilters({}));assert.equal(first.rows.length,24);assert.equal(first.total,3296);
 const next=queryMccUgRows(parseMccUgFilters({page:'2'}));assert.notDeepEqual(next.rows,first.rows);
 const last=queryMccUgRows(parseMccUgFilters({page:'999'}));assert.equal(last.page,last.pageCount);
 const f=parseMccUgFilters({quota:'All India',programme:'MBBS',category:'Open'});
 const r=queryMccUgRows(f);assert(r.total>24&&r.rows.every(x=>x.quota===f.quota&&x.programme===f.programme&&x.allottedCategory===f.category));
 const href=new URL(mccUgHref(f,2),'https://example.invalid');assert.equal(href.searchParams.get('programme'),'MBBS');assert.equal(href.searchParams.get('page'),'2');
 for(const bad of [{quota:'NRI'},{quota:['All India','Open Seat Quota']},{programme:'M.D. General Medicine'},{category:'General'},{q:'x'.repeat(81)},{page:'0'}]){
  const filters=parseMccUgFilters(bad);assert(filters.invalid);assert.throws(()=>queryMccUgRows(filters));
 }
});
test('local exact rank comparison is historical only and rejects invalid ranks',()=>{
 assert.equal(mccUgRank('1194233'),1194233);
 assert.equal(compareMccUgRank('52',52),'at-or-better');assert.equal(compareMccUgRank('53',52),'beyond');
 for(const x of ['0','-1','1e3','1.5','', 'NaN'])assert.equal(compareMccUgRank(x,52),'invalid');
 assert.equal(compareMccUgRank('1',0),'invalid');
});
