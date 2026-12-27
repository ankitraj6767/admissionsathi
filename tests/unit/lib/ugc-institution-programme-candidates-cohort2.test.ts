import { describe,expect,it } from 'vitest';
import raw from '../../../data/verified/ugc-institution-programme-candidates-cohort2.json';
import first from '../../../data/verified/ugc-institution-programme-candidates-cohort1.json';
import { getUgcRegistrySourceRecord,UGC_REGISTRY_SOURCE } from '@/lib/ugc-registry-data';
import { matchUgcRegistryProgrammeCandidate, ugcRegistryProgrammeCandidateLink, validateUgcProgrammeCandidateManifest2 } from '@/lib/ugc-institution-programme-candidates';

describe('second independent UGC programme evidence cohort',()=>{
    it('nine additional source IDs and twenty distinct programme references, no overlap with first cohort',()=>{
        const ids=raw.institutions.map(r=>r.candidateId);
        expect(new Set(ids).size).toBe(9);
        expect(raw.institutions.reduce((n,r)=>n+r.programmes.length,0)).toBe(20);
        expect(ids.some(id=>first.institutions.some(r=>r.candidateId===id))).toBe(false);
        for(const candidate of raw.institutions){
            const row=getUgcRegistrySourceRecord('university',candidate.candidateId)!;
            expect(matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn)).toEqual(candidate);
            expect(ugcRegistryProgrammeCandidateLink(row,UGC_REGISTRY_SOURCE.retrievedOn)?.count).toBe(candidate.programmes.length);
            expect(matchUgcRegistryProgrammeCandidate({...row,websiteListed:candidate.officialWebsite} as typeof row,'wrong')).toBeNull();
        }
    });
    it('exact old listed website is distinct from reviewed redirected host; no broad alias or mutable sources',()=>{
        for(const id of ['ugc-university-1426','ugc-university-799']){
            const candidate=raw.institutions.find(r=>r.candidateId===id)!;
            const row=getUgcRegistrySourceRecord('university',id)!;
            expect(candidate.legacyWebsiteRedirectObservedFrom).toBeTruthy();
            expect(matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn)).not.toBeNull();
            expect(matchUgcRegistryProgrammeCandidate({...row,websiteListed:candidate.officialWebsite} as typeof row,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
            expect(matchUgcRegistryProgrammeCandidate({...row,sourceId:'ugc-university-4'} as typeof row,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
        }
        expect(validateUgcProgrammeCandidateManifest2(raw)).toEqual(raw);
        const altered=structuredClone(raw);altered.institutions[0].programmes[0].sourceUrl='https://unreviewed.example/';
        expect(()=>validateUgcProgrammeCandidateManifest2(altered)).toThrow('cohort 2');
        expect(matchUgcRegistryProgrammeCandidate(getUgcRegistrySourceRecord('university','ugc-university-914')!,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
    });
});
