import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateExamIdentityData,planExamIdentities,planHash,summary} from './import-verified-exam-identities.mjs';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=hostsModule.default??hostsModule;
const load=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=load(20),review={now:new Date('2026-12-27T00:00:00Z'),cohort:20};
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
test('21 distinct source exams, 21 notices and exact issuer hosts; no collisions through cohort 20',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,21);assert.equal(d.exams.filter(e=>e.examYear===2027).length,1);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),21);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),3);
 assert.equal(d.exams.reduce((n,e)=>n+e.institutionReferences.length,0),21);
 const all=Array.from({length:20},(_,i)=>i+1).flatMap(n=>load(n).exams),keys=new Set();
 assert.equal(all.length,648);
 for(const e of all)for(const k of new Set([e.slug,e.name,e.shortName,...e.aliases].map(identity))){assert(!keys.has(k));keys.add(k);}
 for(const e of d.exams){const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());}
});
test('specific dates, no postponed or guessed exam dates, and exact admission scope',()=>{
 const row=s=>source.exams.find(r=>r.slug===s);
 const date=(s,k)=>row(s).events.find(v=>v.key===k).date;
 assert.equal(date('uou-bed-entrance','test'),'2026-09-20');
 assert.equal(row('rbu-fine-arts-entrance').events.length,0);
 assert.equal(row('burdwan-pg-entrance').mode[0],'Online (CBT)');
 assert.equal(row('burdwan-llb-entrance').courseLinks[0].slug,'llb');
 assert.equal(date('davv-det','test'),'2026-12-10');
 assert.equal(date('geu-phd-entrance','test'),'2026-12-19');
 assert.equal(row('vivek-vurat').examYear,2027);
 assert.equal(date('vivek-vurat','test'),'2027-01-10');
 assert(row('rvrnri-phd-entrance').events.every(e=>e.tentative));
 assert.equal(row('ap-horticet').events.length,1);
 assert.equal(date('ap-horticet','counselling'),'2026-10-28T10:00:00+05:30');
 assert.equal(row('iar-phd-entrance').events.find(e=>e.key==='result').tentative,true);
 assert.equal(row('brabu-med-cet').events.length,0);
});
test('dry planner defers unmatched course candidates and rejects modified evidence',()=>{
 const docs={exams:[],examdates:[],courses:[]};const p=planExamIdentities('fixture',source,docs,review);const stats=summary(p);
 assert.equal(stats.identitiesToInsert,21);assert.equal(stats.eventsToInsert,21);assert.equal(stats.courseLinksToInsert,0);assert.equal(p.deferredCourseLinks.length,3);
 const again=planExamIdentities('fixture',source,{...docs,exams:[p.inserts.find(x=>x.exam.slug==='ap-horticet').exam]},review);
 assert(again.skipped.some(e=>e.slug==='ap-horticet'));assert.notEqual(planHash(again),planHash(p));
 const bad=structuredClone(source);bad.exams[0].events[0].date='2026-09-21';assert.throws(()=>validateExamIdentityData(bad,review));
});
