import { describe,expect,it } from 'vitest';
import raw10 from '../../../data/verified/ugc-institution-programme-candidates-cohort10.json';
import raw9 from '../../../data/verified/ugc-institution-programme-candidates-cohort9.json';
import raw8 from '../../../data/verified/ugc-institution-programme-candidates-cohort8.json';
import raw7 from '../../../data/verified/ugc-institution-programme-candidates-cohort7.json';
import raw6 from '../../../data/verified/ugc-institution-programme-candidates-cohort6.json';
import raw5 from '../../../data/verified/ugc-institution-programme-candidates-cohort5.json';
import raw4 from '../../../data/verified/ugc-institution-programme-candidates-cohort4.json';
import raw3 from '../../../data/verified/ugc-institution-programme-candidates-cohort3.json';
import raw2 from '../../../data/verified/ugc-institution-programme-candidates-cohort2.json';
import first from '../../../data/verified/ugc-institution-programme-candidates-cohort1.json';
import { getUgcRegistrySourceRecord,UGC_REGISTRY_SOURCE } from '@/lib/ugc-registry-data';
import { matchUgcRegistryProgrammeCandidate,ugcRegistryProgrammeCandidateLink,validateUgcProgrammeCandidateManifest10 } from '@/lib/ugc-institution-programme-candidates';

describe('tenth independent UGC programme evidence cohort',()=>{
    it('eight new exact source IDs and 13 programme references, disjoint all nine earlier cohorts',()=>{
        const ids=raw10.institutions.map(r=>r.candidateId);
        expect(new Set(ids).size).toBe(8);
        expect(raw10.institutions.reduce((n,r)=>n+r.programmes.length,0)).toBe(13);
        const prior=[...first.institutions,...raw2.institutions,...raw3.institutions,...raw4.institutions,...raw5.institutions,...raw6.institutions,...raw7.institutions,...raw8.institutions,...raw9.institutions];
        const key=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
        const names=new Set(prior.flatMap(r=>[r.name,...r.aliases].map(key)));
        const host=(s:string)=>new URL(s).hostname.replace(/^www\./,'');
        const hosts=new Set(prior.map(r=>host(r.officialWebsite)));
        for(const c of raw10.institutions){
            expect(prior.some(r=>r.candidateId===c.candidateId)).toBe(false);
            expect([c.name,...c.aliases].some(n=>names.has(key(n)))).toBe(false);
            expect(hosts.has(host(c.officialWebsite))).toBe(false);
            const row=getUgcRegistrySourceRecord('university',c.candidateId)!;
            expect(matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn)).toEqual(c);
            expect(ugcRegistryProgrammeCandidateLink(row,UGC_REGISTRY_SOURCE.retrievedOn)?.count).toBe(c.programmes.length);
        }
    });
    it('keeps exact same-brand universities, historical scope and campus distinctions',()=>{
        const get=(id:string)=>raw10.institutions.find(r=>r.registryRowId===id)!;
        expect(get('621').locationNote).toContain('Kumhari');
        expect(get('467').programmes[0].academicCycle).toBe('2026');
        expect(get('541').programmes[0].academicCycle).toBe('2025-26');
        expect(get('541').locationNote).toContain('Separate university from CUTM Andhra Pradesh');
        expect(get('762').locationNote).toContain('not Noida satellite campus');
        expect(get('627').locationNote).toContain('not Graphic Era deemed university');
        const row=getUgcRegistrySourceRecord('university','ugc-university-541')!;
        expect(matchUgcRegistryProgrammeCandidate({...row,sourceId:'ugc-university-942'},UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
        const icfai=getUgcRegistrySourceRecord('university','ugc-university-619')!;
        expect(matchUgcRegistryProgrammeCandidate({...icfai,sourceId:'ugc-university-621'},UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
    });
    it('rejects changed literal source and exact identity fields',()=>{
        expect(validateUgcProgrammeCandidateManifest10(raw10)).toEqual(raw10);
        const changed=structuredClone(raw10);changed.institutions[0].programmes[0].sourceUrl+='?unreviewed=true';
        expect(()=>validateUgcProgrammeCandidateManifest10(changed)).toThrow('cohort 10');
        const row=getUgcRegistrySourceRecord('university','ugc-university-762')!;
        expect(matchUgcRegistryProgrammeCandidate({...row,pincode:'226013'},UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
    });
});
