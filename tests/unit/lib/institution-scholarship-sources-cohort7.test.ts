import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/institution-scholarship-sources-7.json';
import {getInstitutionScholarshipSourcesCohort7} from '@/lib/institution-scholarship-sources-cohort7';
const profile=(r:typeof data.rows[number],delimiter=': ')=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'NIRF 2025 ('+r.sourceId+')'+delimiter+r.rankingSource+'. Other data unverified.'});
describe('ranked scholarship source cohort 7',()=>{
    it('requires exact published reviewed identity, ownership and source indicator',()=>{
        expect(data.rows).toHaveLength(18);
        for(const r of data.rows){
            const p=profile(r);
            expect(getInstitutionScholarshipSourcesCohort7(p)).toEqual([r]);
            expect(getInstitutionScholarshipSourcesCohort7(profile(r,', '))).toEqual([r]);
            expect(getInstitutionScholarshipSourcesCohort7({...p,status:'draft'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort7({...p,isDeleted:true})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort7({...p,name:'Other'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort7({...p,cityName:'Other'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort7({...p,stateName:'Other'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort7({...p,ownership:'Other'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort7({...p,contact:{website:'https://evil.example/'}})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort7({...p,dataSourceNote:p.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort7({...p,dataSourceNote:p.dataSourceNote.replace(r.rankingSource,r.rankingSource+'?spoof=1')})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort7({...p,dataSourceNote:p.dataSourceNote.replace(r.sourceId,'IR-X-X-9999')})).toEqual([]);
        }
    });
    it('preserves programme and historic cycle scope without inferring current award or eligibility',()=>{
        const historical=data.rows.find(r=>r.sourceId==='IR-D-N-15');
        expect(historical?.cycleLabel).toContain('historical');
        expect(historical?.reviewNote).toContain('not evidence of a current application window');
        const dental=data.rows.find(r=>r.sourceId==='IR-N-C-13829');
        expect(dental?.reviewNote).toContain('not a current opening or a dental intern salary list');
        const scheme=data.rows.find(r=>r.sourceId==='IR-E-U-0207');
        expect(scheme?.reviewNote).toContain('9 February 2026');
        for(const r of data.rows){
            expect(r.reviewNote).toBeTruthy();expect(r.cycleLabel).toBeTruthy();
            expect(r).not.toHaveProperty('amount');
            expect(r).not.toHaveProperty('eligible');
            expect(r).not.toHaveProperty('applicationOpen');
        }
    });
});
