import { describe, expect, it } from 'vitest';
import data from '../../../data/verified/programme-fee-evidence-3.json';
import p1 from '../../../data/verified/programmes-1.json';
import p2 from '../../../data/verified/programmes-2.json';
import p3 from '../../../data/verified/programmes-3.json';
import c1 from '../../../data/verified/nirf-2025-cohort.json';
import c2 from '../../../data/verified/nirf-2025-cohort-2.json';
import c3 from '../../../data/verified/nirf-2025-cohort-3.json';
import c4 from '../../../data/verified/nirf-2025-cohort-4.json';
import c5 from '../../../data/verified/nirf-2025-cohort-5.json';
import { validateFeeCohort3 } from '@/lib/programme-fee-cohort3';
import { resolveProgrammeFeeSchedules } from '@/lib/programme-fee-fallback';
const rows=validateFeeCohort3(data);
function identity(row: typeof rows[number]) {
 const i=[...c1.institutions,...c2.institutions,...c3.institutions,...c4.institutions,...c5.institutions].find(i=>i.sourceId===row.sourceId)!;
 const p=[...p1.institutions,...p2.institutions,...p3.institutions].find(i=>i.sourceId===row.sourceId)!.programmes.find(p=>p.programmeName===row.programmeName)!;
 const college={name:i.name,ownership:i.ownership,slug:'exact-profile',status:'published',isDeleted:false,cityName:i.city,stateName:i.state,contact:{website:i.website},dataSourceNote:'NIRF ('+i.sourceId+'): '+i.rankingSource+'.'};
 const relation={courseName:row.programmeName,collegeName:i.name,collegeSlug:college.slug,status:'active',provenance:{sourceId:i.sourceId,programmeSourceUrl:row.programmeSourceUrl,admissionsUrl:p.admissionsUrl}};
 return {college,relation};
}
describe('source-only cohort 3 programme fees',()=>{
 it('matches all 12 exact reviewed existing programme relations; preserves all 41 source components',()=>{
   expect(rows).toHaveLength(12); expect(rows.flatMap(r=>r.fees)).toHaveLength(41);
   for(const row of rows) {
     const {college,relation}=identity(row);
     const result=resolveProgrammeFeeSchedules(college,relation);
     expect(result.snapshot).toBe(true);
     expect(result.schedules).toHaveLength(1);
     expect(result.schedules[0]!.fees).toEqual(row.fees);
     expect(result.schedules[0]!.sourceUrl).toBe(row.sourceUrl);
   }
 });
 it('never publishes on similar institution paths, unmatched campus, marker, admissions URL, inactive or unknown relation',()=>{
   const row=rows[0]!,{college,relation}=identity(row);
   const invalid=[
     resolveProgrammeFeeSchedules({...college,contact:{website:'https://bitsadmission.com/'}},relation),
     resolveProgrammeFeeSchedules({...college,contact:{website:college.contact.website+'other-campus'}},relation),
     resolveProgrammeFeeSchedules({...college,cityName:'Wrong'},relation),
     resolveProgrammeFeeSchedules({...college,isDeleted:true},relation),
     resolveProgrammeFeeSchedules({...college,status:'draft'},relation),
     resolveProgrammeFeeSchedules({...college,dataSourceNote:college.dataSourceNote.replace('PharmacyRanking','EngineeringRanking')},relation),
     resolveProgrammeFeeSchedules(college,{...relation,collegeSlug:'other'}),
     resolveProgrammeFeeSchedules(college,{...relation,courseName:'Different degree'}),
     resolveProgrammeFeeSchedules(college,{...relation,status:undefined}),
     resolveProgrammeFeeSchedules(college,{...relation,status:'archived'}),
     resolveProgrammeFeeSchedules(college,{...relation,provenance:{...relation.provenance,admissionsUrl:'https://bits-pilani.ac.in/other'}}),
   ];
   expect(invalid.every(x=>x.schedules.length===0&&!x.snapshot)).toBe(true);
 });
 it('renders exact CMC source schedules for reviewed original display alias only with matching relation and Private ownership',()=>{
   for(const row of rows.filter(r=>r.sourceId==='IR-D-C-45654')){
     const {college,relation}=identity(row);
     const c={...college,name:'Christian Medical College, Vellore',dataSourceNote:college.dataSourceNote.replace('): ', '), ')};
     const r={...relation,collegeName:c.name};
     expect(resolveProgrammeFeeSchedules(c,r).schedules).toHaveLength(1);
     expect(resolveProgrammeFeeSchedules(c,{...r,collegeName:college.name}).schedules).toHaveLength(0);
     for(const patch of [{ownership:'Government'},{ownership:undefined},{contact:{website:'https://cmch-vellore.edu/'}},{name:'Christian Medical College Vellore'},{dataSourceNote:c.dataSourceNote+' Demo seeded information'}]){
       expect(resolveProgrammeFeeSchedules({...c,...patch},r).schedules).toHaveLength(0);
     }
   }
 });
 it('never overrides explicit existing editor fee evidence or malformed/empty values',()=>{
   for(const row of rows) {
     const {college,relation}=identity(row);
     const schedules=resolveProgrammeFeeSchedules(college,relation).schedules;
     for(const value of [[],null,'invalid']) expect(resolveProgrammeFeeSchedules(college,{...relation,feeEvidence:value})).toEqual({snapshot:false,schedules:[]});
     expect(resolveProgrammeFeeSchedules(college,{...relation,feeEvidence:schedules})).toEqual({snapshot:false,schedules});
   }
 });
 it('rejects modified facts, unknown identity, duplicate or derived amount',()=>{
   for(const mutate of [
     (v:typeof data)=>{v.rows[0]!.fees[0]!.amount=1;},
     (v:typeof data)=>{v.rows[0]!.sourceUrl='https://external.example.org/';},
     (v:typeof data)=>{v.rows[0]!.academicCycle='2027-28';},
     (v:typeof data)=>{v.rows[1]=structuredClone(v.rows[0]!);},
     (v:typeof data)=>{Object.assign(v.rows[0]!,{totalFee:1});},
   ]) {const x=structuredClone(data);mutate(x);expect(()=>validateFeeCohort3(x)).toThrow();}
 });
 it('retains approximate historic mixed-currency fee, continuing years, annual category, refundable caveat and overlapping credit',()=>{
   const b=rows.find(r=>r.sourceId==='IR-P-U-0391')!;
   expect(b.fees.find(f=>f.feeType==='Institute caution deposit')?.refundable).toBe(true);
   const pu=rows.find(r=>r.sourceId==='IR-P-U-0078')!;
   expect(pu.historical).toBe(true); expect(pu.academicCycle).toBe('2025-26'); expect(pu.fees.map(f=>f.currency)).toEqual(['INR','USD','INR']);
   const lsr=rows.find(r=>r.sourceId==='IR-C-C-6415')!; expect(lsr.fees.map(f=>f.appliesToCourseYears)).toEqual([[2],[3]]);
   const spa=rows.find(r=>r.sourceId==='IR-A-U-0627')!;expect(spa.fees.filter(f=>f.feeType==='Tuition').map(f=>f.amount)).toEqual([95000,48000]);
   expect(spa.fees.find(f=>f.feeType==='Institute security deposit')?.refundable).toBeUndefined();
   const law=rows.find(r=>r.sourceId==='IR-L-U-0585')!;expect(law.fees[1]?.note).toContain('Do not add');
   expect(rows.filter(r=>r.sourceId==='IR-D-C-45654').every(r=>r.fees.every(f=>f.provisional))).toBe(true);
 });
});
