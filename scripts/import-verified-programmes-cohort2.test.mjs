import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ObjectId } from 'mongodb';
import { validateData, makePlan, digestPlan, hasNirfEvidence, runProgrammeImportTransaction } from './import-verified-programmes.mjs';

const input=JSON.parse(readFileSync('data/verified/programmes-2.json','utf8'));
const mapping=JSON.parse(readFileSync('data/verified/programmes-2-mapping.json','utf8'));
const oid=()=>new ObjectId();
const relationRows=(plan,sourceId)=>plan.relations.filter(r=>r.provenance.sourceId===sourceId);
function fixture(){
  const categoryNames={medical:'Medical',pharmacy:'Pharmacy',dental:'Dental',architecture:'Architecture and Planning',agriculture:'Agriculture and Allied Sectors',law:'Law'};
  const coursecategories=Object.entries(categoryNames).map(([slug,name])=>({_id:oid(),slug,name,status:'active'}));
  const category=slug=>coursecategories.find(c=>c.slug===slug);
  const colleges=input.institutions.map(i=>({
    _id:oid(),name:i.name,slug:i.sourceId.toLowerCase(),cityName:i.city,stateName:i.state,contact:{website:i.officialWebsite},
    dataSourceNote:'Identity ('+i.sourceId+'): https://www.nirfindia.org/Rankings/2025/'+mapping.nirfCategoryBySourcePrefix[i.sourceId.split('-')[1]]+'Ranking.html. Ownership reviewed.',
    status:'published',isDeleted:false,courses:[],
  }));
  const courses=[
    ['bds','Bachelor of Dental Surgery (BDS)','medical','Undergraduate',60],
    ['b-pharma','Bachelor of Pharmacy (B.Pharm)','pharmacy','Undergraduate',48],
    ['ba-llb','BA LLB (Hons)','law','Integrated',60],
    ['llm','LLM','law','Postgraduate',12],
  ].map(([slug,name,cat,level,durationMonths])=>({_id:oid(),slug,name,category:category(cat)._id,categoryName:category(cat).name,level,durationMonths,studyModes:[],status:'published',isDeleted:false}));
  return {colleges,courses,coursecategories,collegecourses:[]};
}

test('all 30 reviewed mappings use exact source, canonical identity, duration, provenance and no invented fields',()=>{
  const verified=validateData(input), docs=fixture(), before=JSON.stringify(docs), plan=makePlan(verified,docs);
  assert.equal(verified.institutions.length,12);
  assert.equal(verified.institutions.flatMap(i=>i.programmes).length,30);
  assert.equal(mapping.programmeMappings.length,30);
  assert.equal(plan.relations.length,30);
  assert.equal(plan.links.length,30);
  assert.deepEqual(plan.skipped,[]);
  assert.equal(JSON.stringify(docs),before,'planning does not mutate snapshot');
  assert.equal(plan.courses.length,12);
  for(const m of mapping.programmeMappings){
    const row=plan.relations.find(r=>r.provenance.sourceId===m.sourceId&&r.courseName===m.exactProgrammeName);
    assert.ok(row,m.exactProgrammeName);
    const canonical=[...docs.courses,...plan.courses].find(c=>String(c._id)===String(row.course));
    assert.equal(canonical.slug,m.canonicalCourseSlug);
    assert.equal(canonical.name,m.canonicalCourseName);
    assert.equal(row.level,m.level);assert.equal(row.durationMonths,m.durationMonths);
    assert.equal(row.provenance.programmeSourceUrl,m.programmeSourceUrl);
    assert.equal(row.studyMode,m.normalizedStudyMode);
    for(const field of ['annualFee','totalFee','totalSeats','eligibility','cutoffSummary','applicationDeadline','admissionOpen'])assert.equal(row[field],undefined);
    assert.deepEqual(row.examsAccepted,[]);
  }
  assert.equal(plan.relations.filter(x=>x.studyMode==='Full Time').length,1);
  assert.equal(plan.relations.filter(x=>x.level==='Integrated').length,2);
  assert.equal(plan.relations.filter(x=>String(x.course)===String(docs.courses[0]._id)).length,2);
  assert.equal(plan.relations.filter(x=>String(x.course)===String(docs.courses[1]._id)).length,3);
});

test('rejects exact evidence, domain, institution and unsupported mode tampering',()=>{
  for(const change of [
    d=>d.institutions[0].name='Different institution',
    d=>d.institutions[0].city='Mumbai',
    d=>d.institutions[0].officialWebsite='https://www.jamiahamdard.ac.in/',
    d=>d.institutions[0].programmes[0].programmeSourceUrl='https://jamiahamdard.ac.in.evil.test/programme_sper',
    d=>d.institutions[0].programmes[0].programmeSourceUrl='https://www.jamiahamdard.ac.in/unknown-programme',
    d=>d.institutions[0].programmes[0].admissionsUrl='https://www.jamiahamdard.ac.in/unreviewed-admissions',
    d=>d.institutions[0].programmes[0].studyMode='Full-time',
    d=>d.institutions[0].programmes[0].durationMonths=36,
    d=>d.institutions[0].programmes[0].programmeName='Bachelor of Pharmacy',
    d=>d.institutions[0].programmes[0].annualFee=1,
  ]){
    const copy=structuredClone(input);change(copy);assert.throws(()=>validateData(copy));
  }
});

test('exact Jamia migration is accepted only for that identity and both known note delimiters',()=>{
  const docs=fixture(), jamia=docs.colleges[0], id='IR-P-U-0107';
  jamia.contact.website=mapping.websiteMigrationReview.currentOfficialWebsite;
  jamia.dataSourceNote=jamia.dataSourceNote.replace('): ', '), ');
  assert.equal(relationRows(makePlan(input,docs),id).length,3);
  for(const website of ['https://jamiahamdard.ac.in.evil.test/','https://www.jamiahamdard.ac.in/other-campus','http://www.jamiahamdard.ac.in/','https://www.jamiahamdard.ac.in/?fake=1']){
    jamia.contact.website=website;assert.equal(relationRows(makePlan(input,docs),id).length,0);
  }
  jamia.contact.website=mapping.websiteMigrationReview.currentOfficialWebsite;
  jamia.cityName='Mumbai';assert.equal(relationRows(makePlan(input,docs),id).length,0);
  jamia.cityName='New Delhi';docs.colleges.push({...jamia,_id:oid()});
  assert.equal(relationRows(makePlan(input,docs),id).length,0);
  const other=fixture();other.colleges[1].contact.website=mapping.websiteMigrationReview.currentOfficialWebsite;
  assert.equal(relationRows(makePlan(input,other),'IR-P-U-0391').length,0);
  for(const [prefix,cat] of Object.entries(mapping.nirfCategoryBySourcePrefix)){
    const source=input.institutions.find(i=>i.sourceId.split('-')[1]===prefix).sourceId;
    const url='https://www.nirfindia.org/Rankings/2025/'+cat+'Ranking.html';
    for(const delimiter of [': ', ', '])assert.equal(hasNirfEvidence('Source ('+source+')'+delimiter+url+'. Verified.',source),true);
    assert.equal(hasNirfEvidence('Source ('+source+'): '+url+'.evil.test',source),false);
  }
});

test('BDS exact legacy medical reuse, missing identity creates only dental, incompatible identity preserved',()=>{
  const dentistryRows=plan=>plan.relations.filter(r=>r.courseName==='Bachelor of Dental Surgery (BDS)');
  const docs=fixture();
  assert.equal(dentistryRows(makePlan(input,docs)).length,2);
  const changed=fixture();changed.courses[0].category=changed.coursecategories.find(c=>c.slug==='law')._id;
  let plan=makePlan(input,changed);
  assert.equal(dentistryRows(plan).length,0);assert.ok(plan.skipped.some(s=>s.reason.includes('BDS category conflicts')));
  const wrongName=fixture();wrongName.courses[0].name='Bachelor of Dental Surgery ( BDS )';
  assert.equal(dentistryRows(makePlan(input,wrongName)).length,0);
  const wrongDuration=fixture();wrongDuration.courses[0].durationMonths=48;
  assert.equal(dentistryRows(makePlan(input,wrongDuration)).length,0);
  const inactive=fixture();inactive.courses[0].status='draft';
  assert.equal(dentistryRows(makePlan(input,inactive)).length,0);
  const absent=fixture();absent.courses.shift();
  plan=makePlan(input,absent);
  const bds=plan.courses.find(c=>c.slug==='bds');
  assert.ok(bds);assert.equal(String(bds.category),String(absent.coursecategories.find(c=>c.slug==='dental')._id));
  assert.equal(dentistryRows(plan).length,2);
  const categoryAbsent=fixture();categoryAbsent.courses.shift();categoryAbsent.coursecategories=categoryAbsent.coursecategories.filter(c=>c.slug!=='dental');
  assert.equal(dentistryRows(makePlan(input,categoryAbsent)).length,0);
});

test('conflicts never overwrite existing relations or canonical courses and exact active category is required',()=>{
  const docs=fixture(), preview=makePlan(input,docs);
  docs.collegecourses.push({...preview.relations[0],status:'inactive',annualFee:42});
  const agriculture=docs.coursecategories.find(c=>c.slug==='agriculture');
  docs.coursecategories.push({...agriculture,_id:oid()});
  const result=makePlan(input,docs);
  assert.ok(result.skipped.some(x=>x.reason.includes('Existing CollegeCourse')));
  assert.ok(result.skipped.some(x=>x.reason.includes('category missing/ambiguous')));
  assert.equal(docs.collegecourses[0].annualFee,42);
  const collision=fixture();const newCourse=makePlan(input,collision).courses.find(c=>c.slug==='b-tech-biotechnology');
  collision.courses.push({...newCourse,category:collision.coursecategories.find(c=>c.slug==='medical')._id});
  assert.ok(makePlan(input,collision).skipped.some(x=>x.reason.includes('conflicts')&&x.programme==='B.Tech. (Biotechnology)'));
});

test('transactional dry run reads a single snapshot, computes reviewed digest, aborts, and performs no writes',async()=>{
  const docs=fixture(), calls=[];
  let active=false;
  const session={
    startTransaction(options){calls.push(['start',options]);active=true;},
    async abortTransaction(){calls.push(['abort']);active=false;},
    inTransaction(){return active;},
    async commitTransaction(){assert.fail('dry run must not commit');},
  };
  const db={
    collection(name){return{
      find(filter,options){assert.equal(active,true);assert.deepEqual(filter,{});assert.equal(options.session,session);calls.push(['read',name]);
        return{sort(sort){assert.deepEqual(sort,{_id:1});return{async toArray(){return docs[name];}};}};
      },
      insertMany(){assert.fail('dry run must not insert');},
      updateOne(){assert.fail('dry run must not update');},
      indexes(){assert.fail('dry run must not require index writes/inspection');},
    };},
  };
  const summary=await runProgrammeImportTransaction({db,session,data:input,database:'test'});
  assert.equal(summary.mode,'dry-run');assert.equal(summary.newRelations.length,30);
  assert.equal(summary.digest,digestPlan(input,docs,makePlan(input,docs),'test'));
  assert.equal(calls[0][1].readConcern.level,'snapshot');
  assert.deepEqual(calls.slice(1,-1).map(c=>c[1]),['colleges','courses','collegecourses','coursecategories']);
  assert.deepEqual(calls.at(-1),['abort']);assert.equal(active,false);
  await assert.rejects(runProgrammeImportTransaction({db,session,data:input,database:'test',apply:true}),/requires/);
});

test('repeat preview after all 30 mock insertions plans no writes including newly created dental BDS',()=>{
  const docs=fixture();docs.courses.shift();
  const first=makePlan(input,docs);
  assert.equal(first.relations.length,30);
  docs.courses.push(...first.courses);docs.collegecourses.push(...first.relations);
  for(const link of first.links)docs.colleges.find(c=>String(c._id)===String(link.college)).courses.push(link.course);
  const repeat=makePlan(input,docs);
  assert.equal(repeat.courses.length,0);assert.equal(repeat.relations.length,0);assert.equal(repeat.links.length,0);
  assert.equal(repeat.skipped.length,30);
  assert.ok(repeat.skipped.every(s=>s.reason.includes('Existing CollegeCourse')));
});
