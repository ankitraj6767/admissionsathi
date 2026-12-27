import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateExamIdentityData,planExamIdentities,planHash,summary} from './import-verified-exam-identities.mjs';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=hostsModule.default??hostsModule;
const load=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=load(12),review={now:new Date('2026-12-27T00:00:00Z'),cohort:12};
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
test('28 distinct source exams, 21 notices and exact issuer hosts; no collisions through cohort 12',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,28);assert.equal(d.exams.filter(e=>e.examYear===2027).length,10);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),21);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),9);
 assert.equal(d.exams.reduce((n,e)=>n+e.institutionReferences.length,0),27);
 const all=[1,2,3,4,5,6,7,8,9,10,11,12].flatMap(n=>load(n).exams),keys=new Set();
 assert.equal(all.length,452);
 for(const e of all)for(const k of new Set([e.slug,e.name,e.shortName,...e.aliases].map(identity))){assert(!keys.has(k));keys.add(k);}
 for(const e of d.exams){const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());}
});



test('official source precision, edition scope and exam versus application dates',()=>{
 const row=slug=>source.exams.find(r=>r.slug===slug);
 assert.equal(row('neet-mds').examYear,2026);assert.equal(row('neet-mds').events.length,0);
 assert.equal(row('nbems-fet').examYear,2025);assert.equal(row('nbems-fet').events.length,0);
 assert.equal(row('niper-jee').events.find(v=>v.key==='exam').date,'2026-06-13');
 assert(!row('niper-jee').events.some(v=>v.key==='correction'));
 assert.equal(row('nfsu-nfat').events[0].date,'2025-06-28');assert.equal(row('nfsu-nfat').examYear,2025);
 assert.equal(row('iit-madras-bs-qualifier').events[0].date,'2027-01-29');
 assert(row('iit-madras-bs-qualifier').events.every(v=>v.key.endsWith('-apply')));
 assert.equal(row('gim-gaat').events[0].date,'2027-01-31');
 assert.equal(row('mgm-dat').events.find(v=>v.key==='exam').date,'2027-04-17');
 assert.equal(row('somaiya-svuet').events.length,4);
});
test('dry planner defers unmatched course candidates and rejects modified evidence',()=>{
 const docs={exams:[],examdates:[],courses:[]};const p=planExamIdentities('fixture',source,docs,review);const stats=summary(p);
 assert.equal(stats.identitiesToInsert,28);assert.equal(stats.eventsToInsert,21);assert.equal(stats.courseLinksToInsert,0);assert.equal(p.deferredCourseLinks.length,9);
 const again=planExamIdentities('fixture',source,{...docs,exams:[p.inserts.find(x=>x.exam.slug==='niper-jee').exam]},review);
 assert(again.skipped.some(e=>e.slug==='niper-jee'));assert.notEqual(planHash(again),planHash(p));
 const bad=structuredClone(source);bad.exams.find(e=>e.slug==='niper-jee').events[0].date='2026-05-24';assert.throws(()=>validateExamIdentityData(bad,review));
});
