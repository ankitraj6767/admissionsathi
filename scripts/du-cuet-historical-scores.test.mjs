import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as libraryModule from '../src/lib/du-cuet-historical-scores.ts';
import * as compareModule from '../src/lib/historical-score-comparison.ts';
const {DU_ROUND_ONE_COUNTS,DU_ROUND_ONE_CATEGORIES,DU_ROUND_ONE_SOURCE,parseDuFilters,queryDuScores,duScoresHref,PAGE_SIZE}=libraryModule.default??libraryModule;
const {decimalScore,compareHistoricalScore}=compareModule.default??compareModule;
const data=JSON.parse(readFileSync(new URL('../data/verified/du-cuet-2026-round1-scores.json',import.meta.url),'utf8'));

test('issuer table covers all 58 source pages, unique consecutive serials, exact category columns, decimal values, retained blanks',()=>{
 assert.equal(data.academicCycle,'2026-27');assert.equal(data.round,'Round I');
 assert.equal(data.sourceUrl,DU_ROUND_ONE_SOURCE);assert.deepEqual(data.categories,DU_ROUND_ONE_CATEGORIES);
 assert.match(data.sourceSha256,/^[0-9a-f]{64}$/);
 assert.equal(data.rows.length,DU_ROUND_ONE_COUNTS.rows);assert.equal(data.rows.length,1393);
 assert.deepEqual(DU_ROUND_ONE_COUNTS,{rows:1393,colleges:67,programmeLabels:221,scores:8209,blanks:7114});
 assert.equal(new Set(data.rows.map(row=>row[1])).size,58);
 assert(data.rows.every((row,i)=>row[0]===i+1 && row.length===15 && row.slice(4).every(v=>v===null||/^-?\d+(?:\.\d{1,4})?$/.test(v))));
 assert.equal(DU_ROUND_ONE_COUNTS.scores+DU_ROUND_ONE_COUNTS.blanks,data.rows.length*11);
 assert.equal(new Set(data.rows.map(row=>JSON.stringify([row[2],row[3]]))).size,data.rows.length);
 // Exact independently reviewed cells from page 1, including genuine blank category positions.
 assert.deepEqual(data.rows[0],[1,1,'Acharya Narendra Dev College','B.Com. (Hons.)','718.5747','569.0049','484.8911','139.9449','628.5515',null,null,'283.6192','717.1988',null,'241.2434']);
 assert.equal(data.rows[1][10],'309.9531');
 assert.deepEqual(data.continuations,[{serial:1276,fromPage:53,toPage:54}]);
 assert(data.rows[1275][3].endsWith('(Economics/History/Political Science/Philosophy))'));
});
test('unscoped server returns at most 24 rows and one selected score per record, preserving filter and page total',()=>{
 const start=queryDuScores(parseDuFilters({}));
 assert.equal(start.total,data.rows.length);assert.equal(start.rows.length,PAGE_SIZE);
 assert.deepEqual(Object.keys(start.rows[0]).sort(),['category','college','programme','score','serial','sourceEndPage','sourcePage']);
 const next=queryDuScores(parseDuFilters({page:'2'}));assert.equal(next.rows[0].serial,25);
 const last=queryDuScores(parseDuFilters({page:'999'}));assert.equal(last.page,last.pageCount);
 const filtered=parseDuFilters({programme:'B.Com. (Hons.)',category:'OBC-NCL',sort:'score-desc'});
 const result=queryDuScores(filtered);
 assert(result.total>1);
 for(const r of result.rows){
  assert.equal(r.programme,'B.Com. (Hons.)');
  assert.equal(r.category,'OBC-NCL');
  assert.equal(r.score,data.rows[r.serial-1][5]);
 }
 const listed=result.rows.filter(x=>x.score!==null);
 assert(listed.every((x,i)=>i===0||Number(x.score)<=Number(listed[i-1].score)));
 const parsed=new URL(duScoresHref(filtered,2),'https://example.invalid'); assert.equal(parsed.searchParams.get('programme'),filtered.programme);assert.equal(parsed.searchParams.get('category'),'OBC-NCL');assert.equal(parsed.searchParams.get('page'),'2');
});
test('bad or repeated query filters fail closed and exact no-result is not broadened',()=>{
 for(const q of [{category:['UR','SC']},{category:'unknown'},{college:'made-up'},{programme:'made-up'},{sort:'fake'},{page:'0'}]){
  const filters=parseDuFilters(q);assert(filters.invalid);assert.throws(()=>queryDuScores(filters));
 }
 const f=parseDuFilters({college:'Acharya Narendra Dev College',programme:'B.Com. (Hons.)',category:'SIKH'});
 const r=queryDuScores(f);assert.equal(r.rows.length,1);assert.equal(r.rows[0].score,null);assert.equal(r.listed,0);
});
test('decimal comparison is exact, browser-local semantics distinguish below and blank without claiming admission',()=>{
 assert.equal(decimalScore('718.5747'),7185747);
 assert.equal(compareHistoricalScore('718.5747','718.5747'),'at-or-above');
 assert.equal(compareHistoricalScore('718.5746','718.5747'),'below');
 assert.equal(compareHistoricalScore('718.5748','718.5747'),'at-or-above');
 assert.equal(compareHistoricalScore('0',null),'not-listed');
 assert.equal(compareHistoricalScore('-1.2','-1.2001'),'at-or-above');
 for(const v of ['1e3','abc','1.12345','NaN','10000',''])assert.equal(compareHistoricalScore(v,'10'),'invalid');
});

test('all exact reviewed DU programme pools fit 64 rows and preserve each category-column score and blanks',()=>{
 const programmes=new Set(data.rows.map(x=>x[3]));
 assert.equal(programmes.size,221);
 for(const programme of programmes){
  for(const category of DU_ROUND_ONE_CATEGORIES){
   const results=queryDuScores(parseDuFilters({programme,category}));
   assert.equal(results.total,results.rows.length);
   assert(results.total<=55&&results.rows.every(row=>row.programme===programme&&row.category===category));
   assert.equal(new Set(results.rows.map(row=>row.college)).size,results.total);
   for(const row of results.rows)assert.equal(row.score,data.rows[row.serial-1][4+DU_ROUND_ONE_CATEGORIES.indexOf(category)]);
  }
 }
 for(const [category,above,below,blank] of [['UR',14,41,0],['OBC-NCL',37,13,5],['SIKH',4,0,51]]){
  const results=queryDuScores(parseDuFilters({programme:'B.Com. (Hons.)',category}));
  assert.equal(results.total,55);
  assert.equal(results.rows.filter(r=>compareHistoricalScore('700',r.score)==='at-or-above').length,above);
  assert.equal(results.rows.filter(r=>compareHistoricalScore('700',r.score)==='below').length,below);
  assert.equal(results.rows.filter(r=>compareHistoricalScore('700',r.score)==='not-listed').length,blank);
 }
});
