import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as libModule from '../src/lib/ipu-btech-historical-ranks.ts';
import * as cmpModule from '../src/lib/ipu-btech-rank-comparison.ts';
const {readIpuBtechSource,IPU_BTECH_COUNTS,IPU_BTECH_PAGE_SIZE,parseIpuBtechFilters,searchIpuBtech,ipuBtechHref}=libModule.default??libModule;
const {parseIpuBtechRank,compareIpuBtechRank}=cmpModule.default??cmpModule;
const source=JSON.parse(readFileSync(new URL('../data/verified/ipu-btech-2026-round2-3-cutoffs.json',import.meta.url)));
const search=params=>searchIpuBtech(parseIpuBtechFilters(params));
test('all 240 printed programme rows, 1496 rank pairs, 331 annotated and 3784 blanks preserved',()=>{
 assert.deepEqual(IPU_BTECH_COUNTS,{documents:2,sourceRows:240,numericPairs:1496,annotatedPairs:331,reversedAnnotatedPairs:31,missingCells:3784,plainOrderedPairs:1165});
 const d=readIpuBtechSource(source);
 assert.deepEqual(d.documents.map(v=>[v.round,v.sourceRows,v.entries.length,v.reversedCells]),[[2,120,763,17],[3,120,733,14]]);
 for(const doc of d.documents)assert.equal(new Set(doc.entries.map(r=>r.id)).size,doc.entries.length);
 const first=search({});assert.equal(first.total,733);assert.equal(first.rows.length,IPU_BTECH_PAGE_SIZE);
 const all=Array.from({length:first.pageCount},(_,i)=>search({page:String(i+1)})).flatMap(v=>v.rows);
 assert.equal(all.length,733);assert.equal(new Set(all.map(r=>r.id)).size,733);
});
test('source exact plain endpoints and priority annotations, including reversed cells, are not normalized',()=>{
 const d=readIpuBtechSource(source);
 const r3=d.documents[1].entries;
 const cell=r3.find(r=>r.serial===1&&r.category==='OPNOHS');
 assert.deepEqual([cell.minRank,cell.maxRank,cell.minAnnotation,cell.maxAnnotation,cell.comparable],[126645,189382,'','',true]);
 const priority=r3.find(r=>r.serial===13&&r.category==='OPDFHS');
 assert.deepEqual([priority.minRank,priority.maxRank,priority.minAnnotation,priority.maxAnnotation,priority.comparable],[1479247,936679,'(P-VI)','(P-VIII)',false]);
 assert.equal(priority.printed,'Min Rank - 1479247(P-VI) Max Rank - 936679(P-VIII)');
 assert.equal(compareIpuBtechRank('100000',priority.minRank,priority.maxRank,priority.minAnnotation,priority.maxAnnotation,true),'source-priority-not-comparable');
 const plainR2=d.documents[0].entries.find(r=>r.serial===1&&r.category==='SCNOHS');
 assert.deepEqual([plainR2.minRank,plainR2.maxRank],[495622,799899]);
 assert.equal(search({round:'3',category:'OPDFHS',unannotated:'1'}).total,0);
});
test('only verified same-list unannotated integer ranks may compare; no implicit AIR',()=>{
 assert.equal(compareIpuBtechRank('189382',126645,189382,'','',false),'confirm-source-rank-list');
 assert.equal(compareIpuBtechRank('189382',126645,189382,'','',true),'at-or-ahead-of-printed-max-rank');
 assert.equal(compareIpuBtechRank('189383',126645,189382,'','',true),'behind-printed-max-rank');
 assert.equal(compareIpuBtechRank('100',1000,500,'','',true),'source-priority-not-comparable');
 assert.equal(compareIpuBtechRank('100',500,1000,'(P-','',true),'source-priority-not-comparable');
 for(const raw of ['0','-1','1.2','99.99','1e5','abcdefgh','10000000'])assert.equal(parseIpuBtechRank(raw),null);
});
test('query validation and exact round category; filters are paged and do not expose rank input',()=>{
 const f=parseIpuBtechFilters({round:'2',category:'SCDFHS',q:'x@example.test',unannotated:'1',page:'1e2'});
 assert.deepEqual(f,{round:'2',category:'',q:'',unannotated:true,page:1});
 const good=parseIpuBtechFilters({round:'2',category:'OPNOHS',q:'Bhagwan Parshuram',unannotated:'1',page:'2'});
 assert.equal(ipuBtechHref(good,3),'/ipu-btech-historical-ranks?round=2&category=OPNOHS&q=Bhagwan+Parshuram&unannotated=1&page=3');
 assert.equal(search({page:'9999'}).page,search({}).pageCount);
});
test('literal source-row pins fail closed for mutation, source URL drift, category shifts or missing row',()=>{
 for(const mutate of [
  d=>d.documents[0].sourceUrl='https://example.org/source.pdf',
  d=>d.documents[0].columns.reverse(),
  d=>d.documents[0].rows[0].cells[7][0]=999,
  d=>d.documents[1].rows.pop(),
  d=>d.documents[1].rows[0].serial=2,
 ]){const m=structuredClone(source);mutate(m);assert.throws(()=>readIpuBtechSource(m));}
});
