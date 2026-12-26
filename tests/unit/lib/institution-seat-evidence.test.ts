import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/institution-seat-evidence-1.json';
import {getInstitutionSeatEvidence,institutionSeatEvidenceSources,mccQuotaSourcePages,nmcIntakeSourceUrl} from '@/lib/institution-seat-evidence';
type Identity=typeof data.institutions[number]['identity'];
function fixture(i:Identity){
 return {name:i.name,cityName:i.city,stateName:i.state,status:'published',isDeleted:false,contact:{website:i.officialWebsite},dataSourceNote:i.sourceKind==='issuer'?'Official institution identity ('+i.sourceId+'): '+i.identitySourceUrl+'. Campus: '+i.locationSourceUrl+'. Rank and other metrics not verified.':'Reviewed source ('+i.sourceId+'): '+i.identitySourceUrl+'. Other profile metrics unknown.'};
}
describe('official institution-level admission seat references',()=>{
 it('resolves all 32 exact identity candidates and rejects hidden/draft/demo/wrong campus, website and source markers',()=>{
    expect(data.institutions).toHaveLength(32);
    for(const r of data.institutions)expect(getInstitutionSeatEvidence(fixture(r.identity))).toEqual(r);
    for(const r of [data.institutions.find(r=>r.identity.sourceKind==='ranked')!,data.institutions.find(r=>r.identity.sourceKind==='issuer')!]){
        const f=fixture(r.identity);
        for(const b of [{...f,name:f.name+' alternate campus'},{...f,cityName:'Wrong campus'},{...f,stateName:'Wrong state'},{...f,status:'draft'},{...f,isDeleted:true},{...f,contact:{website:'https://example.org/'}},{...f,dataSourceNote:'Demo data. '+f.dataSourceNote},{...f,dataSourceNote:f.dataSourceNote.replace(r.identity.identitySourceUrl,r.identity.identitySourceUrl+'/other')}])expect(getInstitutionSeatEvidence(b)).toBeNull();
    }
 });
 it('preserves NMC current and historical cycle and no regulator current intake claim for INIs',()=>{
    const rims=data.institutions.find(r=>r.identity.sourceId==='issuer-rims-imphal')!;
    expect(rims.nmcIntake).toMatchObject([{sourceKey:'nmc2026',totalApprovedSeats:150,renewedSeats:125,increasedSeats:25},{sourceKey:'nmc2025',totalApprovedSeats:125}]);
    expect(nmcIntakeSourceUrl(rims.nmcIntake[0])).toBe('https://nmc.org.in/final-seat-matrix#page=18');
    const aiims=data.institutions.find(r=>r.identity.sourceId==='IR-D-N-15')!;
    expect(aiims.nmcIntake).toHaveLength(1);expect(aiims.nmcIntake[0].sourceKey).toBe('nmc2025');
    expect(institutionSeatEvidenceSources.nmc2026.academicYear).toBe('2026-27');
    expect(institutionSeatEvidenceSources.nmc2025.academicYear).toBe('2025-26');
 });
 it('keeps only the correct JIPMER campus and distinct KGMU degree units and MCC quotas',()=>{
    const jipmer=data.institutions.find(r=>r.identity.sourceId==='IR-D-U-0368')!;
    expect(jipmer.nmcIntake).toEqual([]);expect(jipmer.mccRound1Quotas.every(g=>g.instituteCode==='200521')).toBe(true);
    expect(jipmer.mccRound1Quotas.flatMap(g=>g.rows).reduce((a,r)=>a+r.seats,0)).toBe(182);
    const kgmu=data.institutions.find(r=>r.identity.sourceId==='IR-N-U-0523')!;
    expect(kgmu.mccRound1Quotas.map(g=>[g.instituteCode,g.programmeAsListed])).toEqual([['200296','MBBS (MBBS)'],['200288','BDS (BDS)']]);
    expect(mccQuotaSourcePages(jipmer.mccRound1Quotas[0]).every(p=>p.href===institutionSeatEvidenceSources.mcc2026.sourceUrl+'#page='+p.page)).toBe(true);
 });
});
