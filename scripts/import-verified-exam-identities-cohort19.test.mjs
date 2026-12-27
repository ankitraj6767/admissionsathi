import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateExamIdentityData,planExamIdentities,planHash,summary} from './import-verified-exam-identities.mjs';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=hostsModule.default??hostsModule;
const load=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=load(19),review={now:new Date('2026-12-27T00:00:00Z'),cohort:19};
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
test('26 distinct source exams, 22 notices and exact issuer hosts; no collisions through cohort 19',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,26);assert.equal(d.exams.filter(e=>e.examYear===2027).length,1);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),22);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),7);
 assert.equal(d.exams.reduce((n,e)=>n+e.institutionReferences.length,0),26);
 const all=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19].flatMap(n=>load(n).exams),keys=new Set();
 assert.equal(all.length,627);
 for(const e of all)for(const k of new Set([e.slug,e.name,e.shortName,...e.aliases].map(identity))){assert(!keys.has(k));keys.add(k);}
 for(const e of d.exams){const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());}
});










test('official course identity, category-specific dates and no inferred dates',()=>{
 const row=s=>source.exams.find(r=>r.slug===s);
 const date=(s,k)=>row(s).events.find(v=>v.key===k).date;
 assert.equal(date('khalsa-bed-entrance','test'),'2026-07-07');
 assert.equal(date('mbspsu-bped-cet','cet2'),'2026-08-11');
 assert.equal(row('mdu-pg-entrance').courseLinks[0].slug,'llb');
 assert.equal(row('aku-med-jet').events.length,0);
 assert.equal(row('aku-phd-pat').events.find(v=>v.key==='test').tentative,true);
 assert.equal(date('awuet','test'),'2026-07-12');
 assert.equal(row('awuet').courseLinks.length,0);
 assert.equal(date('ubkv-msc-entrance','reserved-test'),'2026-11-26');
 assert.equal(date('manipur-mit-admission-test','test'),'2026-06-30');
 assert.equal(row('xim-xrat').examYear,2027);
 assert.equal(row('xim-xrat').events.length,0);
 assert.equal(row('assam-university-phd-entrance').events.length,0);
});
test('dry planner defers unmatched course candidates and rejects modified evidence',()=>{
 const docs={exams:[],examdates:[],courses:[]};const p=planExamIdentities('fixture',source,docs,review);const stats=summary(p);
 assert.equal(stats.identitiesToInsert,26);assert.equal(stats.eventsToInsert,22);assert.equal(stats.courseLinksToInsert,0);assert.equal(p.deferredCourseLinks.length,7);
 const again=planExamIdentities('fixture',source,{...docs,exams:[p.inserts.find(x=>x.exam.slug==='awuet').exam]},review);
 assert(again.skipped.some(e=>e.slug==='awuet'));assert.notEqual(planHash(again),planHash(p));
 const bad=structuredClone(source);bad.exams[0].events[0].date='2026-04-28';assert.throws(()=>validateExamIdentityData(bad,review));
});
