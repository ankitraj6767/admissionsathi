import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateExamIdentityData,planExamIdentities,planHash,summary} from './import-verified-exam-identities.mjs';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=hostsModule.default??hostsModule;
const load=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=load(15),review={now:new Date('2026-12-27T00:00:00Z'),cohort:15};
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
test('21 distinct source exams, 45 notices and exact issuer hosts; no collisions through cohort 15',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,21);assert.equal(d.exams.filter(e=>e.examYear===2027).length,13);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),45);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),6);
 assert.equal(d.exams.reduce((n,e)=>n+e.institutionReferences.length,0),18);
 const all=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15].flatMap(n=>load(n).exams),keys=new Set();
 assert.equal(all.length,532);
 for(const e of all)for(const k of new Set([e.slug,e.name,e.shortName,...e.aliases].map(identity))){assert(!keys.has(k));keys.add(k);}
 for(const e of d.exams){const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());}
});






test('actual 2027 notices and scope separation; revised deadlines retained',()=>{
 const row=s=>source.exams.find(r=>r.slug===s);
 const date=(s,k)=>row(s).events.find(v=>v.key===k).date;
 assert.equal(date('hp-polytechnic-pat','test'),'2027-05-16');
 assert.equal(date('hp-polytechnic-leet','test'),'2027-05-23');
 assert.equal(date('iucaa-inat','test'),'2027-01-17');
 assert.equal(date('pgdba-admission-test','application-deadline'),'2026-03-04');
 assert.equal(date('iimindore-pgpmx-aptitude','test'),'2027-01-10');
 assert.equal(date('iimnagpur-iimnat','r2-test'),'2027-04-18');
 assert.equal(date('act-international','feb-test'),'2027-02-12');
 assert.equal(row('act-international').events.find(v=>v.key==='feb-test').endDate,'2027-02-13');
 assert.equal(row('iima-iat').events.length,0);
 assert.equal(row('lnat').events.length,2);
 assert(!source.exams.some(r=>r.slug==='coding-nsat'));
 assert.equal(row('ssus-pg-cet').events.find(v=>v.key==='test-2').endDate,'2026-05-30');
});
test('dry planner defers unmatched course candidates and rejects modified evidence',()=>{
 const docs={exams:[],examdates:[],courses:[]};const p=planExamIdentities('fixture',source,docs,review);const stats=summary(p);
 assert.equal(stats.identitiesToInsert,21);assert.equal(stats.eventsToInsert,45);assert.equal(stats.courseLinksToInsert,0);assert.equal(p.deferredCourseLinks.length,6);
 const again=planExamIdentities('fixture',source,{...docs,exams:[p.inserts.find(x=>x.exam.slug==='hp-polytechnic-pat').exam]},review);
 assert(again.skipped.some(e=>e.slug==='hp-polytechnic-pat'));assert.notEqual(planHash(again),planHash(p));
 const bad=structuredClone(source);bad.exams[0].events[0].date='2026-04-28';assert.throws(()=>validateExamIdentityData(bad,review));
});
