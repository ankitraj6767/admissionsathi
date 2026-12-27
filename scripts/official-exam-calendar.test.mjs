import test from 'node:test';
import assert from 'node:assert/strict';
import * as libModule from '../src/lib/official-exam-calendar.ts';
import * as catalogueModule from '../src/lib/official-exam-catalogue.ts';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {OFFICIAL_EXAM_CALENDAR_COUNTS,OFFICIAL_EXAM_CALENDAR_PAGE_SIZE,parseOfficialExamCalendarFilters,searchOfficialExamCalendar,officialExamCalendarHref,sourceCalendarDateLabel}=libModule.default??libModule;
const {formatOfficialExamDate,OFFICIAL_EXAM_COUNTS}=catalogueModule.default??catalogueModule;
const {exactExamIssuerQueryUrls}=hostsModule.default??hostsModule;
const now=new Date('2026-12-26T23:00:00Z'); // 27 Dec in India
const search=params=>searchOfficialExamCalendar(parseOfficialExamCalendarFilters(params),now);
test('exact 1939 base + 1 UID supplement, same CMI identity and exact time, bounded 36-row pages',()=>{
 assert.deepEqual(OFFICIAL_EXAM_CALENDAR_COUNTS,{baseMilestones:1939,editionSupplementMilestones:1,refinedMilestones:1,total:1940,examsWithDates:649});
 assert.equal(OFFICIAL_EXAM_COUNTS.events,1939);
 const first=search({});assert.equal(first.today,'2026-12-27');assert.equal(first.total,1940);assert.equal(first.rows.length,OFFICIAL_EXAM_CALENDAR_PAGE_SIZE);assert.equal(first.start,1);assert.equal(first.end,36);
 const all=Array.from({length:first.pageCount},(_,i)=>search({page:String(i+1)})).flatMap(p=>p.rows);
 assert.equal(all.length,1940);assert.equal(new Set(all.map(r=>r.id)).size,1940);
 const queryRows=all.filter(row=>new URL(row.sourceUrl).search);
 assert.equal(queryRows.length,31);
 for(const row of all){
  const u=new URL(row.sourceUrl);
  assert.equal(u.protocol,'https:');assert.equal(u.username,'');assert.equal(u.password,'');assert.equal(u.port,'');
  if(u.search)assert(Object.hasOwn(exactExamIssuerQueryUrls,row.examSlug)&&exactExamIssuerQueryUrls[row.examSlug].includes(row.sourceUrl));
 }
 const uid=all.filter(r=>r.examSlug==='uid-dat');assert.equal(uid.length,1);assert.equal(uid[0].edition,2027);assert.equal(uid[0].evidenceKind,'newer-edition');
 const cmi=all.filter(r=>r.examSlug==='cmi-entrance');assert.equal(cmi.length,1);assert.equal(cmi[0].date,'2027-05-15T14:00:00+05:30');assert.equal(cmi[0].evidenceKind,'date-precision');
 assert.match(formatOfficialExamDate(cmi[0].date),/IST/);
 assert(!formatOfficialExamDate(uid[0].date).includes('IST'));
});
test('bounded exact exam/edition filters, interval overlap and no reverse date range guessing',()=>{
 assert.equal(search({exam:'uid-dat',year:'2027',from:'2027-01-04',to:'2027-01-04'}).total,1);
 assert.equal(search({exam:'uid-dat',year:'2026'}).total,0);
 assert.equal(search({exam:'uid-dat',from:'2027-01-05'}).total,0);
 assert.equal(search({q:'KCET',year:'2026',category:'Engineering'}).total,2);
 const old=search({exam:'iimb-ug-admission-test',year:'2027',from:'2026-11-15',to:'2026-11-15'});
 assert.equal(old.total,1);assert.equal(old.rows[0].edition,2027);assert.equal(sourceCalendarDateLabel(old.rows[0],old.today),'Past dated notice');
 const reversed=search({from:'2027-02-02',to:'2027-01-01'});assert.equal(reversed.total,0);assert.equal(reversed.rangeInvalid,true);
 assert.equal(search({exam:'cg-pet',year:'2027'}).rows[0].tentative,true);
});
test('source date relation split is exhaustive, future first, never application open status',()=>{
 const future=search({timing:'today-or-later'}),past=search({timing:'past'});
 assert.equal(future.total+past.total,1940);
 assert(future.rows.every(r=>(r.endDate??r.date).slice(0,10)>=future.today));
 assert(past.rows.every(r=>(r.endDate??r.date).slice(0,10)<past.today));
 assert.equal(sourceCalendarDateLabel(search({exam:'uid-dat'}).rows[0],future.today),'Future dated notice');
 assert.equal(sourceCalendarDateLabel(search({exam:'uid-dat'}).rows[0],'2027-01-04'),'Date interval includes today');
 assert.equal(sourceCalendarDateLabel(search({exam:'uid-dat'}).rows[0],'2027-01-05'),'Past dated notice');
});
test('reject unsafe search/date/exam query; safe canonical pagination and clamped page',()=>{
 const invalid=parseOfficialExamCalendarFilters({q:'https://example.com',exam:'__proto__',year:'9999',category:['Engineering'],from:'2027-02-30',to:['2027-02-01'],timing:'open',page:'1e2'});
 assert.deepEqual(invalid,{q:'',category:'',exam:'',year:'',from:'',to:'',timing:'',page:1,rangeInvalid:false});
 const f=parseOfficialExamCalendarFilters({q:'  KCET ',exam:'karnataka-ugcet',year:'2026',category:'Engineering',from:'2026-01-01',to:'2026-12-31',timing:'past',page:'2'});
 assert.equal(officialExamCalendarHref(f,3),'/official-exam-calendar?q=KCET&exam=karnataka-ugcet&year=2026&category=Engineering&from=2026-01-01&to=2026-12-31&timing=past&page=3');
 assert.equal(search({page:'9999'}).page,search({}).pageCount);
});

test('exact retired DPU calendar slug resolves to a single two-milestone family without widening',()=>{
 const old=search({exam:'dpu-gbsrc-entrance'}),active=search({exam:'dpu-aie-test'});
 assert.deepEqual(old,active);assert.equal(active.total,2);
 assert(active.rows.every(e=>e.examSlug==='dpu-aie-test'));
 assert.equal(parseOfficialExamCalendarFilters({exam:'DPU-GBSRC-ENTRANCE'}).exam,'');
 assert.equal(parseOfficialExamCalendarFilters({exam:['dpu-gbsrc-entrance']}).exam,'');
 assert.equal(officialExamCalendarHref(parseOfficialExamCalendarFilters({exam:'dpu-gbsrc-entrance'})),'/official-exam-calendar?exam=dpu-aie-test');
});
