import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/institution-recognition-evidence-1.json';
import {getInstitutionRecognitionEvidence,naacEvidenceScope,institutionRecognitionReviewedOn} from '@/lib/institution-recognition-evidence';
type Identity=typeof data.institutions[number]['identity'];
function fixture(id:Identity){
  return {name:id.name,cityName:id.city,stateName:id.state,status:'published',isDeleted:false,contact:{website:id.officialWebsite},
    dataSourceNote:id.sourceKind==='issuer'?'Official institution identity ('+id.sourceId+'): '+id.identitySourceUrl+'. Campus: '+id.locationSourceUrl+'. Rank and other metrics not verified.':'Reviewed ranking ('+id.sourceId+'): '+id.identitySourceUrl+'. Other fields not verified.'};
}
describe('institution-level source evidence',()=>{
 it('returns exact source-backed records without cross-campus or similar-name matches',()=>{
    expect(institutionRecognitionReviewedOn).toBe('2026-12-27');
    expect(data.institutions).toHaveLength(99);
    for(const r of data.institutions)expect(getInstitutionRecognitionEvidence(fixture(r.identity))).toEqual(r);
 });
 it('fails closed on hidden, draft, sample, mismatched name/campus, host and source markers',()=>{
    for(const row of [data.institutions.find(r=>r.identity.sourceKind==='ranked')!,data.institutions.find(r=>r.identity.sourceKind==='issuer')!]){
      const b=fixture(row.identity);
      for(const changed of [
        {...b,name:b.name+' affiliate'},{...b,cityName:'Other campus'},{...b,stateName:'Other state'},
        {...b,status:'draft'},{...b,isDeleted:true},{...b,contact:{website:'https://example.org/'}},
        {...b,dataSourceNote:'Demo data. '+b.dataSourceNote},{...b,dataSourceNote:b.dataSourceNote.replace(row.identity.sourceId,'unrelated')},
        {...b,dataSourceNote:b.dataSourceNote.replace(row.identity.identitySourceUrl,row.identity.identitySourceUrl+'/suffix')},
      ])expect(getInstitutionRecognitionEvidence(changed)).toBeNull();
    }
    const issuer=data.institutions.find(r=>r.identity.sourceKind==='issuer')!;
    expect(getInstitutionRecognitionEvidence({...fixture(issuer.identity),dataSourceNote:fixture(issuer.identity).dataSourceNote.replace(issuer.identity.locationSourceUrl!,'https://example.org/')})).toBeNull();
 });
 it('never infers an end date from historical grade, distinguishes printed certificate data',()=>{
    const history=data.institutions.flatMap(r=>r.naac?.kind==='parliament-list'?[r.naac]:[]);
    expect(history).toHaveLength(59);expect(history.every(r=>r.validUntil===null&&naacEvidenceScope(r).includes('2024-12-18'))).toBe(true);
    const du=data.institutions.find(r=>r.identity.sourceId==='IR-O-U-0120')!;
    expect(du.naac).toMatchObject({kind:'institution-certificate',grade:'A++',cgpa:3.55,cycle:2,declarationDate:'2025-08-08',validUntil:'2030-08-07'});
    expect(naacEvidenceScope(du.naac!)).toBe('Institution-hosted NAAC certificate, dated 2025-08-08');
 });
});
