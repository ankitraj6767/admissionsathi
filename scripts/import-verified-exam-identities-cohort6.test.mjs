import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateExamIdentityData,planExamIdentities,planHash,summary} from './import-verified-exam-identities.mjs';
import * as issuerModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=issuerModule.default??issuerModule;
const load=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=load(6),review={now:new Date('2026-12-27T00:00:00Z'),cohort:6};
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
test('42 distinct new identities, not dates or rounds; exact issuer hosts',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,42);assert.equal(d.exams.filter(e=>e.examYear===2027).length,11);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),91);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),18);
 assert.equal(d.exams.reduce((n,e)=>n+e.institutionReferences.length,0),22);
 const all=[1,2,3,4,5,6].flatMap(n=>load(n).exams),keys=new Set();
 assert.equal(all.length,275);
 for(const e of all)for(const k of new Set([e.slug,e.name,e.shortName,...e.aliases].map(identity))){assert(!keys.has(k));keys.add(k);}
 for(const e of d.exams){const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());}
});
test('revised CG tentative dates and grouping; revised OUAT dates, separate school-family scope',()=>{
 const e=slug=>source.exams.find(r=>r.slug===slug);
 const cg=source.exams.filter(r=>r.slug.startsWith('cg-'));assert.equal(cg.length,8);assert(cg.every(r=>r.examYear===2027&&r.events.length===1&&r.events[0].tentative));
 assert.equal(e('cg-pat-pvpt').events[0].date,'2027-06-20');
 assert.equal(e('ouat-ug-cee').events.find(v=>v.key==='exam').date,'2026-07-01');
 assert.equal(e('ouat-mvsc-entrance').mode[0],'Online (CBT)');assert.equal(e('ouat-veterinary-phd-entrance').mode[0],'Offline (Pen & Paper)');
 assert.equal(e('jceceb-bsc-nursing').events.length,4);assert.equal(e('nerist-nee').events.length,4);
 assert.equal(e('ssuhs-anm').events.length,0);assert.equal(e('ssuhs-pg-allied').events.length,0);
});
test('dry planner defers unmatched courses, never overwrites existing identity, refuses changed manifest',()=>{
 const docs={exams:[],examdates:[],courses:[]};const p=planExamIdentities('fixture',source,docs,review);const stats=summary(p);
 assert.equal(stats.identitiesToInsert,42);assert.equal(stats.eventsToInsert,91);assert.equal(stats.courseLinksToInsert,0);assert.equal(p.deferredCourseLinks.length,18);
 const existing=planExamIdentities('fixture',source,{...docs,exams:[p.inserts.find(x=>x.exam.slug==='cg-pet').exam]},review);
 assert(existing.skipped.some(e=>e.slug==='cg-pet'));assert.notEqual(planHash(existing),planHash(p));
 const bad=structuredClone(source);bad.exams[0].events[0].date='2027-05-07';assert.throws(()=>validateExamIdentityData(bad,review));
});
