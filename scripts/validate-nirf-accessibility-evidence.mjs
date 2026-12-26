import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const read=f=>JSON.parse(readFileSync(new URL('../data/verified/'+f,import.meta.url),'utf8'));
const exactHash='90c19e31df2b96161bfbf65b9f06f76ec5a56b4486878c3d9042aad350bc507b';
export function validateNirfAccessibility(data,strength){
 assert.equal(data.retrievedOn,'2026-12-27');assert.equal(data.submissionEdition,2025);assert.equal(data.institutions.length,57);
 const ids=new Set();let faculty=0;
 for(const row of data.institutions){
  const matches=strength.institutions.filter(r=>r.sourceId===row.sourceId&&r.institutionName===row.institutionName&&r.city===row.city&&r.state===row.state&&r.officialWebsite===row.officialWebsite&&r.rankingSource===row.rankingSource&&r.sourceUrl===row.sourceUrl&&r.sourceCategory===row.sourceCategory&&r.submissionEdition===row.submissionEdition);
  assert.equal(matches.length,1,'unreviewed exact source identity');assert(!ids.has(row.sourceId));ids.add(row.sourceId);
  assert.equal(row.liftsRampsResponse,'Yes, more than 80% of the buildings');
  assert.equal(row.walkingAidsAndTransportResponse,'Yes');
  assert.equal(row.accessibleToiletsResponse,'Yes, more than 80% of the buildings');
  assert.equal(row.tableLocator,'PCS Facilities (three printed questions); Faculty Details (number of faculty members entered where explicitly shown)');
  if(row.facultyMembersEntered!==null){assert(Number.isSafeInteger(row.facultyMembersEntered)&&row.facultyMembersEntered>=0);faculty++;}
 }
 assert.equal(faculty,55);
 assert.equal(createHash('sha256').update(JSON.stringify(data)).digest('hex'),exactHash,'reviewed source snapshot mutated');
 return {institutions:data.institutions.length,responses:data.institutions.length*3,facultyEnteredCounts:faculty};
}
export function loadNirfAccessibilityInputs(){return {data:read('nirf-2025-accessibility-evidence-1.json'),strength:read('nirf-2025-student-strength-evidence-1.json')};}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const {data,strength}=loadNirfAccessibilityInputs();console.log(JSON.stringify(validateNirfAccessibility(data,strength)));}
