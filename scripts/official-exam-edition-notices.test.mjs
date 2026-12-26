import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as libModule from '../src/lib/official-exam-edition-notices.ts';
import * as catalogueModule from '../src/lib/official-exam-catalogue.ts';
const {getOfficialExamEditionNotice,officialExamDisplayEvents,readOfficialExamEditionNotices}=libModule.default??libModule;
const {getOfficialExamCatalogueRecords,OFFICIAL_EXAM_COUNTS,formatOfficialExamDate}=catalogueModule.default??catalogueModule;
const source=JSON.parse(readFileSync(new URL('../data/verified/official-exam-edition-notices.json',import.meta.url)));
test('UID is a later edition of same family, CMI refines existing exact date without duplicating milestone',()=>{
 const base=getOfficialExamCatalogueRecords(),uid=base.find(r=>r.slug==='uid-dat'),cmi=base.find(r=>r.slug==='cmi-entrance');
 assert.equal(base.filter(r=>r.slug==='uid-dat').length,1);
 assert.equal(base.filter(r=>r.slug==='cmi-entrance').length,1);
 assert.equal(OFFICIAL_EXAM_COUNTS.identities,base.length);
 assert.equal(uid.examYear,2026);assert.equal(uid.events.length,0);
 assert.deepEqual(getOfficialExamEditionNotice('uid-dat').events,[{key:'tier-one',event:'Tier I online UID DAT',date:'2027-01-03',endDate:'2027-01-04',tentative:false}]);
 assert.equal(officialExamDisplayEvents(uid).length,0);
 assert.equal(cmi.events[0].date,'2027-05-15');
 const revised=officialExamDisplayEvents(cmi);assert.equal(revised.length,cmi.events.length);
 assert.equal(revised[0].date,'2027-05-15T14:00:00+05:30');
 assert.match(formatOfficialExamDate(revised[0].date),/IST/);
 assert.equal(getOfficialExamEditionNotice('not-an-exam'),undefined);
});
test('fails closed for changed source URL, slug, edition, invalid day or date precision remapping',()=>{
 for(const alter of [
  m=>m.records[0].sourceUrl='https://uid.edu.in/?token=private',
  m=>m.records[0].slug='cmi-entrance',
  m=>m.records[0].examYear=2026,
  m=>m.records[0].events[0].date='2027-02-30',
  m=>m.records[1].events[0].key='another-event',
  m=>m.records[1].events[0].date='2027-05-16T14:00:00+05:30',
  m=>m.records[1].events[0].date='2027-05-15',
 ]){const copy=structuredClone(source);alter(copy);assert.throws(()=>readOfficialExamEditionNotices(copy));}
});
