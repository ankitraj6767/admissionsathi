import { describe,expect,it } from 'vitest';
import raw4 from '../../../data/verified/ugc-institution-programme-candidates-cohort4.json';
import raw3 from '../../../data/verified/ugc-institution-programme-candidates-cohort3.json';
import raw2 from '../../../data/verified/ugc-institution-programme-candidates-cohort2.json';
import first from '../../../data/verified/ugc-institution-programme-candidates-cohort1.json';
import { getUgcRegistrySourceRecord,UGC_REGISTRY_SOURCE } from '@/lib/ugc-registry-data';
import { matchUgcRegistryProgrammeCandidate, ugcRegistryProgrammeCandidateLink, validateUgcProgrammeCandidateManifest4 } from '@/lib/ugc-institution-programme-candidates';

describe('fourth independent UGC programme evidence cohort',()=>{
    it('twelve new exact source IDs and 26 programme references, disjoint previous cohorts',()=>{
        const ids=raw4.institutions.map(r=>r.candidateId);
        expect(new Set(ids).size).toBe(12);
        expect(raw4.institutions.reduce((n,r)=>n+r.programmes.length,0)).toBe(26);
        expect(ids.some(id=>[...first.institutions,...raw2.institutions,...raw3.institutions].some(r=>r.candidateId===id))).toBe(false);
        for(const candidate of raw4.institutions){
            const row=getUgcRegistrySourceRecord('university',candidate.candidateId)!;
            expect(matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn)).toEqual(candidate);
            expect(ugcRegistryProgrammeCandidateLink(row,UGC_REGISTRY_SOURCE.retrievedOn)?.count).toBe(candidate.programmes.length);
        }
    });
    it('preserves exact historical/current scope and distinguishes DSU locations without guessing campus',()=>{
        const row=getUgcRegistrySourceRecord('university','ugc-university-744')!;
        const review=matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn)!;
        expect(review.locationNote).toContain('Harohalli main campus, Kudlu Gate City Innovation Campus');
        expect(review.programmes[0].academicCycle).toBe('February 2027');
        expect(matchUgcRegistryProgrammeCandidate({...row,address:'Harohalli',pincode:'562112'} as typeof row,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
        const woxsen=raw4.institutions.find(r=>r.candidateId==='ugc-university-1084')!;
        expect(woxsen.programmes.map(p=>p.academicCycle)).toEqual(['2027-29','2027']);
        const adbu=raw4.institutions.find(r=>r.candidateId==='ugc-university-173')!;
        expect(adbu.programmes.every(p=>p.academicCycle==='2026'&&p.scope.includes('Azara'))).toBe(true);
        expect(matchUgcRegistryProgrammeCandidate(getUgcRegistrySourceRecord('university','ugc-university-951')!,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
    });
    it('rejects modified manifest and broader source IDs',()=>{
        expect(validateUgcProgrammeCandidateManifest4(raw4)).toEqual(raw4);
        const changed=structuredClone(raw4);changed.institutions[0].programmes[0].scope='Guaranteed admission';
        expect(()=>validateUgcProgrammeCandidateManifest4(changed)).toThrow('cohort 4');
        const row=getUgcRegistrySourceRecord('university','ugc-university-855')!;
        expect(matchUgcRegistryProgrammeCandidate({...row,sourceId:'ugc-university-4'},UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
    });
});
