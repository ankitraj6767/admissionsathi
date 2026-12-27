import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe,expect,it } from 'vitest';
import raw from '../../../data/verified/ugc-institution-programme-candidates-cohort1.json';
import { getUgcRegistrySourceRows,getUgcRegistrySourceRecord,UGC_REGISTRY_SOURCE } from '@/lib/ugc-registry-data';
import { matchUgcRegistryProgrammeCandidate, ugcRegistryProgrammeCandidateLink, validateUgcProgrammeCandidateManifest } from '@/lib/ugc-institution-programme-candidates';

describe('reviewed UGC institution programme references',()=>{
    it('matches exactly the eight pinned snapshot rows and 18 references, verifies actual registry part bytes',()=>{
        const rows=getUgcRegistrySourceRows();
        const matches=rows.flatMap(row=>matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn)??[]);
        expect(matches).toHaveLength(8);expect(matches.reduce((a,b)=>a+b.programmes.length,0)).toBe(18);
        expect(matches.map(r=>r.candidateId).sort()).toEqual(raw.institutions.map(r=>r.candidateId).sort());
        for(const candidate of matches){
            const part=readFileSync(new URL('../../../data/verified/ugc-registry/'+candidate.registryFile,import.meta.url));
            expect(createHash('sha256').update(part).digest('hex')).toBe(candidate.registryFileSha256);
            expect(JSON.parse(part.toString()).filter((r:string[])=>r[0]===candidate.registryRowId)).toEqual([candidate.registryRawRow]);
            const row=getUgcRegistrySourceRecord('university',candidate.candidateId)!;
            expect(ugcRegistryProgrammeCandidateLink(row,UGC_REGISTRY_SOURCE.retrievedOn)).toEqual({href:'/official-institution-catalogue/university/'+candidate.candidateId+'#reviewed-university-programme-references',count:candidate.programmes.length});
        }
        expect(matchUgcRegistryProgrammeCandidate(getUgcRegistrySourceRecord('university','ugc-university-4')!,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
    });
    it('rejects altered snapshot, source fields, similar name, alias, and wrong source kind',()=>{
        const row=getUgcRegistrySourceRecord('university','ugc-university-378')!;
        for(const key of Object.keys(row)){
            const changed={...row,[key]:'different'};
            expect(matchUgcRegistryProgrammeCandidate(changed as typeof row,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
            expect(ugcRegistryProgrammeCandidateLink(changed as typeof row,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
        }
        expect(matchUgcRegistryProgrammeCandidate(row,'2026-12-28')).toBeNull();
        expect(matchUgcRegistryProgrammeCandidate({...row,sourceId:'ugc-university-4'},UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
    });
    it('pins literal official evidence, does not accept modified sources or mutated result',()=>{
        expect(validateUgcProgrammeCandidateManifest(raw)).toEqual(raw);
        const altered=structuredClone(raw);
        altered.institutions[0].programmes[0].sourceUrl+='?unreviewed=true';
        expect(()=>validateUgcProgrammeCandidateManifest(altered)).toThrow('Unreviewed UGC programme candidate snapshot');
        const row=getUgcRegistrySourceRecord('university','ugc-university-378')!;
        const result=matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn)!;
        result.programmes.pop();
        expect(matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn)?.programmes).toHaveLength(2);
    });
});
