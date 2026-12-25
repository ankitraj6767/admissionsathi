import { describe,expect,it } from 'vitest';
import manifest from '../../../data/verified/rank-neutral-institution-scholarship-sources-2.json';
import first from '../../../data/verified/rank-neutral-institution-scholarship-sources-1.json';
import third from '../../../data/verified/official-institution-identities-3.json';
import { getRankNeutralInstitutionScholarshipSources,validateRankNeutralInstitutionScholarshipSources,validateRankNeutralInstitutionScholarshipSourcesCohort2 } from '@/lib/rank-neutral-institution-scholarship-sources';
import { getInstitutionScholarshipSources } from '@/lib/institution-scholarship-sources';
function profile(row=manifest.rows[0]!){
 const id=third.institutions.find(i=>i.sourceId===row.sourceId)!;
 return {_id:'test-profile',name:id.name,cityName:id.city,stateName:id.state,status:'published',isDeleted:false,
  contact:{website:id.website},
  dataSourceNote:'Official institution identity ('+id.sourceId+'): '+id.governmentSource+'. Campus: '+id.locationSource+'. Rank and other metrics not verified.'};
}
describe('second rank-neutral scholarship source cohort',()=>{
 it('adds 12 exact official profiles with distinct references, retains first 15 and no award/amount/eligibility records',()=>{
  const {rows}=validateRankNeutralInstitutionScholarshipSourcesCohort2(manifest);
  const prior=validateRankNeutralInstitutionScholarshipSources(first).rows;
  expect(rows).toHaveLength(12);expect(prior).toHaveLength(15);
  expect(new Set([...rows,...prior].map(r=>r.sourceId)).size).toBe(27);
  for(const row of rows){
   expect(getRankNeutralInstitutionScholarshipSources(profile(row))).toEqual([row]);
   expect(getInstitutionScholarshipSources(profile(row))).toEqual([row]);
   expect(row).not.toHaveProperty('amount');expect(row).not.toHaveProperty('eligibility');expect(row).not.toHaveProperty('deadline');
  }
 });
 it('requires exact name/campus/state/website and publication plus government provenance',()=>{
  const p=profile();
  for(const bad of [{...p,_id:''},{...p,name:p.name+' Other'},{...p,cityName:'Other'},{...p,stateName:'Wrong'},
   {...p,contact:{website:'https://cujammu.ac.in.evil.example/'}},{...p,contact:{website:'http://cujammu.ac.in/'}},
   {...p,status:'draft'},{...p,isDeleted:true},{...p,isDeleted:undefined},
   {...p,dataSourceNote:p.dataSourceNote+' other'},{...p,dataSourceNote:'Demo data '+p.dataSourceNote},
   {...p,dataSourceNote:p.dataSourceNote.replace('Campus:','Other:')}])expect(getRankNeutralInstitutionScholarshipSources(bad)).toEqual([]);
 });
 it('rejects mismatched issuer URLs, source scope, monetary fields and changed policy claims',()=>{
  for(const mutate of [
   (d:typeof manifest)=>{d.rows[0]!.sourceUrl='https://fake.example/';},
   (d:typeof manifest)=>{d.rows[0]!.sourceUrl='https://cujammu.ac.in/other';},
   (d:typeof manifest)=>{d.rows[0]!.reviewNote='Guaranteed award';},
   (d:typeof manifest)=>{Object.assign(d.rows[0]!,{amount:100});},
   (d:typeof manifest)=>{d.rows[1]=structuredClone(d.rows[0]!);},
  ]){const d=structuredClone(manifest);mutate(d);expect(()=>validateRankNeutralInstitutionScholarshipSourcesCohort2(d)).toThrow();}
 });
 it('distinguishes historical scheme, academic terms, research and existing verification from a new award',()=>{
  const get=(id:string)=>manifest.rows.find(r=>r.sourceId===id)!;
  expect(get('issuer-baba-ghulam-shah-badshah-university').cycleLabel).toContain('Historical AY 2025–26');
  expect(get('issuer-mahatma-gandhi-central-university').cycleLabel).toContain('Historical 2019');
  expect(get('issuer-aiims-jammu').reviewNote).toContain('research-specific');
  expect(get('issuer-sindhu-central-university').reviewNote).toContain('programme-specific');
  expect(get('issuer-islamic-university-science-technology').reviewNote).toContain('case-specific');
  expect(get('issuer-central-university-haryana').reviewNote).toContain('already applied');
  expect(get('issuer-indira-gandhi-national-tribal-university').reviewNote).toContain('A claim notice is not a new fellowship offer');
  const p={...profile(),scholarshipsHtml:'<p>Editor policy</p>'}, before=structuredClone(p);
  expect(getInstitutionScholarshipSources(p)).toHaveLength(1);expect(p).toEqual(before);
 });
});
