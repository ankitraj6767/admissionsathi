import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculatePlacementShare, exactPlacementIdentity, matchExactPlacementProfile, renderPlacementEvidenceHtml, validatePlacementEvidence } from './validate-nirf-placement-evidence.mjs';
const data=JSON.parse(readFileSync(new URL('../data/verified/nirf-2025-placement-evidence.json',import.meta.url),'utf8'));
const imported=JSON.parse(readFileSync(new URL('../data/verified/nirf-2025-cohort.json',import.meta.url),'utf8'));
test('all 11 institution identities match the reviewed catalog and 28 cohort rows',()=>{
  assert.deepEqual(validatePlacementEvidence(data,imported),{institutions:11,cohorts:28});
  const invalid=structuredClone(data);invalid.institutions[0].city='Incorrect';
  assert.throws(()=>validatePlacementEvidence(invalid,imported),/identity mismatch/);
});
test('placement share uses same-year on-time graduates and preserves actual zero',()=>{
  assert.equal(calculatePlacementShare(549,714),76.89);
  assert.equal(calculatePlacementShare(0,101),0);
  assert.equal(calculatePlacementShare(0,0),null);
  assert.throws(()=>calculatePlacementShare(102,101),/invalid same-row counts/);
  const wrong=structuredClone(data);wrong.institutions[0].cohorts[0].placementSharePercent=100;
  assert.throws(()=>validatePlacementEvidence(wrong,imported),/derived share mismatch/);
});
test('medians are not falsely set to zero or guessed from contradictory source',()=>{
  const aiims=data.institutions.find(i=>i.sourceId==='IR-D-N-15').cohorts[0];
  const jnu=data.institutions.find(i=>i.sourceId==='IR-O-U-0109').cohorts[0];
  assert.equal(aiims.medianAnnualSalaryInr,null);
  assert.equal(aiims.sourceReportedMedianAnnualSalaryInr,0);
  assert.equal(aiims.graduationAcademicYear,'2022-23');
  assert.equal(jnu.medianAnnualSalaryInr,null);
  assert.equal(jnu.medianStatus,'withheld-source-discrepancy');
  const changed=structuredClone(data);
  changed.institutions.find(i=>i.sourceId==='IR-D-N-15').cohorts[0].medianAnnualSalaryInr=0;
  assert.throws(()=>validatePlacementEvidence(changed,imported),/invalid zero-placement/);
});
test('exact profile identity uses name city state website and official ranking source marker',()=>{
  const i=data.institutions[0];
  const profile={_id:'one',name:i.institutionName,cityName:i.city,stateName:i.state,contact:{website:i.officialWebsite},
    status:'published',isDeleted:false,dataSourceNote:'Source ('+i.sourceId+'): '+i.rankingSource+'. Other facts unverified.'};
  assert(exactPlacementIdentity(profile,i));
  assert.equal(matchExactPlacementProfile([profile, {...profile,_id:'two'}],i),null);
  assert.equal(matchExactPlacementProfile([profile,{...profile,_id:'other',contact:{website:'https://evil.example/'}}],i),profile);
  assert(!exactPlacementIdentity({...profile,dataSourceNote:'('+i.sourceId+'): '+i.rankingSource+'.evil.test'},i));
  assert(!exactPlacementIdentity({...profile,status:'draft'},i));
});
test('rendered evidence labels salary unit, cohort and denominator, escape claims and link issuer',()=>{
  const i=data.institutions.find(x=>x.sourceId==='IR-D-N-15'),html=renderPlacementEvidenceHtml(i);
  assert.match(html,/2022-23/);
  assert.match(html,/Not applicable \(zero placed\)/);
  assert.match(html,/not a participation-based placement rate/);
  assert.match(html,/Median annual salary of placed graduates/);
  assert.match(html,/nirf.*\/Medical\/IR-D-N-15\.pdf/);
  const changed=structuredClone(i);changed.cohorts[0].notes='<script>alert(1)</script>';
  assert(!renderPlacementEvidenceHtml(changed).includes('<script>'));
  const forged=structuredClone(i);forged.sourceUrl='https://example.org/fake.pdf';
  assert.throws(()=>renderPlacementEvidenceHtml(forged),/unapproved disclosure URL/);
});
