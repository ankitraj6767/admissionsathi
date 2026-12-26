import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import * as sourceModule from '../src/lib/ipu-mba-historical-ranks.ts';
import * as compareModule from '../src/lib/ipu-mba-rank-comparison.ts';
const {IPU_MBA_COUNTS,readIpuMbaSource,parseIpuMbaFilters,searchIpuMba,ipuMbaHref}=sourceModule.default??sourceModule;
const {compareIpuMbaRank}=compareModule.default??compareModule;
const raw=()=>JSON.parse(readFileSync(new URL('../data/verified/ipu-mba-2026-round3-cutoffs.json',import.meta.url),'utf8'));
const search=p=>searchIpuMba(parseIpuMbaFilters(p));
test('exact official CAT, CMAT, CET route totals and source program rows, no duplicate route',()=>{
 assert.deepEqual(IPU_MBA_COUNTS,{sourceRows:53,numericPairs:117,annotatedPairs:7,blankCells:469});
 assert.deepEqual(['CAT','CMAT','CET'].map(exam=>search({exam}).total),[36,20,61]);
 assert.deepEqual(['CAT','CMAT','CET'].map(exam=>search({exam}).document.sourceRows),[18,12,23]);
});
test('same institution/category, exact route-specific distinct printed rank pairs',()=>{
 const rows=['CAT','CMAT','CET'].map(exam=>search({exam,category:'NOIAAI',q:'Army Institute'}).rows.find(r=>r.serial===1));
 assert.deepEqual(rows.map(r=>[r.minRank,r.maxRank]),[[7,523],[2708,41291],[60,1226]]);
});
test('strict comparable rank only, annotations cannot compare, no percentile',()=>{
 assert.equal(compareIpuMbaRank('523',523,true,true),'at-or-ahead');
 assert.equal(compareIpuMbaRank('524',523,true,true),'behind');
 for(const v of ['', '99.9','0','-1','10e3',' 523','00523'])assert.equal(compareIpuMbaRank(v,523,true,true),null);
 assert.equal(compareIpuMbaRank('523',523,false,true),null);
 assert.equal(compareIpuMbaRank('523',523,true,false),null);
 assert.equal(readIpuMbaSource(raw()).documents.flatMap(d=>d.entries).filter(r=>!r.comparable).length,7);
});
test('route/category filter, 24 server page cap, fail closed URL input',()=>{
 assert.equal(search({exam:'CET'}).rows.length,24);
 assert.equal(search({exam:'CET',page:'9999'}).page,3);
 assert.equal(parseIpuMbaFilters({exam:'CMAT',category:'NONVAI'}).category,'');
 assert.equal(parseIpuMbaFilters({exam:['CAT','CMAT'],q:'https://fake.example',page:'0'}).q,'');
 assert.equal(ipuMbaHref(parseIpuMbaFilters({exam:'CET',category:'OPNOHS',q:'Army'}),2),'/ipu-mba-historical-ranks?exam=CET&category=OPNOHS&q=Army&page=2');
});
test('source pin rejects source URL, rank, annotation, route and category changes',()=>{
 for(const mutate of [
  m=>m.documents[0].sourceUrl='https://fake.example/abc.pdf',
  m=>m.documents[0].rows[0].cells[0][0]=123,
  m=>m.documents[0].rows[0].cells[0][1]='(fake)',
  m=>m.documents[0].route='CMAT',
  m=>m.documents[0].columns[0]='OPNOAI',
  m=>m.documents[1].rows.pop()
 ]){const m=raw();mutate(m);assert.throws(()=>readIpuMbaSource(m));}
});
