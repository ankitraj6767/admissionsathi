/** Offline validation and safe presentation helpers for NIRF grouping.
 * Intentionally no MongoDB import or network calls.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const categories = new Set(['Engineering','Management','Medical','University','Law','Pharmacy','Dental','College','Architecture and Planning','Agriculture and Allied Sectors']);
const groupNames = new Set(['UG 3 years','UG 4 years','UG 5 years','PG 1 year','PG 2 years','PG 3 years','PG-Integrated 5 years']);
const categoryPrefix={Engineering:'E',Management:'M',Medical:'D',University:'O',Law:'L',Pharmacy:'P',Dental:'N',College:'C','Architecture and Planning':'A','Agriculture and Allied Sectors':'G'};
const categoryPath=category=>({'Architecture and Planning':'Architecture','Agriculture and Allied Sectors':'Agriculture'})[category]??category;
const fields = [
  'sourceId','institutionName','city','state','sourceCategory','submissionEdition','sourceUrl',
  'cohorts','officialWebsite','rankingSource',
];
const rowFields = [
  'programmeGroup','graduationAcademicYear','graduatingInMinimumTime','placed','medianAnnualSalaryInr',
  'selectedForHigherStudies','placementSharePercent','placementShareDenominator','medianStatus','tableLocator',
  'notes','sourceReportedMedianAnnualSalaryInr','sourcePrintedMedianNumericInr','sourcePrintedMedianWords',
];
const exactKeys=(obj,allowed)=>assert(Object.keys(obj).every(k=>allowed.includes(k)),'unexpected field in evidence');
const count=(v)=>Number.isSafeInteger(v)&&v>=0;
const text=(v)=>typeof v==='string'&&v.trim().length>0;
export function calculatePlacementShare(placed,graduated) {
  assert(count(placed)&&count(graduated)&&placed<=graduated,'invalid same-row counts');
  return graduated===0?null:Math.round(placed/graduated*10000)/100;
}
function validUrl(raw) {
  const u = new URL(raw);
  assert(u.protocol==='https:'&&!u.username&&!u.password&&!u.port,'invalid HTTPS source');
  return u;
}
export function validatePlacementEvidence(data, importedCohort, {maxInstitutions=12} = {}) {
  exactKeys(data,['schemaVersion','retrievedOn','publisher','sourceBasis','currency','salaryBasis','placementShareFormula','publicationPolicy','institutions']);
  assert.equal(data.schemaVersion,1);
  assert.equal(data.retrievedOn,'2026-12-26');
  assert.equal(data.currency,'INR');
  assert(data.salaryBasis==='annual median salary of placed graduates only','invalid salary scope');
  assert(Array.isArray(data.institutions)&&data.institutions.length>=8&&data.institutions.length<=maxInstitutions,'unexpected institution count');
  assert(Array.isArray(importedCohort.institutions),'validated imported identity cohort required');
  const ids=new Set(),groups=new Set();
  for(const i of data.institutions) {
    exactKeys(i,fields);
    assert(categories.has(i.sourceCategory)&&i.submissionEdition===2025,'invalid source category or edition');
    assert(typeof i.sourceId==='string'&&new RegExp('^IR-'+categoryPrefix[i.sourceCategory]+'-[A-Z]+-\\d+$').test(i.sourceId),'invalid category prefix');
    assert(!ids.has(i.sourceId),'duplicate institution');ids.add(i.sourceId);
    const matches=importedCohort.institutions.filter(r=>r.sourceId===i.sourceId);
    assert(matches.length===1,'unknown or duplicate imported institution');
    const original=matches[0];
    assert(i.institutionName===original.name&&i.city===original.city&&i.state===original.state&&i.sourceCategory===original.category
      &&i.officialWebsite===original.website&&i.rankingSource===original.rankingSource&&original.rankingYear===2025,'imported identity mismatch');
    const expectedSource='https://www.nirfindia.org/nirfpdfcdn/2025/pdf/'+categoryPath(i.sourceCategory)+'/'+i.sourceId+'.pdf#page=1';
    const expectedRanking='https://www.nirfindia.org/Rankings/2025/'+categoryPath(i.sourceCategory)+'Ranking.html';
    assert(i.sourceUrl===expectedSource&&i.rankingSource===expectedRanking,'source URL mismatch');
    validUrl(i.officialWebsite);validUrl(i.sourceUrl);validUrl(i.rankingSource);
    assert(Array.isArray(i.cohorts)&&i.cohorts.length>0&&i.cohorts.length<=10,'missing or excessive cohort records');
    for(const r of i.cohorts) {
      exactKeys(r,rowFields);
      assert(groupNames.has(r.programmeGroup),'unknown programme group');
      assert(['2021-22','2022-23','2023-24'].includes(r.graduationAcademicYear),'invalid source graduation year');
      const key=[i.sourceId,i.submissionEdition,i.sourceCategory,r.programmeGroup,r.graduationAcademicYear].join('|');
      assert(!groups.has(key),'duplicate programme/year evidence');groups.add(key);
      assert(count(r.graduatingInMinimumTime)&&count(r.placed)&&count(r.selectedForHigherStudies),'invalid integer count');
      assert(r.placed<=r.graduatingInMinimumTime&&r.selectedForHigherStudies<=r.graduatingInMinimumTime,'count exceeds same-row graduating cohort');
      assert.equal(r.placementSharePercent,calculatePlacementShare(r.placed,r.graduatingInMinimumTime),'derived share mismatch');
      assert.equal(r.placementShareDenominator,'graduates in minimum stipulated time (same NIRF programme group and graduating academic year)');
      assert(text(r.tableLocator)&&r.tableLocator.includes(r.graduationAcademicYear),'missing table/row locator');
      if(r.medianStatus==='reported') {
        assert(r.placed>0&&Number.isSafeInteger(r.medianAnnualSalaryInr)&&r.medianAnnualSalaryInr>0,'reported median requires nonzero placed cohort and positive annual salary');
        assert(r.sourceReportedMedianAnnualSalaryInr===undefined&&r.sourcePrintedMedianNumericInr===undefined&&r.sourcePrintedMedianWords===undefined,'unexpected source exception');
      } else if(r.medianStatus==='not-applicable-zero-placed') {
        assert(r.placed===0&&r.medianAnnualSalaryInr===null&&r.sourceReportedMedianAnnualSalaryInr===0&&text(r.notes),'invalid zero-placement median handling');
      } else if(r.medianStatus==='withheld-source-discrepancy') {
        assert(r.placed>0&&r.medianAnnualSalaryInr===null&&count(r.sourcePrintedMedianNumericInr)&&text(r.sourcePrintedMedianWords)&&text(r.notes),'invalid discrepancy handling');
      } else assert.fail('unrecognized median status');
    }
  }
  return {institutions:ids.size,cohorts:groups.size};
}
function sameWebsite(a,b){
  try {
    const x=validUrl(a),y=validUrl(b);
    return x.hostname.replace(/^www\./,'')===y.hostname.replace(/^www\./,'')
      &&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')
      &&x.search===y.search&&!x.hash&&!y.hash;
  } catch {return false;}
}
export function exactPlacementIdentity(profile,evidence){
  if(!profile||profile.name!==evidence.institutionName||profile.cityName!==evidence.city
      ||profile.stateName!==evidence.state||profile.status!=='published'||profile.isDeleted!==false
      ||!sameWebsite(profile.contact?.website,evidence.officialWebsite)||typeof profile.dataSourceNote!=='string')return false;
  return [': ', ', '].some(delimiter=>{
    const marker='('+evidence.sourceId+')'+delimiter+evidence.rankingSource;
    const index=profile.dataSourceNote.indexOf(marker);
    return index>=0&&/^(?:$|\s|[.;](?:\s|$))/.test(profile.dataSourceNote.slice(index+marker.length));
  });
}
export function matchExactPlacementProfile(profiles,evidence){
  const exact=profiles.filter(p=>exactPlacementIdentity(p,evidence));
  return exact.length===1?exact[0]:null;
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const indian=new Intl.NumberFormat('en-IN',{maximumFractionDigits:2});
const formatCount=n=>indian.format(n);
/** Optional presentation for a new evidence-only section. Never populates flat placement metrics. */
export function renderPlacementEvidenceHtml(i){
  validUrl(i.sourceUrl);
  assert(i.sourceUrl==='https://www.nirfindia.org/nirfpdfcdn/2025/pdf/'+categoryPath(i.sourceCategory)+'/'+i.sourceId+'.pdf#page=1','unapproved disclosure URL');
  const table='<table><thead><tr><th scope="col">Programme group</th><th scope="col">Graduation AY</th><th scope="col">Graduated in minimum time</th><th scope="col">Placed</th><th scope="col">Selected for higher studies</th><th scope="col">Median annual salary of placed graduates</th><th scope="col">Placed / on-time graduates</th></tr></thead><tbody>'
      +i.cohorts.map(r=>{
        let salary=r.medianAnnualSalaryInr===null?(r.medianStatus==='not-applicable-zero-placed'?'Not applicable (zero placed)':'Withheld: source discrepancy'):'INR '+formatCount(r.medianAnnualSalaryInr)+' / year';
        return '<tr><td>'+esc(r.programmeGroup)+'</td><td>'+esc(r.graduationAcademicYear)+'</td><td>'+formatCount(r.graduatingInMinimumTime)
          +'</td><td>'+formatCount(r.placed)+'</td><td>'+formatCount(r.selectedForHigherStudies)+'</td><td>'+esc(salary)
          +'</td><td>'+(r.placementSharePercent===null?'Not applicable':formatCount(r.placementSharePercent)+'%')+'</td></tr>';
      }).join('')+'</tbody></table>';
  return '<h2>Historical NIRF programme-group evidence</h2><p>Institution-submitted NIRF '+esc(i.submissionEdition)+' '+esc(i.sourceCategory)+' disclosure. Reviewed 2026-12-26. Graduation academic year, not ranking or current placement season, appears on each row.</p>'
      +table+'<p>Placement share is calculated as placed divided by graduates completing in the minimum stipulated time, multiplied by 100. This is not a participation-based placement rate. Median annual salary is reported only for placed graduates; it is not an average, guaranteed package or branch-specific result.</p>'
      +i.cohorts.filter(r=>r.notes).map(r=>'<p>'+esc(r.programmeGroup+': '+r.notes)+'</p>').join('')
      +'<p><a href="'+esc(i.sourceUrl)+'" target="_blank" rel="noopener noreferrer nofollow">Official institution-submitted NIRF disclosure ('+esc(i.sourceId)+')</a></p>';
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [manifestPath='data/verified/nirf-2025-placement-evidence.json',cohortPath='data/verified/nirf-2025-cohort.json']=process.argv.slice(2);
  const summary=validatePlacementEvidence(JSON.parse(readFileSync(manifestPath,'utf8')),JSON.parse(readFileSync(cohortPath,'utf8')));
  console.log(JSON.stringify(summary));
}
