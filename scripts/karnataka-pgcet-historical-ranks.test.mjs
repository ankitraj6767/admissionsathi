import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as libModule from '../src/lib/karnataka-pgcet-historical-ranks.ts';
import * as comparisonModule from '../src/lib/karnataka-pgcet-rank-comparison.ts';
const {readKeaPgcetSource,KEA_PGCET_COUNTS,KEA_PGCET_PAGE_SIZE,parseKeaPgcetFilters,searchKeaPgcet,keaPgcetHref}=libModule.default??libModule;
const {compareKeaPgcetRank,parseKeaPgcetRank}=comparisonModule.default??comparisonModule;
const raw=JSON.parse(readFileSync(new URL('../data/verified/karnataka-pgcet-2025-mba-mca-cutoffs.json',import.meta.url)));
const search=params=>searchKeaPgcet(parseKeaPgcetFilters(params));
test('12 exact official PDFs, 234 pages, 5758 numeric cells and 20150 printed dashes retained',()=>{
 const d=readKeaPgcetSource(raw);
 assert.deepEqual(KEA_PGCET_COUNTS,{documents:12,pages:234,rows:3048,numericCells:5758,missingCells:20150,collegeCodes:487});
 assert.equal(d.documents.length,12);
 for(const doc of d.documents){
  assert.equal(doc.rows.filter(r=>r.ambiguous).length,doc.programme==='MBA'?2:0);
  assert.equal(new Set(doc.rows.map(r=>r.id)).size,doc.rows.length);
  assert.match(doc.sourceUrl,/^https:\/\/cetonline\.karnataka\.gov\.in\/keawebentry456\/pgcet2025\/[^/?]+\.pdf$/);
 }
 const first=search({});assert.equal(first.rows.length,KEA_PGCET_PAGE_SIZE);assert.equal(first.total,315);assert.equal(first.categoryIndex,-1);
 const all=Array.from({length:first.pageCount},(_,i)=>search({page:String(i+1)})).flatMap(v=>v.rows);
 assert.equal(all.length,315);assert.equal(new Set(all.map(r=>r.id)).size,315);
});
test('exact source cells, distinct scope, round, programme, ambiguity and final missing data',()=>{
 const nsb=search({q:'B360',category:'GM'});assert.equal(nsb.rows.length,2);
 assert.deepEqual(nsb.rows.map(r=>[r.ordinal,r.ranks[5],r.ambiguous]),[[1,12868,true],[2,30230,true]]);
 assert.equal(compareKeaPgcetRank('1000',nsb.rows[0].ranks[5],nsb.rows[0].ambiguous),'ambiguous-source-row');
 const h=search({q:'B360',seat:'h',category:'GMH',missing:'1'});assert.equal(h.rows.length,2);
 assert.deepEqual(h.rows.map(r=>r.ranks[5]),[18750,null]);
 const final=search({round:'final',programme:'mca',q:'C401',category:'GM'});
 assert.equal(final.rows[0].ranks[5],15527);assert.equal(final.rows[0].page,1);
 const hFinal=search({round:'final',seat:'h',category:'GMH'});
 assert.equal(hFinal.document.numericCells,0);assert.equal(hFinal.total,0);assert.equal(hFinal.matched,316);
 const hWithMissing=search({round:'final',seat:'h',category:'GMH',missing:'1'});
 assert.equal(hWithMissing.total,316);assert.equal(hWithMissing.rows[0].ranks[5],null);
 const c=search({round:'second',programme:'mca',category:'GM'});assert.equal(c.document.round,'Second Round');assert.equal(c.document.programme,'MCA');
});
test('rank comparisons are exact same-list numeric comparisons, never missing-as-zero or ambiguity inference',()=>{
 for(const v of ['0','-2','1.2','1e3','1234567','abc',''])assert.equal(parseKeaPgcetRank(v),null);
 assert.equal(compareKeaPgcetRank('15527',15527,false),'at-or-ahead-of-recorded-cutoff');
 assert.equal(compareKeaPgcetRank('15528',15527,false),'behind-recorded-cutoff');
 assert.equal(compareKeaPgcetRank('100',null,false),'not-reported');
 assert.equal(compareKeaPgcetRank('100',15527,true),'ambiguous-source-row');
 assert.equal(compareKeaPgcetRank('0',15527,false),'invalid-input');
 assert.equal(compareKeaPgcetRank('1',0,false),'invalid-input');
});
test('bounded filters, category seat mismatch, page clamp, sort numeric then null',()=>{
 const invalid=parseKeaPgcetFilters({programme:'phd',round:['final'],seat:'h',category:'GM',q:'a@example.test',sort:'rank-asc',missing:'1',page:'1e2'});
 assert.deepEqual(invalid,{round:'first',programme:'mba',seat:'h',category:'',q:'',missing:false,sort:'source',page:1});
 const f=parseKeaPgcetFilters({programme:'mca',round:'second',seat:'h',category:'GMH',q:'Mysore',sort:'rank-desc',missing:'1',page:'3'});
 assert.equal(keaPgcetHref(f,2),'/karnataka-pgcet-historical-ranks?round=second&programme=mca&seat=h&category=GMH&q=Mysore&missing=1&sort=rank-desc&page=2');
 const sorted=search({category:'GM',sort:'rank-desc'});assert(sorted.rows.every((r,i)=>i===0||r.ranks[5]<=sorted.rows[i-1].ranks[5]));
 assert.equal(search({page:'9999'}).page,search({}).pageCount);
});
test('source pins refuse changed digits, URL, category order, shape and ordinal',()=>{
 for(const alter of [
  d=>d.documents[0].sourceUrl='https://example.test/kea.pdf',
  d=>d.documents[0].rows[0].ranks[5]=99999,
  d=>d.documents[0].columns.reverse(),
  d=>d.documents[0].rows.pop(),
  d=>d.documents[0].rows[0].ordinal=2,
 ]){const changed=structuredClone(raw);alter(changed);assert.throws(()=>readKeaPgcetSource(changed));}
});
