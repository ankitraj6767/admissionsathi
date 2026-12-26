import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateExamIdentityData,planExamIdentities,planHash,summary} from './import-verified-exam-identities.mjs';
import * as issuerModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=issuerModule.default??issuerModule;
const load=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=load(7),review={now:new Date('2026-12-27T00:00:00Z'),cohort:7};
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
test('29 actual new test identities with exact issuer hosts, independent of date counts',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,29);assert.equal(d.exams.filter(e=>e.examYear===2027).length,19);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),49);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),14);
 assert.equal(d.exams.reduce((n,e)=>n+e.institutionReferences.length,0),28);
 const all=[1,2,3,4,5,6,7].flatMap(n=>load(n).exams),keys=new Set();
 assert.equal(all.length,304);
 for(const e of all)for(const k of new Set([e.slug,e.name,e.shortName,...e.aliases].map(identity))){assert(!keys.has(k));keys.add(k);}
 for(const e of d.exams){const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());}
});
test('separate real families vs papers, tentative weeks and noncontiguous dates',()=>{
 const e=slug=>source.exams.find(r=>r.slug===slug);
 assert.deepEqual(e('nlsat').events.map(v=>v.date),['2027-03-23T23:59:00+05:30','2027-04-25']);
 assert.equal(e('iimb-ug-admission-test').events.find(v=>v.key==='exam').date,'2026-11-15');assert.equal(e('iimb-ug-admission-test').events.length,2);
 assert.equal(e('udit-udat').events.find(v=>v.key==='exam3a').date,'2027-04-02');assert.equal(e('udit-udat').events.find(v=>v.key==='exam3b').date,'2027-04-04');
 assert.equal(e('aifset').events.length,0);assert.equal(e('aifset').institutionReferences[0].name,'Invertis University');
 assert.equal(e('tiss-non-cuet-pg-entrance').examYear,2026);assert.match(e('tiss-non-cuet-pg-entrance').purpose,/vacant postgraduate seats/);
 assert.equal(e('skuast-j-cet').events.filter(v=>['ug','masters'].includes(v.key)).length,2);
});
test('dry planner defers unmatched courses, skips existing identity and rejects altered evidence',()=>{
 const docs={exams:[],examdates:[],courses:[]};const p=planExamIdentities('fixture',source,docs,review);const stats=summary(p);
 assert.equal(stats.identitiesToInsert,29);assert.equal(stats.eventsToInsert,49);assert.equal(stats.courseLinksToInsert,0);assert.equal(p.deferredCourseLinks.length,14);
 const existing=planExamIdentities('fixture',source,{...docs,exams:[p.inserts.find(x=>x.exam.slug==='nlsat').exam]},review);
 assert(existing.skipped.some(e=>e.slug==='nlsat'));assert.notEqual(planHash(existing),planHash(p));
 const bad=structuredClone(source);bad.exams[0].events[0].date='2027-03-24';assert.throws(()=>validateExamIdentityData(bad,review));
});
