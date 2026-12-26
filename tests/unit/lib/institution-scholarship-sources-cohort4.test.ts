import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/institution-scholarship-sources-4.json';
import {getInstitutionScholarshipSourcesCohort4} from '@/lib/institution-scholarship-sources-cohort4';
const profile=(r:typeof data.rows[number],delimiter=': ')=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'NIRF 2025 ('+r.sourceId+')'+delimiter+r.rankingSource+'. Other data unverified.'});
describe('ranked scholarship source cohort 4',()=>{
    it('requires exact published reviewed identity, ownership and source indicator',()=>{
        expect(data.rows).toHaveLength(20);
        for(const r of data.rows){
            const p=profile(r);
            expect(getInstitutionScholarshipSourcesCohort4(p)).toEqual([r]);
            expect(getInstitutionScholarshipSourcesCohort4(profile(r,', '))).toEqual([r]);
            expect(getInstitutionScholarshipSourcesCohort4({...p,status:'draft'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort4({...p,isDeleted:true})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort4({...p,name:'Other'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort4({...p,cityName:'Other'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort4({...p,stateName:'Other'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort4({...p,ownership:'Other'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort4({...p,contact:{website:'https://evil.example/'}})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort4({...p,dataSourceNote:p.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort4({...p,dataSourceNote:p.dataSourceNote.replace(r.rankingSource,r.rankingSource+'?spoof=1')})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort4({...p,dataSourceNote:p.dataSourceNote.replace(r.sourceId,'IR-X-X-9999')})).toEqual([]);
        }
    });
    it('preserves programme and historic cycle scope without inferring current award or eligibility',()=>{
        const historical=data.rows.find(r=>r.sourceId==='IR-L-U-0285');
        expect(historical?.cycleLabel).toContain('historical');
        expect(historical?.reviewNote).toContain('28 September 2026');
        const doctoral=data.rows.find(r=>r.sourceId==='IR-M-S-8868');
        expect(doctoral?.reviewNote).toContain('Do not apply these terms to MBA students');
        for(const r of data.rows){
            expect(r.reviewNote).toBeTruthy();expect(r.cycleLabel).toBeTruthy();
            expect(r).not.toHaveProperty('amount');
            expect(r).not.toHaveProperty('eligible');
            expect(r).not.toHaveProperty('applicationOpen');
        }
    });
});
