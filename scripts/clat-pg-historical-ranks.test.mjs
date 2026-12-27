import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as libModule from '../src/lib/clat-pg-historical-ranks.ts';
import * as comparisonModule from '../src/lib/clat-rank-comparison.ts';
const {CLAT_COUNTS,CLAT_ROUND_SOURCE,CLAT_PAGE_SIZE,parseClatFilters,queryClatRows,clatHref,CLAT_RESERVATIONS}=libModule.default??libModule;
const {validClatRank,compareClatRank}=comparisonModule.default??comparisonModule;
const data=JSON.parse(readFileSync(new URL('../data/verified/clat-2026-pg-round1-cutoffs.json',import.meta.url),'utf8'));

test('26 distinct official PG programme/list entries, 306 exact aggregate rows and marker counts',()=>{
 assert.deepEqual(CLAT_COUNTS,{programmes:26,reservationRows:306,airValues:259,categoryRankValues:259,deemedFulfilled:40,unlisted:7});
 assert.equal(data.exam,'CLAT 2026 PG');assert.equal(data.round,'First Provisional Allotment List');assert.equal(data.sourceIndex,CLAT_ROUND_SOURCE);
 assert.equal(new Set(data.entries.map(e=>e.label)).size,26);
 assert.equal(new Set(data.entries.map(e=>e.sourceUrl)).size,26);
 for(const e of data.entries){
  assert.match(e.sourceUrl,/^https:\/\/s3\.ap-south-1\.amazonaws\.com\/files2026\.consortiumofnlus\.ac\.in\/list1\/PG-[^?#]+\.pdf$/);
  assert.match(e.sourceSha256,/^[a-f0-9]{64}$/);
  const keys=new Set();
  for(const c of e.cutoffs){
   assert.deepEqual(Object.keys(c).sort(),['air','categoryRank','reservation','seats','sourcePage','type']);
   const key=c.type+'|'+c.reservation;assert(!keys.has(key));keys.add(key);
   assert(['vertical','horizontal'].includes(c.type));
   assert(c.sourcePage>=e.sourcePages[0]&&c.sourcePage<=e.sourcePages[1]);
   if(c.air==='**'){assert.equal(c.type,'horizontal');assert.equal(c.categoryRank,'**');}
   else if(c.air===null)assert.equal(c.categoryRank,'-');
   else {assert(validClatRank(c.air));assert(validClatRank(c.categoryRank));}
  }
 }
});
test('official NLSIU and NALSAR examples distinguish AIR, category ranks, reservation and markers',()=>{
 const n=data.entries[0];
 assert.equal(n.cutoffs.find(x=>x.reservation==='General (General)').air,'87');
 assert.deepEqual(n.cutoffs.find(x=>x.reservation==='Scheduled Caste (SC)'),{reservation:'Scheduled Caste (SC)',type:'vertical',seats:18,air:'1402',categoryRank:'56',sourcePage:5});
 assert.equal(n.cutoffs.find(x=>x.reservation==='Women (W)').air,'**');
 assert.equal(n.cutoffs.find(x=>x.reservation==='General Category of Karnataka (GC-KA)').type,'horizontal');
 const nalsar=data.entries[1];
 assert.equal(nalsar.cutoffs.find(x=>x.reservation==='General (General)').air,'114');
 assert.equal(nalsar.cutoffs.find(x=>x.reservation==='General Category of Telangana (GC-TL)').categoryRank,'13');
 const nulls=data.entries.flatMap(x=>x.cutoffs).filter(x=>x.air===null);
 assert(nulls.some(x=>x.reservation==='Transgenders (Kerala) (T-KL)'&&x.categoryRank==='-'));
});
test('server-paged exact filters do not collapse category or horizontal scope; invalid repeated parameters fail closed',()=>{
 const first=queryClatRows(parseClatFilters({}));
 assert.equal(first.total,306);assert.equal(first.rows.length,CLAT_PAGE_SIZE);
 const category='vertical|Scheduled Caste (SC)';
 const filters=parseClatFilters({reservation:category,type:'vertical'});
 const result=queryClatRows(filters);
 assert(result.total>1&&result.rows.every(x=>x.type==='vertical'&&x.reservation==='Scheduled Caste (SC)'));
 const href=new URL(clatHref(filters,2),'https://example.invalid');
 assert.equal(href.searchParams.get('reservation'),category);assert.equal(href.searchParams.get('page'),'2');
 for(const query of [{reservation:['x','y']},{programme:'99'},{reservation:'fake'},{type:'mixed'},{page:'0'}]){
  const invalid=parseClatFilters(query);assert(invalid.invalid);assert.throws(()=>queryClatRows(invalid));
 }
 assert(CLAT_RESERVATIONS.some(x=>x.key==='horizontal|Women (W)'));
 assert.equal(queryClatRows(parseClatFilters({reservation:'horizontal|Women (W)',type:'vertical'})).total,0);
});
test('exact numeric rank comparisons preserve marker nulls, reject zero and never conflate metrics',()=>{
 assert.equal(compareClatRank('57','57'),'at-or-better');assert.equal(compareClatRank('58','57'),'beyond');
 assert.equal(compareClatRank('3072','3072'),'at-or-better');assert.equal(compareClatRank('3073','3072'),'beyond');
 assert.equal(compareClatRank('1','**'),'deemed-fulfilled');assert.equal(compareClatRank('1',null),'not-listed');assert.equal(compareClatRank('1','-'),'not-listed');
 for(const input of ['0','-1','1.2','1e3','', 'NaN','10000000'])assert.equal(compareClatRank(input,'100'),'invalid');
});

test('bounded exact PG reservation pool includes all 26 General lists and preserves PWD markers',()=>{
 const exact=queryClatRows(parseClatFilters({reservation:'vertical|General (General)'}));
 assert.equal(exact.total,26);assert.equal(exact.rows.length,26);assert.equal(exact.pageCount,1);
 assert.equal(new Set(exact.rows.map(r=>r.entryId)).size,26);
 assert.equal(exact.rows.filter(r=>compareClatRank('1000',r.air)==='at-or-better').length,13);
 assert.equal(exact.rows.filter(r=>compareClatRank('1000',r.air)==='beyond').length,13);
 const pwd=queryClatRows(parseClatFilters({reservation:'horizontal|Person With Disability (PWD)'}));
 assert.equal(pwd.total,24);
 assert.equal(pwd.rows.filter(r=>compareClatRank('1000',r.air)==='at-or-better').length,21);
 assert.equal(pwd.rows.filter(r=>compareClatRank('1000',r.air)==='deemed-fulfilled').length,3);
 assert(CLAT_RESERVATIONS.some(option=>option.key.length>220));
 assert(parseClatFilters({reservation:'x'.repeat(513)}).invalid);
 for(const option of CLAT_RESERVATIONS){
  const result=queryClatRows(parseClatFilters({reservation:option.key}));
  assert.equal(result.total,result.rows.length);
  assert(result.rows.every(row=>row.type+'|'+row.reservation===option.key));
 }
});
