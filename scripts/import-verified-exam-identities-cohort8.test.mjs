import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateExamIdentityData,planExamIdentities,planHash,summary} from './import-verified-exam-identities.mjs';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=hostsModule.default??hostsModule;
const load=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=load(8),review={now:new Date('2026-12-27T00:00:00Z'),cohort:8};
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
test('30 exact new identities, 56 notices not new exams; no aliases collide across eight cohorts',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,30);assert.equal(d.exams.filter(e=>e.examYear===2027).length,20);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),56);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),23);
 assert.equal(d.exams.reduce((n,e)=>n+e.institutionReferences.length,0),28);
 const all=[1,2,3,4,5,6,7,8].flatMap(n=>load(n).exams),keys=new Set();
 assert.equal(all.length,334);
 for(const e of all)for(const k of new Set([e.slug,e.name,e.shortName,...e.aliases].map(identity))){assert(!keys.has(k));keys.add(k);}
 for(const e of d.exams){const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());}
});
test('time precision, tentative cycles and distinct exams; historical scope not promoted',()=>{
 const row=slug=>source.exams.find(r=>r.slug===slug);
 for(const slug of ['flame-feat','flame-fdat']){const d=row(slug);assert.equal(d.events.length,11);assert(d.events.every(v=>v.tentative));assert.equal(d.events.find(v=>v.key==='cycle4-early-test').date,'2027-04-16');}
 assert.equal(row('kiit-k-lat').events.find(v=>v.key==='exam').date,'2027-01-10');
 assert.equal(row('kiitee-management').events.find(v=>v.key==='exam').endDate,'2027-01-11');
 assert.equal(row('manav-rachna-mrnat').events.find(v=>v.key==='phase2').date,'2027-04-23');
 assert.equal(row('guru-kashi-phd-entrance').events[0].endDate,'2027-01-05T23:59:00+05:30');
 assert.equal(row('tg-cpget').examYear,2025);assert.equal(row('tg-cpget').events.length,0);
 assert.equal(row('snu-chennai-snucee').events.length,0);
});
test('safe dry plan; exact existing identity skipped, unknown courses deferred, mutation refused',()=>{
 const docs={exams:[],examdates:[],courses:[]};const p=planExamIdentities('fixture',source,docs,review);const stats=summary(p);
 assert.equal(stats.identitiesToInsert,30);assert.equal(stats.eventsToInsert,56);assert.equal(stats.courseLinksToInsert,0);assert.equal(p.deferredCourseLinks.length,23);
 const again=planExamIdentities('fixture',source,{...docs,exams:[p.inserts.find(x=>x.exam.slug==='pillai-pulse').exam]},review);
 assert(again.skipped.some(e=>e.slug==='pillai-pulse'));assert.notEqual(planHash(again),planHash(p));
 const bad=structuredClone(source);bad.exams[0].events[0].date='2026-12-13';assert.throws(()=>validateExamIdentityData(bad,review));
});
