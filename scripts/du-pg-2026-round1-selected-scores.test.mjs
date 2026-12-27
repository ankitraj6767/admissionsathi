import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as sourceModule from '../src/lib/du-pg-2026-round1-scores.ts';
import * as comparisonModule from '../src/lib/du-pg-score-comparison.ts';
const {DU_PG_COUNTS,DU_PG_CATEGORIES,parseDuPgFilters,queryDuPgScores,duPgScoresHref}=sourceModule.default??sourceModule;
const {DU_PG_PROGRAMMES,duPgScoreUnits,compareDuPgScore}=comparisonModule.default??comparisonModule;
const data=JSON.parse(readFileSync(new URL('../data/verified/du-cuet-pg-2026-round1-selected-scores.json',import.meta.url),'utf8'));

test('511 exact selected source rows, correct programme/paper/physical bulletin coordinates, bounded source paging',()=>{
 assert.deepEqual(DU_PG_COUNTS,{rows:511,programmes:5,categories:14,departments:40});
 assert.equal(data.sourceSha256,'e678fbb08665bfc94e1c59e863b1940cbfa7aabd4f09b1ddbfaef566167ec7d4');
 const first=queryDuPgScores(parseDuPgFilters({}));
 assert.equal(first.total,511);assert.equal(first.rows.length,24);
 assert.equal(queryDuPgScores(parseDuPgFilters({page:'2'})).rows.length,24);
 for(const programme of DU_PG_PROGRAMMES){
  for(const category of DU_PG_CATEGORIES){
   const filters=parseDuPgFilters({programme:programme.label,category});
   const result=queryDuPgScores(filters);
   assert.equal(result.total,result.rows.length);
   const expected=data.rows.filter(row=>row.programme===programme.label&&row.category===category);
   assert.deepEqual(result.rows,expected);
   assert(result.rows.every(row=>row.paper===programme.paper&&row.boiPage===programme.boiPage));
  }
 }
 const mca=queryDuPgScores(parseDuPgFilters({programme:'MASTER OF COMPUTER APPLICATION',category:'C1 UR'}));
 assert.equal(mca.total,1);assert.equal(mca.rows[0].score,228);assert.equal(mca.rows[0].serial,1331);assert.equal(mca.rows[0].paper,'SCQP09');
 const econ=queryDuPgScores(parseDuPgFilters({programme:'MASTER OF ARTS (ECONOMICS)',category:'C1 UR'}));
 assert.equal(econ.rows[0].score,253);
 const econ2=queryDuPgScores(parseDuPgFilters({programme:'MASTER OF ARTS (ECONOMICS)',category:'C2 UR'}));
 assert.equal(econ2.rows[0].score,244);
 const political=queryDuPgScores(parseDuPgFilters({programme:'MASTER OF ARTS (POLITICAL SCIENCE)',category:'C1 UR'}));
 assert.equal(political.total,25);assert.equal(political.pageCount,1);
 assert.equal(political.rows.filter(row=>row.score<=225).length,1);
});

test('exact programme / printed category / department and score basis only; no malformed prefix or category widening',()=>{
 const filters=parseDuPgFilters({programme:'MASTER OF COMPUTER APPLICATION',category:'C1 UR'});
 const row=queryDuPgScores(filters).rows[0];
 assert.equal(compareDuPgScore('228',row,filters,true),'at-or-above');
 assert.equal(compareDuPgScore('227.9999999999',row,filters,true),'below');
 for(const raw of ['228garbage','300.0000000001','301','-75.0000000001','1e2','003',''])assert.equal(duPgScoreUnits(raw),null);
 assert.equal(duPgScoreUnits('-75'),-75*10_000_000_000);
 assert.equal(compareDuPgScore('228',row,filters,false),'not-comparable');
 for(const override of [{category:'C2 UR'},{programme:'MASTER OF ARTS (ECONOMICS)'},{department:'Another centre'},{invalid:true}]){
  assert.equal(compareDuPgScore('300',row,{...filters,...override},true),'not-comparable');
 }
 assert.equal(compareDuPgScore('300',{...row,paper:'COQP10'},filters,true),'not-comparable');
 for(const bad of [{programme:['MASTER OF COMPUTER APPLICATION','MASTER OF COMMERCE']},{category:'UR'},{category:['C1 UR','C2 UR']},{department:'fake'},{page:'0'}]){
  const invalid=parseDuPgFilters(bad);assert(invalid.invalid);assert.throws(()=>queryDuPgScores(invalid));
 }
 assert.equal(queryDuPgScores(parseDuPgFilters({programme:filters.programme,category:'C2 UR'})).total,0);
 const dest=new URL(duPgScoresHref(filters,2),'https://example.invalid');
 assert.equal(dest.searchParams.get('programme'),filters.programme);assert.equal(dest.searchParams.get('category'),'C1 UR');assert.equal(dest.searchParams.get('page'),'2');
 assert.equal(dest.searchParams.has('score'),false);
});
