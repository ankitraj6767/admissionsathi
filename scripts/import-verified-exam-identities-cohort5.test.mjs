import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateExamIdentityData, planExamIdentities, planHash, summary } from './import-verified-exam-identities.mjs';
import * as issuerModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=issuerModule.default??issuerModule;
const load=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=load(5), review={now:new Date('2026-12-27T00:00:00Z'),cohort:5};
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
test('32 distinct source-pinned new exam identities, separately counted calendar milestones and contextual references',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,32);assert.equal(d.exams.filter(e=>e.examYear===2027).length,19);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),49);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),26);
 assert.equal(d.exams.reduce((n,e)=>n+e.institutionReferences.length,0),18);
 const all=[1,2,3,4,5].flatMap(n=>load(n).exams),keys=new Set();
 assert.equal(all.length,233);
 for(const e of all){for(const k of new Set([e.slug,e.name,e.shortName,...e.aliases].map(identity))){assert(!keys.has(k));keys.add(k);}}
 for(const e of d.exams){const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());}
});
test('issuer dates stay exact: tentative CEE, BITS, VIT, separate SRM phases and month-only Jammu Kashmir',()=>{
 const e=slug=>source.exams.find(e=>e.slug===slug);
 assert.deepEqual(e('assam-cee').events.map(v=>[v.date,v.endDate,v.tentative]),[['2027-01-22','2027-02-12',true],['2027-04-09','2027-04-21',true],['2027-04-25T11:00:00+05:30','2027-04-25T14:00:00+05:30',true]]);
 assert.equal(e('bits-baat').events.find(v=>v.key==='exam').date,'2027-03-28');assert(e('bits-baat').events.every(v=>v.tentative));
 assert.equal(e('vitree').events.find(v=>v.key==='apply-last').date,'2026-11-25');
 assert.equal(e('srmjeee-pg').events.length,4);
 const jk=source.exams.filter(e=>e.slug.startsWith('jkbopee-'));assert.equal(jk.length,7);assert(jk.every(e=>e.events.length===0&&e.purpose.includes('tentative application month')));
 assert.equal(e('ppmet').events.length,0);assert.equal(e('juet').events.length,0);
});
test('dry planner refuses altered source, leaves unverified course links deferred, never overwrites existing identity',()=>{
 const docs={exams:[],examdates:[],courses:[]};const p=planExamIdentities('fixture',source,docs,review);const stats=summary(p);
 assert.equal(stats.identitiesToInsert,32);assert.equal(stats.eventsToInsert,49);assert.equal(stats.courseLinksToInsert,0);assert.equal(p.deferredCourseLinks.length,26);
 const existing=planExamIdentities('fixture',source,{...docs,exams:[p.inserts.find(x=>x.exam.slug==='juet').exam]},review);
 assert(existing.skipped.some(e=>e.slug==='juet'));assert.notEqual(planHash(existing),planHash(p));
 const bad=structuredClone(source);bad.exams[0].events[0].endDate='2027-02-13';assert.throws(()=>validateExamIdentityData(bad,review));
});
