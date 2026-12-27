import { describe,expect,it } from 'vitest';
import raw3 from '../../../data/verified/ugc-institution-programme-candidates-cohort3.json';
import raw2 from '../../../data/verified/ugc-institution-programme-candidates-cohort2.json';
import first from '../../../data/verified/ugc-institution-programme-candidates-cohort1.json';
import { getUgcRegistrySourceRecord,UGC_REGISTRY_SOURCE } from '@/lib/ugc-registry-data';
import { matchUgcRegistryProgrammeCandidate, ugcRegistryProgrammeCandidateLink, validateUgcProgrammeCandidateManifest3 } from '@/lib/ugc-institution-programme-candidates';

describe('third independent UGC programme evidence cohort',()=>{
    it('eleven new exact source IDs and 26 programme references, disjoint previous cohorts',()=>{
        const ids=raw3.institutions.map(r=>r.candidateId);
        expect(new Set(ids).size).toBe(11);
        expect(raw3.institutions.reduce((n,r)=>n+r.programmes.length,0)).toBe(26);
        expect(ids.some(id=>[...first.institutions,...raw2.institutions].some(r=>r.candidateId===id))).toBe(false);
        for(const candidate of raw3.institutions){
            const row=getUgcRegistrySourceRecord('university',candidate.candidateId)!;
            expect(matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn)).toEqual(candidate);
            expect(ugcRegistryProgrammeCandidateLink(row,UGC_REGISTRY_SOURCE.retrievedOn)?.count).toBe(candidate.programmes.length);
        }
    });
    it('preserves former AWU address and exact source name/PIN of Madurai rather than widening matching',()=>{
        const awu=getUgcRegistrySourceRecord('university','ugc-university-765')!;
        const review=matchUgcRegistryProgrammeCandidate(awu,UGC_REGISTRY_SOURCE.retrievedOn)!;
        expect(review.locationNote).toContain('transition to permanent campus at Teok');
        expect(matchUgcRegistryProgrammeCandidate({...awu,address:'Teok, Kaliapani',pincode:'785112'} as typeof awu,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
        const mku=getUgcRegistrySourceRecord('university','ugc-university-309')!;
        expect(mku.name).toBe('Madurai Kamraj University');
        expect(matchUgcRegistryProgrammeCandidate({...mku,name:'Madurai Kamaraj University',pincode:'625021'} as typeof mku,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
        const jss=raw3.institutions.find(r=>r.candidateId==='ugc-university-901')!;
        expect(jss.locationNote).toContain('Distinct from health-focused JSS Academy');
    });
    it('rejects modified manifest and unverified MIT ADT/IGIDR rows',()=>{
        expect(validateUgcProgrammeCandidateManifest3(raw3)).toEqual(raw3);
        const altered=structuredClone(raw3);altered.institutions[0].programmes[0].sourceUrl+='?arbitrary=1';
        expect(()=>validateUgcProgrammeCandidateManifest3(altered)).toThrow('cohort 3');
        for(const id of ['ugc-university-827','ugc-university-103']){
            expect(matchUgcRegistryProgrammeCandidate(getUgcRegistrySourceRecord('university',id)!,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
        }
    });
});
