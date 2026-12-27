import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateExamIdentityData,planExamIdentities,planHash,summary} from './import-verified-exam-identities.mjs';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=hostsModule.default??hostsModule;
const load=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=load(18),review={now:new Date('2026-12-27T00:00:00Z'),cohort:18};
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
test('25 distinct source exams, 23 notices and exact issuer hosts; no collisions through cohort 18',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,25);assert.equal(d.exams.filter(e=>e.examYear===2027).length,6);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),23);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),12);
 assert.equal(d.exams.reduce((n,e)=>n+e.institutionReferences.length,0),25);
 const all=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18].flatMap(n=>load(n).exams),keys=new Set();
 assert.equal(all.length,601);
 for(const e of all)for(const k of new Set([e.slug,e.name,e.shortName,...e.aliases].map(identity))){assert(!keys.has(k));keys.add(k);}
 for(const e of d.exams){const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());}
});









test('official date scope, historical editions and no inferred dates from counselling',()=>{
 const row=s=>source.exams.find(r=>r.slug===s);
 const date=(s,k)=>row(s).events.find(v=>v.key===k).date;
 assert.equal(date('jd-gat','test'),'2027-01-16');
 assert.equal(date('manuu-entrance','regular-final-key'),'2026-05-26');
 assert.equal(date('hbsu-pg-entrance','test'),'2026-06-15');
 assert.equal(date('audisankara-aucet','test'),'2026-04-15');
 assert.equal(date('malla-reddy-mrsat','phase1-test'),'2026-12-27');
 assert.equal(row('malla-reddy-mrsat').examYear,2027);
 assert.equal(row('dhanamanjuri-pget').events.length,0);
 assert.equal(row('bongaigaon-pg-entrance').events.length,0);
 assert.equal(row('adbu-phd-entrance').events.find(v=>v.key==='test-interview-window').tentative,true);
 assert.equal(row('dtu-phd-entrance').events.find(v=>v.key==='test-window').endDate,'2026-11-27');
 assert.equal(date('mru-phd-entrance','test'),'2027-01-16');
});
test('dry planner defers unmatched course candidates and rejects modified evidence',()=>{
 const docs={exams:[],examdates:[],courses:[]};const p=planExamIdentities('fixture',source,docs,review);const stats=summary(p);
 assert.equal(stats.identitiesToInsert,25);assert.equal(stats.eventsToInsert,23);assert.equal(stats.courseLinksToInsert,0);assert.equal(p.deferredCourseLinks.length,12);
 const again=planExamIdentities('fixture',source,{...docs,exams:[p.inserts.find(x=>x.exam.slug==='manuu-entrance').exam]},review);
 assert(again.skipped.some(e=>e.slug==='manuu-entrance'));assert.notEqual(planHash(again),planHash(p));
 const bad=structuredClone(source);bad.exams[0].events[0].date='2026-04-28';assert.throws(()=>validateExamIdentityData(bad,review));
});
