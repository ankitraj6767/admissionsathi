import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import registryBridge from '../../../data/verified/university-hyderabad-ugc-source-crosswalk.json';
import { getUgcRegistrySourceRecord, UGC_REGISTRY_SOURCE } from '@/lib/ugc-registry-data';
import { describe, expect, it } from 'vitest';
import manifest from '../../../data/verified/university-hyderabad-programme-review-2026-27.json';
import { matchUniversityHyderabadProgrammeReview, universityHyderabadProgrammeSources, validateUniversityHyderabadProgrammeReview, matchUniversityHyderabadRegistryProgrammeReview, universityHyderabadRegistryProgrammeHref } from '@/lib/university-hyderabad-programme-review';

export const fixture = {
    _id: 'reviewed-uoh', slug: 'university-of-hyderabad', name: 'University of Hyderabad', cityName: 'Hyderabad', stateName: 'Telangana',
    status: 'published', isDeleted: false, ownership: 'Government', contact: { website: 'https://www.uohyd.ac.in/' },
    dataSourceNote: 'Source (IR-O-U-0042): https://www.nirfindia.org/Rankings/2025/UniversityRanking.html. Reviewed.',
};

describe('exact UoH source-only historical programme snapshot', () => {
    it('reconciles 10 programmes, 8 issuer documents, 3 exact candidates, and literal page locators without implied live records', () => {
        const review = validateUniversityHyderabadProgrammeReview(manifest);
        expect(review.state).toBe('review-only-source-candidates-not-imported');
        expect(review.programmes).toHaveLength(10);
        expect(review.sources).toHaveLength(8);
        expect(review.programmes.flatMap(p=>p.canonicalCourseCandidate?[p.canonicalCourseCandidate.slug]:[])).toEqual(['mca','mba','mba-business-analytics']);
        expect(review.programmes.every(p=>p.academicIntakeCycle==='2026-27')).toBe(true);
        for (const p of review.programmes) {
            const rawRefs=[...p.programmeEvidence,...p.studyModeEvidence,...p.admissionRoute.evidence];
            const sources=universityHyderabadProgrammeSources(review,p);
            expect(new Set(sources.map(s=>s.id))).toEqual(new Set(rawRefs.map(r=>r.sourceId)));
            for(const s of sources){
                expect(new URL(s.url).hostname).toMatch(/^(?:acad\.)?uohyd\.ac\.in$/);
                expect(s.sha256).toMatch(/^[a-f0-9]{64}$/);
                expect(s.pages).toEqual([...new Set(rawRefs.filter(r=>r.sourceId===s.id).flatMap(r=>r.pdfPages??[]))].sort((a,b)=>a-b));
                expect(s.pages.every(page=>Number.isInteger(page)&&page>0&&typeof s.pdfPageCount==='number'&&page<=s.pdfPageCount)).toBe(true);
            }
        }
    });
    it('retains exact historical exam editions and deliberately unreported duration/mode/paper fields', () => {
        const p=manifest.programmes;
        expect(p.find(x=>x.key==='mba-general')?.admissionRoute.examFamilyCandidates.map(x=>[x.issuerLabel,x.editionYear])).toEqual([['CAT',2025],['MAT',2025],['CMAT',2026]]);
        expect(p.find(x=>x.key==='mba-business-analytics')?.admissionRoute.examFamilyCandidates[0]).toMatchObject({paperCodes:['COQP12']});
        expect(p.find(x=>x.key==='mba-executive')).toMatchObject({studyMode:'Weekend classes (Saturday and Sunday)',explicitDurationMonths:null,explicitDurationSemesters:4,canonicalCourseCandidate:null});
        expect(p.find(x=>x.key==='mtech-bioinformatics')?.admissionRoute.examFamilyCandidates[0]).toMatchObject({editionYear:null});
        expect(p.find(x=>x.key==='mtech-bioinformatics')?.admissionRoute.examFamilyCandidates[0]).not.toHaveProperty('paperCodes');
        expect(p.find(x=>x.key==='mtech-computer-science')?.admissionRoute.examFamilyCandidates[0]).toMatchObject({paperCodes:['CS','DA']});
        expect(p.find(x=>x.key==='integrated-mtech-cse')).toMatchObject({level:'Integrated',explicitDurationMonths:60,explicitDurationSemesters:10,studyMode:null,canonicalCourseCandidate:null});
    });
    it('separately reconciles exact UGC registry snapshot row, source hashes and existing historical review without a fake College',()=>{
        const row=getUgcRegistrySourceRecord('university','ugc-university-4')!;
        expect(row).toEqual(registryBridge.ugcSource.record);
        expect(createHash('sha256').update(readFileSync(new URL('../../../data/verified/ugc-registry/universities-09.json',import.meta.url))).digest('hex')).toBe(registryBridge.ugcSource.sha256);
        expect(createHash('sha256').update(readFileSync(new URL('../../../data/verified/university-hyderabad-programme-review-2026-27.json',import.meta.url))).digest('hex')).toBe(registryBridge.programmeReviewSha256);
        expect(UGC_REGISTRY_SOURCE.retrievedOn).toBe(registryBridge.ugcSource.retrievedOn);
        const review=matchUniversityHyderabadRegistryProgrammeReview(row,UGC_REGISTRY_SOURCE.retrievedOn)!;
        expect(review).toEqual(manifest);expect(review.programmes).toHaveLength(10);expect(review.programmes.filter(p=>p.canonicalCourseCandidate)).toHaveLength(3);
        expect(universityHyderabadRegistryProgrammeHref(row,UGC_REGISTRY_SOURCE.retrievedOn)).toBe('/official-institution-catalogue/university/ugc-university-4#university-hyderabad-programme-references');
        // Source access cannot stand in for a missing published canonical profile.
        expect(matchUniversityHyderabadProgrammeReview({...fixture,_id:''})).toBeNull();
        expect(matchUniversityHyderabadProgrammeReview({...fixture,status:'draft'})).toBeNull();
        if(row.kind!=='university')throw Error('wrong source kind');
        for(const change of [{sourceId:'ugc-university-5'},{sourceRow:'5'},{name:'Hyderabad University'},{address:'Another campus'},{pincode:'500001'},{state:'Andhra Pradesh'},{status:'2(f)'},{universityType:'State'},{websiteListed:'https://www.uohyd.ac.in/'}]) {
            const altered={...row,...change};expect(matchUniversityHyderabadRegistryProgrammeReview(altered,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();expect(universityHyderabadRegistryProgrammeHref(altered,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
        }
        expect(matchUniversityHyderabadRegistryProgrammeReview(row,'2026-12-28')).toBeNull();
        expect(matchUniversityHyderabadRegistryProgrammeReview(getUgcRegistrySourceRecord('university','ugc-university-1')!,UGC_REGISTRY_SOURCE.retrievedOn)).toBeNull();
        review.programmes.pop();expect(matchUniversityHyderabadRegistryProgrammeReview(row,UGC_REGISTRY_SOURCE.retrievedOn)?.programmes).toHaveLength(10);
    });
    it('fails closed on source, scope or exact identity edits without claiming current data', () => {
        expect(matchUniversityHyderabadProgrammeReview(fixture)?.programmes).toHaveLength(10);
        expect(matchUniversityHyderabadProgrammeReview({...fixture,dataSourceNote:fixture.dataSourceNote.replace('):', '),')})).not.toBeNull();
        for(const patch of [{name:'Hyderabad University'},{cityName:'Secunderabad'},{stateName:'Andhra Pradesh'},{ownership:'Private'},{contact:{website:'https://uohyd.ac.in/'}},{dataSourceNote:fixture.dataSourceNote+' Demo'},{dataSourceNote:fixture.dataSourceNote.replace('0042','0043')},{status:'draft'},{isDeleted:true},{_id:''}]) expect(matchUniversityHyderabadProgrammeReview({...fixture,...patch})).toBeNull();
        const modified=structuredClone(manifest);modified.programmes[0].explicitDurationMonths=36;
        expect(()=>validateUniversityHyderabadProgrammeReview(modified)).toThrow('Unreviewed UoH programme snapshot');
        const wrongUrl=structuredClone(manifest);wrongUrl.sources[0].url='https://uohyd.ac.in.evil.invalid';
        expect(()=>validateUniversityHyderabadProgrammeReview(wrongUrl)).toThrow();
        const returned=matchUniversityHyderabadProgrammeReview(fixture)!;returned.programmes.pop();
        expect(matchUniversityHyderabadProgrammeReview(fixture)?.programmes).toHaveLength(10);
    });
});
