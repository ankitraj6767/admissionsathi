import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateExamIdentityData,planExamIdentities,planHash,summary} from './import-verified-exam-identities.mjs';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=hostsModule.default??hostsModule;
const load=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=load(17),review={now:new Date('2026-12-27T00:00:00Z'),cohort:17};
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
test('23 distinct source exams, 14 notices and exact issuer hosts; no collisions through cohort 17',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,23);assert.equal(d.exams.filter(e=>e.examYear===2027).length,20);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),14);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),15);
 assert.equal(d.exams.reduce((n,e)=>n+e.institutionReferences.length,0),23);
 const all=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17].flatMap(n=>load(n).exams),keys=new Set();
 assert.equal(all.length,576);
 for(const e of all)for(const k of new Set([e.slug,e.name,e.shortName,...e.aliases].map(identity))){assert(!keys.has(k));keys.add(k);}
 for(const e of d.exams){const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());}
});








test('source test scope and dates preserve distinct families and avoid fabricated milestones',()=>{
 const row=s=>source.exams.find(r=>r.slug===s);
 const date=(s,k)=>row(s).events.find(v=>v.key===k).date;
 assert.equal(date('gmu-admission-test','test'),'2027-01-24');
 assert.equal(date('xim-xlet','application-deadline'),'2027-03-31');
 assert.equal(date('xim-mxlet','application-deadline'),'2027-03-31');
 assert.equal(row('cnlu-et').events.length,0);
 assert.equal(date('kolhan-llb-entrance','test'),'2027-01-10');
 assert.match(row('kolhan-llb-entrance').purpose,/2026 admission/);
 assert.equal(row('srmlet').events.find(v=>v.key==='test-window').endDate,'2027-06-30');
 assert.equal(row('jio-jet').events.find(v=>v.key==='test').endDate,'2027-01-10');
 assert.equal(date('svsu-nursing-entrance','test'),'2026-11-13');
 assert.equal(row('sage-see').events.length,0);
});
test('dry planner defers unmatched course candidates and rejects modified evidence',()=>{
 const docs={exams:[],examdates:[],courses:[]};const p=planExamIdentities('fixture',source,docs,review);const stats=summary(p);
 assert.equal(stats.identitiesToInsert,23);assert.equal(stats.eventsToInsert,14);assert.equal(stats.courseLinksToInsert,0);assert.equal(p.deferredCourseLinks.length,15);
 const again=planExamIdentities('fixture',source,{...docs,exams:[p.inserts.find(x=>x.exam.slug==='xim-xlet').exam]},review);
 assert(again.skipped.some(e=>e.slug==='xim-xlet'));assert.notEqual(planHash(again),planHash(p));
 const bad=structuredClone(source);bad.exams[1].events[0].date='2026-04-28';assert.throws(()=>validateExamIdentityData(bad,review));
});
