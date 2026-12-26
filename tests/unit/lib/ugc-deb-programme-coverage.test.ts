import { describe, expect, it } from 'vitest';
import { ObjectId } from 'mongodb';
import {
    requireUgcDebCoverage, summarizeUgcDebStoredRegistry, ugcDebCrosswalkSummary,
    ugcDebExpectedRegistryRowsForTest, UGC_DEB_REGISTRY_IDS,
} from '@/lib/admin/ugc-deb-programme-coverage';
import { ugcDebRegistryProjection } from '@/services/admin/ugc-deb-programme-coverage.service';

describe('UGC-DEB admin source registry coverage',()=>{
    it('requires staff plus all three explicit permissions, not just college read',()=>{
        const permissions=['college.read','college.update','course.read'];
        expect(()=>requireUgcDebCoverage({roles:['super_admin'],permissions})).not.toThrow();
        expect(()=>requireUgcDebCoverage({roles:['student'],permissions})).toThrow();
        expect(()=>requireUgcDebCoverage({roles:['super_admin'],permissions:permissions.slice(0,2)})).toThrow();
    });
    it('separates fixed source crosswalk from stored registry data',()=>{
        expect(ugcDebCrosswalkSummary).toEqual({sourceRows:2809,candidateInstitutions:31,institutionCandidateRows:372,
            genericDegreeCandidateRows:144,bothCandidates:20,reviewedOn:'2026-12-27'});
        expect(summarizeUgcDebStoredRegistry([])).toEqual({expected:2809,exactStored:0,missing:2809,protectedConflicts:0,
            storedInstitutionReference:0,storedGenericDegreeReference:0,storedBothReferences:0,storedSourceOnly:0});
    });
    it('uses fixed source IDs and caps every projected record size',()=>{
        const pipeline=ugcDebRegistryProjection();
        expect(pipeline[0]).toEqual({$match:{_id:{$in:UGC_DEB_REGISTRY_IDS}}});
        expect(pipeline[1]).toEqual({$limit:2810});
        expect(JSON.stringify(pipeline[2])).toContain('8192');
    });
    it('counts source-only references and only well-formed recorded link IDs on reviewed candidates',()=>{
        const docs=ugcDebExpectedRegistryRowsForTest();
        const both=docs.find(r=>r.reviewedCanonicalInstitutionSourceId&&r.reviewedGenericDegreeCandidateSlug)!;
        const src=docs.find(r=>!r.reviewedCanonicalInstitutionSourceId&&!r.reviewedGenericDegreeCandidateSlug)!;
        const rows=[
            {_id:both._id,row:{...both,institutionReferenceCollegeId:new ObjectId(),genericDegreeReferenceCourseId:new ObjectId()}},
            {_id:src._id,row:src},
        ];
        expect(summarizeUgcDebStoredRegistry(rows)).toEqual({expected:2809,exactStored:2,missing:2807,protectedConflicts:0,
            storedInstitutionReference:1,storedGenericDegreeReference:1,storedBothReferences:1,storedSourceOnly:1});
    });
    it('does not count modified source facts, unexpected fields, bogus links, string IDs or oversized records as exact',()=>{
        const docs=ugcDebExpectedRegistryRowsForTest();
        const candidate=docs.find(r=>r.reviewedCanonicalInstitutionSourceId)!;
        const noCandidate=docs.find(r=>!r.reviewedCanonicalInstitutionSourceId)!;
        const other=docs.find(r=>r._id!==candidate._id&&r._id!==noCandidate._id)!;
        const report=summarizeUgcDebStoredRegistry([
            {_id:candidate._id,row:{...candidate,institutionReferenceCollegeId:new ObjectId().toHexString()}},
            {_id:noCandidate._id,row:{...noCandidate,institutionReferenceCollegeId:new ObjectId()}},
            {_id:other._id,row:{...other,annualFee:123}},
        ]);
        expect(report?.protectedConflicts).toBe(3);
        expect(report?.exactStored).toBe(0);
        expect(summarizeUgcDebStoredRegistry([{_id:other._id,row:null}])?.protectedConflicts).toBe(1);
        expect(summarizeUgcDebStoredRegistry([{_id:other._id,row:{...other,programmeName:'Fake programme'}}])?.protectedConflicts).toBe(1);
        expect(summarizeUgcDebStoredRegistry([{_id:'unknown',row:{}}])).toBeNull();
        expect(summarizeUgcDebStoredRegistry([{_id:other._id,row:other},{_id:other._id,row:other}])).toBeNull();
    });
});
