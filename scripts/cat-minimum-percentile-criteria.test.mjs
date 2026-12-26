import test from 'node:test';
import assert from 'node:assert/strict';
import * as libModule from '../src/lib/cat-minimum-criteria.ts';
import * as comparisonModule from '../src/lib/cat-percentile-comparison.ts';
const {CAT_POLICIES,CAT_CRITERIA_COUNTS,CAT_HISTORICAL_POLICIES,CAT_HISTORICAL_CRITERIA_COUNTS,readCatPolicyManifest}=libModule.default??libModule;
const {percentileHundredths,compareCatPercentiles}=comparisonModule.default??comparisonModule;
const policy=id=>CAT_POLICIES.find(p=>p.id===id);
const category=(id,label,column)=>policy(id).rows.find(r=>r.categoryLabel===label&&(column===undefined||r.sourceColumn===column));
test('eight IIMs, fifteen exact current programme policies, 102 source category rows, no future or past CAT substitution',()=>{
 assert.deepEqual(CAT_CRITERIA_COUNTS,{institutions:8,policies:15,rows:102});
 for(const p of CAT_POLICIES){
  assert.equal(p.examYear,2026);assert.equal(p.academicCycle,'2027-29');assert.match(p.sourceSha256,/^[a-f0-9]{64}$/);
  assert(p.sourceUrl.startsWith('https://'));assert(p.additionalCriteria.length>30);
  assert.equal(new Set(p.rows.map(r=>JSON.stringify([r.categoryLabel,r.sourceColumn??'']))).size,p.rows.length);
  for(const r of p.rows) {
   assert(r.overall===null||(typeof r.overall==='number'&&r.overall>=0&&r.overall<=100));
   assert(r.overall!==null||r.varc!==null);
   const sections=[r.varc,r.dilr,r.qa];
   assert(sections.every(v=>v===null)||sections.every(v=>typeof v==='number'&&v>=0&&v<=100));
  }
 }
});
test('direct reviewed threshold values, including asymmetric, grouped and academic/PwD variants',()=>{
 assert.deepEqual(category('iiml-mba','General'),{categoryLabel:'General',varc:85,dilr:85,qa:85,overall:90});
 assert.deepEqual(category('iiml-mba-abm','EWS'),{categoryLabel:'EWS',varc:72,dilr:72,qa:72,overall:77});
 assert.deepEqual(category('iiml-mba-sm','SC'),{categoryLabel:'SC',varc:55,dilr:55,qa:55,overall:60});
 assert.match(policy('iiml-mba-sm').additionalCriteria,/24 months/);
 assert.deepEqual(category('iimc-mba','OPEN'),{categoryLabel:'OPEN',varc:80,dilr:80,qa:75,overall:85});
 assert.deepEqual(category('iimi-hrm','NC-OBC'),{categoryLabel:'NC-OBC',varc:65,dilr:55,qa:55,overall:60});
 assert.deepEqual(category('iimk-pgp','ST/PwD'),{categoryLabel:'ST/PwD',varc:45,dilr:45,qa:45,overall:55,class10Minimum:55,class12Minimum:55});
 assert.equal(category('iima-pgp','General, EWS','Non-PwD CAT cut-off').overall,95);
 assert.equal(category('iima-pgp','General, EWS','PwD CAT cut-off').overall,85);
 assert.equal(category('iima-fabm','NC-OBC','AC 1 and AC 2').overall,85);
 assert.equal(category('iima-fabm','NC-OBC','AC 3, AC 4, and AC 5').overall,90);
 assert.equal(policy('iima-fabm').minimumWording,'above');
});
test('all four numbers necessary; no blank-to-zero, exponent, nonfinite or fractional invalid format',()=>{
 for(const value of ['','abc','1e2','101','100.01','-1','1.234','NaN','Infinity'])assert.equal(percentileHundredths(value),null);
 assert.equal(percentileHundredths('100.00'),10000);
 assert.equal(percentileHundredths('90.01'),9001);
 const row=category('iiml-mba','General');
 const input={overall:'90',varc:'85',dilr:'85',qa:'85'};
 assert.deepEqual(compareCatPercentiles(input,row,'at-least'),{status:'numerical-minimums-reached'});
 assert.deepEqual(compareCatPercentiles({...input,varc:'84.99'},row,'at-least'),{status:'below-listed-minimum',below:['varc']});
 assert.deepEqual(compareCatPercentiles({...input,dilr:''},row,'at-least'),{status:'invalid-input'});
 assert.deepEqual(compareCatPercentiles({...input,overall:'89.99',qa:'84.99'},row,'at-least'),{status:'below-listed-minimum',below:['overall','qa']});
});
test('FABM wording at-boundary never asserted as cleared; strict above and no profile inference',()=>{
 const row=category('iima-fabm','General, EWS','AC 1 and AC 2');
 const input={overall:'90',varc:'70',dilr:'70.01',qa:'70.01'};
 assert.deepEqual(compareCatPercentiles(input,row,'above'),{status:'at-source-boundary',equal:['overall','varc']});
 assert.deepEqual(compareCatPercentiles({...input,overall:'90.01',varc:'70.01'},row,'above'),{status:'numerical-minimums-reached'});
 assert(!('eligible' in compareCatPercentiles(input,row,'above')));
});

test('five added programmes have independently sourced exact rows; Guwahati preserves disability source columns',()=>{
 for(const id of ['iimam-mba','iimam-ba','iimam-hr'])assert.deepEqual(category(id,'EWS'),{categoryLabel:'EWS',varc:77,dilr:75,qa:80,overall:90});
 assert.deepEqual(category('iimg-mba','GENERAL','Non-PwBD CAT Cut-off'),{categoryLabel:'GENERAL',sourceColumn:'Non-PwBD CAT Cut-off',varc:75,dilr:75,qa:75,overall:90});
 assert.deepEqual(category('iimg-mba','GENERAL','PwBD CAT Cut-off'),{categoryLabel:'GENERAL',sourceColumn:'PwBD CAT Cut-off',varc:25,dilr:25,qa:25,overall:30});
 assert.deepEqual(category('iimr-pgp','DAP-EWS'),{categoryLabel:'DAP-EWS',varc:null,dilr:null,qa:null,overall:83});
});
test('overall-only source minimum never fabricates zero sectional thresholds or forces missing inputs',()=>{
 const row=category('iimr-pgp','General');
 assert.deepEqual(compareCatPercentiles({overall:'97',varc:'',dilr:'',qa:''},row,'at-least'),{status:'numerical-minimums-reached'});
 assert.deepEqual(compareCatPercentiles({overall:'96.99',varc:'',dilr:'',qa:''},row,'at-least'),{status:'below-listed-minimum',below:['overall']});
 assert.deepEqual(compareCatPercentiles({overall:'',varc:'',dilr:'',qa:''},row,'at-least'),{status:'invalid-input'});
 assert.deepEqual(compareCatPercentiles({overall:'97',varc:'90',dilr:'90',qa:'90'},{...row,varc:80},'at-least'),{status:'invalid-input'});
});

test('current Finance uses exact asymmetric sectional-only thresholds, strict wording and academic notes',()=>{
 const p=policy('iimk-pgp-finance'),r=p.rows[0];
 assert.deepEqual(r,{categoryLabel:'GEN',varc:70,dilr:80,qa:85,overall:null,class10Minimum:60,class12Minimum:60});
 assert.equal(p.minimumWording,'above');
 assert.deepEqual(compareCatPercentiles({overall:'',varc:'70.01',dilr:'80.01',qa:'85.01'},r,'above'),{status:'numerical-minimums-reached'});
 assert.deepEqual(compareCatPercentiles({overall:'',varc:'70',dilr:'80.01',qa:'85.01'},r,'above'),{status:'at-source-boundary',equal:['varc']});
 assert.deepEqual(compareCatPercentiles({overall:'99',varc:'',dilr:'',qa:''},r,'above'),{status:'invalid-input'});
 assert.deepEqual(compareCatPercentiles({overall:'99',varc:'99',dilr:'99',qa:'99'},{overall:null,varc:null,dilr:null,qa:null},'above'),{status:'invalid-input'});
});
test('historical source is independent of current policy counts and scorecard: seven IIMs, nine policies, 66 rows',()=>{
 assert.deepEqual(CAT_HISTORICAL_CRITERIA_COUNTS,{institutions:7,policies:9,rows:66});
 assert(CAT_HISTORICAL_POLICIES.every(p=>p.examYear===2025&&p.academicCycle==='2026-28'));
 assert(!CAT_HISTORICAL_POLICIES.some(p=>CAT_POLICIES.some(c=>c.id===p.id)));
 const hist=id=>CAT_HISTORICAL_POLICIES.find(p=>p.id===id);
 assert.deepEqual(hist('iims-pgp-historical').rows[0],{categoryLabel:'DA (D)',varc:50,dilr:50,qa:50,overall:null});
 assert.deepEqual(hist('iimranchi-jap-historical').rows[0],{categoryLabel:'General',varc:75,dilr:75,qa:75,overall:95.25});
 assert.match(hist('iimranchi-jap-historical').stage,/Indicative/);
 assert.equal(hist('iimj-mba-historical').rows.length,18);
 assert.deepEqual(hist('iimj-mba-historical').rows.find(r=>r.categoryLabel==='ST'&&r.sourceColumn==='Female'),{categoryLabel:'ST',sourceColumn:'Female',varc:23,dilr:23,qa:28,overall:30});
 assert.equal(hist('iimsambalpur-mba-historical').rows.find(r=>r.categoryLabel==='General'&&r.sourceColumn.startsWith('Female')).overall,85);
 assert.equal(hist('iimsambalpur-mba-historical').rows.find(r=>r.categoryLabel==='General'&&r.sourceColumn==='Standard listed row').overall,90);
 for(const p of CAT_HISTORICAL_POLICIES){assert.match(p.sourceSha256,/^[a-f0-9]{64}$/);assert.match(p.additionalCriteria,/No CAT 2026 rule/);}
});
test('manifest validates edition consistency and refuses all-null or malformed source thresholds',()=>{
 const m={schemaVersion:1,reviewedOn:'2026-12-27',exam:'CAT 2025',academicCycle:'2026-28',policies:structuredClone(CAT_HISTORICAL_POLICIES)};
 assert.equal(readCatPolicyManifest(m,2025).policies.length,9);
 assert.throws(()=>readCatPolicyManifest(m,2026));
 const wrong=structuredClone(m);wrong.policies[0].examYear=2026;assert.throws(()=>readCatPolicyManifest(wrong,2025));
 const blank=structuredClone(m);Object.assign(blank.policies[0].rows[0],{overall:null,varc:null,dilr:null,qa:null});assert.throws(()=>readCatPolicyManifest(blank,2025));
 const partial=structuredClone(m);partial.policies[0].rows[0].varc=null;assert.throws(()=>readCatPolicyManifest(partial,2025));
 const evil=structuredClone(m);evil.policies[0].sourceUrl='https://www.iimshillong.ac.in/?secret=example';assert.throws(()=>readCatPolicyManifest(evil,2025));
});
